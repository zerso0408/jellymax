import {
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import { getDefaultStore } from "jotai";
import Settings from "@/app/(auth)/(tabs)/(more)/settings";
import { apiAtom } from "@/providers/JellyfinProvider";

const mockPush = jest.fn();
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ push: mockPush }),
}));
jest.mock("@/providers/JellyfinProvider", () => {
  const { atom } = jest.requireActual("jotai");
  return {
    userAtom: atom({ Id: "user-1", Name: "Ada" }),
    apiAtom: atom(null),
    useJellyfin: () => ({ logout: jest.fn() }),
  };
});
// The sections that are not this screen's own have their specs.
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
// No Home Screen Sections: the home screen page still has its display settings.
jest.mock("@/hooks/useHomeScreenSections", () => ({
  useHomeScreenSections: () => ({ sections: null, refetch: jest.fn() }),
}));
jest.mock("@/hooks/useMyNotifications", () => ({
  useMyNotifications: () => ({ supported: false, mine: undefined }),
}));
jest.mock("@/providers/SyncPlayProvider", () => ({
  useSyncPlay: () => ({ available: false }),
}));

beforeEach(() => {
  mockPush.mockReset();
  getDefaultStore().set(apiAtom, {
    basePath: "http://jellyfin.test",
    accessToken: "0123456789abcdef",
  } as never);
});

describe("Settings", () => {
  test("lists the home screen first and leaves out what the server lacks", async () => {
    await render(<Settings />);
    const ids = screen
      .getAllByTestId(/^settings-category-/)
      .map((row) => row.props.testID);
    expect(ids[0]).toBe("settings-category-home-screen");
    expect(ids).not.toContain("settings-category-notifications");
  });

  test("splits the screens into headed groups", async () => {
    await render(<Settings />);
    const inGroup = (group: string) =>
      within(screen.getByTestId(`settings-group-${group}`))
        .queryAllByTestId(/^settings-category-/)
        .map((row) => row.props.testID.replace("settings-category-", ""));

    expect(screen.getByText("home.settings.groups.general")).toBeTruthy();
    expect(inGroup("general")).toEqual([
      "home-screen",
      "appearance",
      "tab-bar",
      "intro",
    ]);
    expect(inGroup("playback")).toEqual([
      "playback-controls",
      "audio-subtitles",
    ]);
    expect(inGroup("media")).toEqual(
      expect.arrayContaining(["downloads", "music"]),
    );
    expect(inGroup("services")).toEqual(["plugins", "network"]);
    expect(inGroup("system")).toEqual(["logs"]);
  });

  test("hides the token but for its end until tapped", async () => {
    await render(<Settings />);
    expect(screen.queryByText("0123456789abcdef")).toBeNull();
    expect(screen.getByText("••••••••cdef")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("settings-token"));
    expect(screen.getByText("0123456789abcdef")).toBeTruthy();
  });

  test("finds a setting and opens the screen it is on", async () => {
    await render(<Settings />);
    await fireEvent.changeText(
      screen.getByTestId("settings-search"),
      "home.settings.downloads.network",
    );

    expect(screen.queryByTestId(/^settings-category-/)).toBeNull();
    await fireEvent.press(screen.getByText("home.settings.downloads.network"));
    expect(mockPush).toHaveBeenCalledWith("/settings/downloads/page");
  });

  test("says when nothing matches", async () => {
    await render(<Settings />);
    await fireEvent.changeText(
      screen.getByTestId("settings-search"),
      "nothing like this",
    );
    expect(screen.getByText("home.settings.search.no_results")).toBeTruthy();
  });

  test("Quick Connect and the TV pairing moved to the More tab", async () => {
    await render(<Settings />);
    expect(screen.queryByText("pairing.pair_with_phone")).toBeNull();
    expect(
      screen.queryByText("home.settings.quick_connect.authorize_button"),
    ).toBeNull();
  });
});
