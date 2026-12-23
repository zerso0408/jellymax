import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { SavedServerAccount } from "@/utils/secureCredentials";
import { useAddProfileByQuickConnect } from "./useAddProfileByQuickConnect";

const SERVER = "http://jellyfin.test";
const mockLogin = jest.fn();
const mockSaveCurrent = jest.fn();
const mockSave = jest.fn<void, unknown[]>();
const mockSaved = jest.fn<Promise<unknown>, unknown[]>();
const mockInitiate = jest.fn();
const mockStop = jest.fn();
let mockAccounts: SavedServerAccount[] = [];
let mockApprove: (user: { Id: string; Name: string }) => Promise<void>;

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({}) }));
jest.mock("@/utils/atoms/api", () => {
  const { atom } = jest.requireActual("jotai");
  return {
    apiAtom: atom({ basePath: "http://jellyfin.test" }),
    userAtom: atom({ Id: "max", Name: "Max" }),
  };
});
jest.mock("@/providers/JellyfinProvider", () => ({
  useJellyfin: () => ({
    otherUserClient: { api: { basePath: "http://jellyfin.test" }, headers: {} },
    loginWithSavedCredential: mockLogin,
    saveCurrentAccount: mockSaveCurrent,
  }),
}));
jest.mock("@/utils/secureCredentials", () => ({
  getPreviousServers: () => [
    { address: "http://jellyfin.test", name: "Home", accounts: mockAccounts },
  ],
  getAccountCredential: (...args: unknown[]) => mockSaved(...args),
  saveAccountCredential: (...args: unknown[]) => mockSave(...args),
  hashPIN: async (pin: string) => `hash of ${pin}`,
}));
// The polling has its own spec: here the server approves when told to.
jest.mock("@/hooks/useQuickConnect", () => ({
  useQuickConnect: ({
    api,
    onAuthenticated,
  }: {
    api: unknown;
    onAuthenticated: (result: unknown, api: unknown) => Promise<void>;
  }) => {
    mockApprove = (User) => onAuthenticated({ AccessToken: "new", User }, api);
    return {
      initiateQuickConnect: mockInitiate,
      stopQuickConnectPolling: mockStop,
      quickConnectStatus: "waiting",
    };
  },
}));

const start = async (type: "none" | "pin", pin?: string) => {
  const onAdded = jest.fn();
  const onError = jest.fn();
  const { result } = await renderHook(() =>
    useAddProfileByQuickConnect({ onAdded, onError }),
  );
  await act(() => result.current.start(type, pin));
  return { result, onAdded, onError };
};

beforeEach(() => {
  jest.clearAllMocks();
  mockInitiate.mockResolvedValue("123456");
  mockLogin.mockResolvedValue(undefined);
  mockSaved.mockResolvedValue(null);
  mockAccounts = [
    { userId: "max", username: "Max", securityType: "none", savedAt: 1 },
  ];
});

test("saves who approved the code with the protection picked, and switches to them", async () => {
  const { result, onAdded } = await start("pin", "1234");
  expect(result.current.code).toBe("123456");

  await act(() => mockApprove({ Id: "kid", Name: "Kinder" }));

  expect(mockSave).toHaveBeenCalledWith(
    expect.objectContaining({
      serverUrl: SERVER,
      serverName: "Home",
      userId: "kid",
      username: "Kinder",
      token: "new",
      securityType: "pin",
      pinHash: "hash of 1234",
    }),
  );
  expect(mockLogin).toHaveBeenCalledWith(SERVER, "kid");
  expect(onAdded).toHaveBeenCalledTimes(1);
  expect(result.current.code).toBeNull();
});

test("saves the profile signed in until now when it was not", async () => {
  mockAccounts = [];
  await start("none");
  await act(() => mockApprove({ Id: "kid", Name: "Kinder" }));
  expect(mockSaveCurrent).toHaveBeenCalledWith({ serverName: "Home" });
});

// The server replaces the token of a user who approves their own code.
test("a code approved by the user signed in keeps them in, PIN and all, and says so", async () => {
  mockSaved.mockResolvedValue({
    securityType: "pin",
    pinHash: "old hash",
    savedAt: 5,
  });
  const { onAdded, onError } = await start("none");
  await act(() => mockApprove({ Id: "max", Name: "Max" }));

  expect(mockSave).toHaveBeenCalledWith(
    expect.objectContaining({
      token: "new",
      securityType: "pin",
      pinHash: "old hash",
      savedAt: 5,
    }),
  );
  expect(mockLogin).toHaveBeenCalledWith(SERVER, "max");
  expect(onAdded).not.toHaveBeenCalled();
  expect(onError).toHaveBeenCalledWith("profiles.quick_connect_same_user");
});

test("asks for no code when a PIN is missing", async () => {
  const { onError } = await start("pin");
  expect(mockInitiate).not.toHaveBeenCalled();
  expect(onError).toHaveBeenCalledWith("save_account.not_saved");
});

test.each([
  [401, "companion_login.error_quick_connect_disabled"],
  [500, "login.failed_to_initiate_quick_connect"],
])("says why there is no code after a %i", async (status, message) => {
  mockInitiate.mockRejectedValue({ isAxiosError: true, response: { status } });
  const { onError } = await start("none");
  await waitFor(() => expect(onError).toHaveBeenCalledWith(message));
});
