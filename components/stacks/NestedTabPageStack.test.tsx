// Each tab that can open a watchlist registers its create and edit sheets as
// modals. The routing spec (utils/tabRoutes.test.ts) stubs every layout, so a
// registration gone would leave it green while the form opens as a plain page.
import { render } from "@testing-library/react-native";
import type { ComponentType, ReactNode } from "react";
import { Platform } from "react-native";
import { requireOnPlatform } from "@/test-utils/reactNative";

type ScreenProps = {
  name: string;
  options?: {
    presentation?: string;
    headerShown?: boolean;
    headerTransparent?: boolean;
  };
};

const mockScreens: ScreenProps[] = [];

jest.mock("expo-router", () => {
  const Stack = ({ children }: { children?: ReactNode }) => children;
  Stack.Screen = (props: ScreenProps) => {
    mockScreens.push(props);
    return null;
  };
  return { Stack };
});
// What the layouts draw in their headers, never rendered here.
jest.mock("@/components/cast/OutputButton", () => ({
  OutputButton: () => null,
}));
jest.mock("@/components/syncplay/SyncPlayButton", () => ({
  SyncPlayButton: () => null,
}));
jest.mock("@/components/more/MoreSidebar", () => ({
  MoreSidebarFrame: () => null,
}));
jest.mock("@/components/PlatformDropdown", () => ({
  PlatformDropdown: () => null,
}));
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ push: jest.fn() }),
}));
jest.mock("@/hooks/useWatchlists", () => ({
  useStreamystatsEnabled: () => true,
}));
jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({
    settings: { libraryOptions: {} },
    updateSettings: jest.fn(),
    pluginSettings: undefined,
  }),
}));

const LAYOUTS: Record<string, () => ComponentType> = {
  "(home)": () => require("@/app/(auth)/(tabs)/(home)/_layout").default,
  "(libraries)": () =>
    require("@/app/(auth)/(tabs)/(libraries)/_layout").default,
  "(search)": () => require("@/app/(auth)/(tabs)/(search)/_layout").default,
  "(more)": () => require("@/app/(auth)/(tabs)/(more)/_layout").default,
  "(tv-watchlists)": () =>
    require("@/app/(auth)/(tabs)/(tv-watchlists)/_layout").default,
};

describe("watchlist sheets", () => {
  beforeEach(() => {
    mockScreens.length = 0;
  });

  test.each(Object.keys(LAYOUTS))(
    "%s opens the create and edit sheets as modals",
    async (tab) => {
      const Layout = LAYOUTS[tab]();
      await render(<Layout />);

      const presentation = (name: string) =>
        mockScreens.find((screen) => screen.name === name)?.options
          ?.presentation;
      expect(presentation("watchlists/create")).toBe("modal");
      expect(presentation("watchlists/edit/[watchlistId]")).toBe("modal");
    },
  );
});

const TV_LAYOUTS: Record<string, () => ComponentType> = {
  "(tv-favorites)": () =>
    require("@/app/(auth)/(tabs)/(tv-favorites)/_layout").default,
  "(tv-settings)": () =>
    require("@/app/(auth)/(tabs)/(tv-settings)/_layout").default,
  "(tv-watchlists)": () =>
    require("@/app/(auth)/(tabs)/(tv-watchlists)/_layout").default,
};

// A visible header bar makes UINavigationController frame the stack at the
// bar's height first, then relayout full-screen — the upward jump on mount.
describe("tv tab index screens", () => {
  beforeEach(() => {
    mockScreens.length = 0;
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test.each(Object.keys(TV_LAYOUTS))(
    "%s registers index without a navigation bar",
    async (tab) => {
      jest.spyOn(Platform, "isTV", "get").mockReturnValue(true);
      const Layout = TV_LAYOUTS[tab]();
      await render(<Layout />);

      const index = mockScreens.find((screen) => screen.name === "index");
      expect(index?.options?.headerShown).toBe(false);
      expect(index?.options?.headerTransparent).toBe(true);
    },
  );

  // On a phone these two are tabs only when the user put them in the bar
  // (utils/phoneTabs.ts), titled as their pages are in More.
  test.each(["(tv-favorites)", "(tv-watchlists)"])(
    "%s shows a titled navigation bar on a phone",
    async (tab) => {
      jest.spyOn(Platform, "isTV", "get").mockReturnValue(false);
      const Layout = TV_LAYOUTS[tab]();
      await render(<Layout />);

      const index = mockScreens.find((screen) => screen.name === "index");
      expect(index?.options?.headerShown).toBe(true);
      expect(
        (index?.options as { headerTitle?: string })?.headerTitle,
      ).toBeTruthy();
    },
  );

  test("stackScreenOptions hides the header on TV", () => {
    const options = requireOnPlatform(
      { OS: "ios", isTV: true },
      () =>
        require("@/components/stacks/NestedTabPageStack").stackScreenOptions,
    );
    expect(options.headerShown).toBe(false);
    expect(options.headerTransparent).toBe(true);
  });
});
