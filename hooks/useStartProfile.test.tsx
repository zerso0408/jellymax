import { renderHook, waitFor } from "@testing-library/react-native";
import { PROFILE_SELECT_ROUTE } from "@/constants/Profiles";
import type { SavedServerAccount } from "@/utils/secureCredentials";
import type { StartProfileChoice } from "@/utils/startProfile";
import { resetStartProfileForTests, useStartProfile } from "./useStartProfile";

const SERVER = "http://jellyfin.test";
const mockPush = jest.fn();
const mockLogin = jest.fn();
let mockChoice: StartProfileChoice = { mode: "ask" };
let mockAccounts: SavedServerAccount[] = [];
let mockRestoredId: string | null = "max";
let mockKidsMode = false;

jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ push: mockPush }),
}));
jest.mock("@/hooks/useKidsMode", () => ({
  useKidsMode: () => mockKidsMode,
}));
jest.mock("@/providers/JellyfinProvider", () => ({
  useJellyfin: () => ({ loginWithSavedCredential: mockLogin }),
}));
jest.mock("@/utils/atoms/api", () => {
  const { atom } = jest.requireActual("jotai");
  return {
    apiAtom: atom({ basePath: "http://jellyfin.test" }),
    userAtom: atom({ Id: "max", Name: "Max" }),
    get userIdRestoredAtLaunch() {
      return mockRestoredId;
    },
  };
});
jest.mock("@/utils/secureCredentials", () => ({
  getPreviousServers: () => [
    { address: "http://jellyfin.test", accounts: mockAccounts },
  ],
}));
jest.mock("@/utils/startProfile", () => ({
  ...jest.requireActual("@/utils/startProfile"),
  getStartProfileChoice: () => mockChoice,
}));

const account = (userId: string): SavedServerAccount => ({
  userId,
  username: userId,
  securityType: "none",
  savedAt: 1,
});

describe("useStartProfile", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetStartProfileForTests();
    mockChoice = { mode: "ask" };
    mockAccounts = [account("max"), account("kids")];
    mockRestoredId = "max";
    mockKidsMode = false;
    mockLogin.mockResolvedValue(undefined);
  });

  it("shows the picker over the home as the app launches", async () => {
    await renderHook(() => useStartProfile());
    expect(mockPush).toHaveBeenCalledWith(PROFILE_SELECT_ROUTE);
  });

  it("shows it once per app run, not on every visit to the home", async () => {
    await renderHook(() => useStartProfile());
    await renderHook(() => useStartProfile());
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it("opens the profile chosen to start with", async () => {
    mockChoice = { mode: "profile", userId: "kids" };
    await renderHook(() => useStartProfile());

    expect(mockLogin).toHaveBeenCalledWith(SERVER, "kids");
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("falls back to the picker when that profile does not open", async () => {
    mockChoice = { mode: "profile", userId: "kids" };
    mockLogin.mockRejectedValue(new Error("Session expired"));
    await renderHook(() => useStartProfile());

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith(PROFILE_SELECT_ROUTE),
    );
  });

  it("leaves a session signed in during the run alone", async () => {
    mockRestoredId = null;
    await renderHook(() => useStartProfile());
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("leaves a launch with a single profile alone", async () => {
    mockAccounts = [account("max")];
    await renderHook(() => useStartProfile());
    expect(mockPush).not.toHaveBeenCalled();
  });
});
