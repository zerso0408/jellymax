import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { SavedServerAccount } from "@/utils/secureCredentials";
import { AddProfileForm } from "./AddProfileForm";

const MAX = "f137a2dd21bbc1b99aa5c0f6bf02a805";

const mockReplace = jest.fn();
const mockLogin = jest.fn();
const mockSaveCurrentAccount = jest.fn();
const mockClear = jest.fn();
let mockAccounts: SavedServerAccount[] = [];

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ clear: mockClear }),
}));
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ replace: mockReplace }),
}));
jest.mock("@/utils/atoms/api", () => {
  const { atom } = jest.requireActual("jotai");
  return {
    apiAtom: atom({ basePath: "http://jellyfin.test" }),
    userAtom: atom({ Id: "f137a2dd21bbc1b99aa5c0f6bf02a805", Name: "Max" }),
  };
});
jest.mock("@/providers/JellyfinProvider", () => ({
  useJellyfin: () => ({
    login: mockLogin,
    saveCurrentAccount: mockSaveCurrentAccount,
  }),
}));
jest.mock("@/utils/secureCredentials", () => ({
  getPreviousServers: () => [
    { address: "http://jellyfin.test", name: "Home", accounts: mockAccounts },
  ],
}));
// The protection picker has its own spec: here a PIN is picked in it.
jest.mock("@/components/SaveAccountModal", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    SaveAccountModal: ({
      visible,
      onSave,
    }: {
      visible: boolean;
      onSave: (type: string, pin?: string) => void;
    }) =>
      visible ? (
        <Pressable onPress={() => onSave("pin", "1234")}>
          <Text>pick PIN</Text>
        </Pressable>
      ) : null,
  };
});

const fillIn = async () => {
  await fireEvent.changeText(
    screen.getByTestId("add-profile-username"),
    " Kinder ",
  );
  await fireEvent.changeText(
    screen.getByTestId("add-profile-password"),
    "secret",
  );
  await fireEvent.press(screen.getByText("profiles.add"));
  await fireEvent.press(await screen.findByText("pick PIN"));
};

describe("AddProfileForm", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLogin.mockResolvedValue(undefined);
    mockAccounts = [
      { userId: MAX, username: "Max", securityType: "none", savedAt: 1 },
    ];
  });

  it("signs the new user in and saves it with the protection picked", async () => {
    await render(<AddProfileForm />);
    await fillIn();

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith("/(auth)/(tabs)/(home)"),
    );
    expect(mockLogin).toHaveBeenCalledWith("Kinder", "secret", "Home", {
      saveAccount: true,
      securityType: "pin",
      pinCode: "1234",
    });
    expect(mockClear).toHaveBeenCalled();
    expect(mockSaveCurrentAccount).not.toHaveBeenCalled();
  });

  it("leaves the way out to the dialog it is in", async () => {
    const onDone = jest.fn();
    await render(<AddProfileForm onDone={onDone} />);
    await fillIn();

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("saves the profile signed in until now when it was not", async () => {
    mockAccounts = [];
    await render(<AddProfileForm />);
    await fillIn();

    await waitFor(() =>
      expect(mockSaveCurrentAccount).toHaveBeenCalledWith({
        serverName: "Home",
      }),
    );
  });

  it("says why a sign in failed and stays", async () => {
    mockLogin.mockRejectedValue(new Error("Invalid username or password"));
    await render(<AddProfileForm />);
    await fillIn();

    expect(
      await screen.findByText("Invalid username or password"),
    ).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
