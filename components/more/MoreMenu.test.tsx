import { fireEvent, render, screen } from "@testing-library/react-native";
import { getDefaultStore } from "jotai";
import { MoreMenu } from "@/components/more/MoreMenu";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";

const mockPush = jest.fn();
let mockKidsMode = false;
let mockSettings: Record<string, unknown> = {};

jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ push: mockPush }),
}));
jest.mock("@/providers/JellyfinProvider", () => {
  const { atom } = jest.requireActual("jotai");
  return { userAtom: atom({ Id: "user-1" }), apiAtom: atom(null) };
});
jest.mock("@/hooks/useKidsMode", () => ({
  useKidsMode: () => mockKidsMode,
}));
jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({ settings: mockSettings }),
}));
// The links have their own spec, utils/customLinks.test.tsx: here only
// whether the menu shows them.
jest.mock("@/components/more/CustomLinksGroup", () => {
  const { Text } = jest.requireActual("react-native");
  return { CustomLinksGroup: () => <Text>custom links</Text> };
});
// The TV rows carry focus animation the menu has nothing to do with.
jest.mock("@/components/tv", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    TVSectionHeader: ({ title }: { title: string }) => <Text>{title}</Text>,
    TVSettingsRow: ({
      label,
      onPress,
    }: {
      label: string;
      onPress: () => void;
    }) => (
      <Pressable onPress={onPress}>
        <Text>{label}</Text>
      </Pressable>
    ),
  };
});
jest.mock("@/constants/TVTypography", () => ({
  useScaledTVTypography: () => ({ title: 40 }),
}));

// Quick Connect's sheet has its own spec, QuickConnect.test.tsx: here only the group it
// draws with the rows the menu adds.
jest.mock("@/components/settings/QuickConnect", () => {
  const { Text, View } = jest.requireActual("react-native");
  return {
    QuickConnect: ({
      title,
      extraRows,
    }: {
      title: string;
      extraRows: React.ReactNode;
    }) => (
      <View>
        <Text>{title}</Text>
        {extraRows}
      </View>
    ),
  };
});

const SEERR = { seerrServerUrl: "https://seerr.example.com" };

beforeEach(() => {
  mockPush.mockReset();
  mockSettings = {};
  mockKidsMode = false;
  getDefaultStore().set(userAtom, { Id: "user-1" } as never);
  getDefaultStore().set(apiAtom, null as never);
});

describe("More menu, phone", () => {
  test("offers no settings to a kids profile", async () => {
    mockKidsMode = true;
    await render(<MoreMenu />);

    expect(screen.queryByText("tabs.settings")).toBeNull();
    expect(screen.queryByText("remote.title")).toBeNull();
    expect(screen.getByText("tabs.favorites")).toBeTruthy();
  });

  test("opens the profiles from the signed in user's row", async () => {
    getDefaultStore().set(userAtom, { Id: "user-1", Name: "Max" } as never);
    getDefaultStore().set(apiAtom, {
      basePath: "http://jellyfin.test",
    } as never);
    await render(<MoreMenu />);

    fireEvent.press(screen.getByText("Max"));

    expect(mockPush).toHaveBeenCalledWith("/(auth)/(tabs)/(more)/profiles");
  });

  test("opens each row in the More tab", async () => {
    getDefaultStore().set(userAtom, {
      Id: "admin",
      Policy: { IsAdministrator: true },
    } as never);
    mockSettings = SEERR;
    await render(<MoreMenu />);

    for (const [label, href] of [
      ["tabs.favorites", "/(auth)/(tabs)/(more)/favorites"],
      ["watchlists.title", "/(auth)/(tabs)/(more)/watchlists"],
      ["remote.title", "/(auth)/(tabs)/(more)/remote"],
      ["home.sessions.title", "/(auth)/(tabs)/(more)/sessions"],
      ["server_admin.title", "/(auth)/(tabs)/(more)/server"],
      ["tabs.settings", "/(auth)/(tabs)/(more)/settings"],
    ]) {
      await fireEvent.press(screen.getByText(label));
      expect(mockPush).toHaveBeenLastCalledWith(href);
    }
  });

  // The rows that used to be tabs keep the settings that hid those tabs.
  test("shows the watchlist with a Seerr server, unless it is hidden", async () => {
    const view = await render(<MoreMenu />);
    expect(screen.queryByText("watchlists.title")).toBeNull();
    await view.unmount();

    mockSettings = SEERR;
    const shown = await render(<MoreMenu />);
    expect(screen.getByText("watchlists.title")).toBeTruthy();
    await shown.unmount();

    mockSettings = { ...SEERR, hideWatchlistsTab: true };
    await render(<MoreMenu />);
    expect(screen.queryByText("watchlists.title")).toBeNull();
  });

  test("shows the server's links only when they are turned on", async () => {
    const view = await render(<MoreMenu />);
    expect(screen.queryByText("custom links")).toBeNull();
    await view.unmount();

    mockSettings = { showCustomMenuLinks: true };
    await render(<MoreMenu />);
    expect(screen.getByText("custom links")).toBeTruthy();
  });

  // Sessions was a header button on Home that only administrators had.
  test("shows sessions and the server to an administrator only", async () => {
    const view = await render(<MoreMenu />);
    expect(screen.queryByText("home.sessions.title")).toBeNull();
    expect(screen.queryByText("server_admin.title")).toBeNull();
    await view.unmount();

    getDefaultStore().set(userAtom, {
      Id: "admin",
      Policy: { IsAdministrator: true },
    } as never);
    await render(<MoreMenu />);
    expect(screen.getByText("home.sessions.title")).toBeTruthy();
    expect(screen.getByText("server_admin.title")).toBeTruthy();
  });

  // Signing in another device moved here from the settings.
  test("signs in other devices, a TV with this phone", async () => {
    await render(<MoreMenu />);
    expect(screen.getByText("more.other_devices")).toBeTruthy();

    await fireEvent.press(screen.getByText("pairing.pair_with_phone"));
    expect(mockPush).toHaveBeenCalledWith(
      "/(auth)/(tabs)/(more)/companion-login",
    );
  });

  test("a kids profile signs no other device in", async () => {
    mockKidsMode = true;
    await render(<MoreMenu />);
    expect(screen.queryByText("more.other_devices")).toBeNull();
  });

  // Home's header already has a downloads button; a row here showed the same
  // page twice.
  test("has no downloads row", async () => {
    await render(<MoreMenu />);
    expect(screen.queryByText("home.downloads.downloads_title")).toBeNull();
  });
});
