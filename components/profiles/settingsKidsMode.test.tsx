import { fireEvent, render, screen } from "@testing-library/react-native";
import Settings from "@/app/(auth)/(tabs)/(more)/settings";

const mockReplace = jest.fn();
let mockKidsMode = true;

jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ push: jest.fn(), replace: mockReplace }),
}));
jest.mock("@/hooks/useKidsMode", () => ({
  useKidsMode: () => mockKidsMode,
}));
jest.mock("@/providers/JellyfinProvider", () => {
  const { atom } = jest.requireActual("jotai");
  return {
    userAtom: atom({ Id: "user-1", Name: "Kinder" }),
    useJellyfin: () => ({ logout: jest.fn() }),
  };
});
// The screen's own sections, which a kids profile never reaches.
jest.mock("@/components/common/HeaderButton", () => ({
  HeaderButton: () => null,
}));
jest.mock("@/components/settings/AppLanguageSelector", () => ({
  AppLanguageSelector: () => null,
}));
jest.mock("@/components/settings/StorageSettings", () => ({
  StorageSettings: () => null,
}));
jest.mock("@/components/settings/ProfileHeaderCard", () => ({
  ProfileHeaderCard: () => null,
}));
jest.mock("@/components/settings/SettingsInfoGroup", () => ({
  SettingsInfoGroup: () => null,
}));
jest.mock("@/hooks/useHomeScreenSections", () => ({
  useHomeScreenSections: () => ({ sections: null, refetch: jest.fn() }),
}));
jest.mock("@/hooks/useMyNotifications", () => ({
  useMyNotifications: () => ({ supported: false, mine: undefined }),
}));
jest.mock("@/providers/SyncPlayProvider", () => ({
  useSyncPlay: () => ({ available: false }),
}));

// Spec of the kids mode gate in app/(auth)/(tabs)/(more)/settings.tsx: under
// app/ it would be a route.
describe("Settings in kids mode", () => {
  beforeEach(() => {
    mockReplace.mockReset();
    mockKidsMode = true;
  });

  test("shows the lock and the way out instead, a way in the menu does not offer", async () => {
    await render(<Settings />);

    expect(screen.getByText("profiles.kids_mode_locked_title")).toBeTruthy();
    expect(screen.queryByText("pairing.pair_with_phone")).toBeNull();

    await fireEvent.press(screen.getByText("profiles.switch"));
    expect(mockReplace).toHaveBeenCalledWith("/(auth)/(tabs)/(more)/profiles");
  });

  test("shows the settings to a grown-up profile", async () => {
    mockKidsMode = false;
    await render(<Settings />);

    expect(screen.queryByText("profiles.kids_mode_locked_title")).toBeNull();
    expect(screen.getByTestId("settings-search")).toBeTruthy();
  });
});
