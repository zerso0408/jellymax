import {
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import { getDefaultStore } from "jotai";
import { Dimensions, Platform, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { MoreSidebarFrame } from "./MoreSidebar";

// The real one: the frame hands its page insets through the context.
jest.mock("react-native-safe-area-context", () =>
  jest.requireActual("../../node_modules/react-native-safe-area-context"),
);
let mockKidsMode = false;
jest.mock("@/providers/JellyfinProvider", () =>
  jest.requireActual("@/test-utils/realSessionAtoms"),
);
jest.mock("@/hooks/useKidsMode", () => ({ useKidsMode: () => mockKidsMode }));
jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({ settings: {} }),
}));
jest.mock("@/hooks/useMyNotifications", () => ({
  useMyNotifications: () => ({ supported: false, mine: undefined }),
}));
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ push: jest.fn() }),
}));
// Its sheet has a spec of its own, QuickConnect.test.tsx.
jest.mock("@/components/settings/QuickConnect", () => ({
  QuickConnect: ({
    renderTrigger,
  }: {
    renderTrigger: (open: () => void) => React.ReactNode;
  }) => renderTrigger(() => {}),
}));

const setOptions = jest.fn();

const Page = () => <Text testID='page'>{useSafeAreaInsets().right}</Text>;

/** The page and its sidebar; answers the names of the stack a press leaves. */
const renderAt = async (routeName: string, stack: string[], width = 1280) => {
  jest
    .spyOn(Dimensions, "get")
    .mockReturnValue({ width, height: 800, scale: 1, fontScale: 1 });
  let routes = stack.map((name) => ({ name, key: `${name}-key` }));
  const navigation = {
    getState: () => ({
      key: "stack",
      stale: false,
      index: routes.length - 1,
      routes,
    }),
    dispatch: ({ payload }: { payload: unknown }) => {
      const next = payload as { stale: boolean; index: number } & {
        routes: typeof routes;
      };
      // expo-router ignores a state that is not whole.
      expect(next.stale).toBe(false);
      expect(next.index).toBe(next.routes.length - 1);
      routes = next.routes;
    },
    setOptions,
  };
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width, height: 800 },
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
      }}
    >
      <MoreSidebarFrame routeName={routeName} navigation={navigation as never}>
        <Page />
      </MoreSidebarFrame>
    </SafeAreaProvider>,
  );
  return () => routes;
};

beforeEach(() => {
  mockKidsMode = false;
  jest.replaceProperty(Platform, "OS", "web" as never);
  getDefaultStore().set(apiAtom, { basePath: "http://jellyfin.test" } as never);
  getDefaultStore().set(userAtom, {
    Id: "user-1",
    Name: "Ada",
    Policy: { IsAdministrator: true },
  } as never);
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  Object.defineProperty(Platform, "isPad", {
    value: undefined,
    configurable: true,
  });
});

test("the menu stands beside its first page", async () => {
  await renderAt("index", ["index"]);
  const sidebar = within(screen.getByTestId("more-sidebar"));
  expect(
    sidebar.getByRole("button", { name: "tabs.favorites" }),
  ).toBeSelected();
  expect(sidebar.getByRole("button", { name: "Ada" })).toBeTruthy();
  expect(screen.getByTestId("page")).toBeTruthy();
});

test("an entry takes the place of the one before it, over the tab's page", async () => {
  const stack = await renderAt("server/users/index", [
    "index",
    "server/index",
    "server/users/index",
  ]);
  await fireEvent.press(
    screen.getByRole("button", { name: "home.sessions.title" }),
  );
  expect(stack()).toEqual([
    { name: "index", key: "index-key" },
    { name: "sessions/index" },
  ]);
});

test("a settings page lists the categories, and opens the next over the overview", async () => {
  const stack = await renderAt("settings/appearance/page", [
    "index",
    "settings",
    "settings/appearance/page",
  ]);
  expect(screen.getByTestId("settings-sidebar-appearance")).toBeSelected();

  await fireEvent.press(screen.getByTestId("settings-sidebar-music"));
  expect(stack().map((route) => route.name)).toEqual([
    "index",
    "settings",
    "settings/music/page",
  ]);
});

test("the search in the sidebar opens the screen a setting is on", async () => {
  const stack = await renderAt("settings", ["index", "settings"]);
  await fireEvent.changeText(
    screen.getByTestId("settings-search"),
    "home.settings.appearance.show_hero_carousel",
  );
  await fireEvent.press(
    screen.getByText("home.settings.appearance.show_hero_carousel"),
  );
  expect(stack().at(-1)?.name).toBe("settings/home-screen/page");
});

test("rows of settings keep a readable width, posters take it all", async () => {
  await renderAt("settings", ["index", "settings"]);
  // 1280 less the sidebar (232), the scroll bar (10) and the width kept (792).
  expect(screen.getByTestId("page")).toHaveTextContent("246");
  await screen.unmount();

  await renderAt("favorites/see-all", ["index", "favorites/see-all"]);
  expect(screen.getByTestId("page")).toHaveTextContent("0");
});

test("no sidebar beside an item, in a narrow window, or on a phone", async () => {
  await renderAt("items/page", ["index", "items/page"]);
  expect(screen.queryByTestId("more-sidebar")).toBeNull();
  await screen.unmount();

  await renderAt("index", ["index"], 600);
  expect(screen.queryByTestId("more-sidebar")).toBeNull();
  await screen.unmount();

  jest.replaceProperty(Platform, "OS", "ios");
  await renderAt("index", ["index"]);
  expect(screen.queryByTestId("more-sidebar")).toBeNull();
});

test("a kids profile gets no settings", async () => {
  mockKidsMode = true;
  await renderAt("index", ["index"]);
  expect(screen.queryByRole("button", { name: "tabs.settings" })).toBeNull();
  await screen.unmount();

  await renderAt("settings", ["index", "settings"]);
  expect(screen.queryByTestId("settings-sidebar")).toBeNull();
});

test("on a wide iPad a settings page drops its header title and back button", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  Object.defineProperty(Platform, "isPad", { value: true, configurable: true });
  await renderAt("settings/appearance/page", [
    "index",
    "settings/appearance/page",
  ]);
  expect(screen.getByTestId("settings-sidebar")).toBeTruthy();
  expect(setOptions).toHaveBeenLastCalledWith({
    headerBackVisible: false,
    headerTitle: "",
  });
  await screen.unmount();

  // Narrowed by Split View: no sidebar, so the title comes back.
  await renderAt(
    "settings/appearance/page",
    ["index", "settings/appearance/page"],
    700,
  );
  expect(screen.queryByTestId("settings-sidebar")).toBeNull();
  expect(setOptions).toHaveBeenLastCalledWith({
    headerBackVisible: true,
    headerTitle: undefined,
  });
});

test("a page of the More menu drops it too, an item's page keeps it", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  Object.defineProperty(Platform, "isPad", { value: true, configurable: true });
  await renderAt("sessions/index", ["index", "sessions/index"]);
  // The app's sidebar holds the More menu on an iPad.
  expect(screen.queryByTestId("more-sidebar")).toBeNull();
  expect(screen.getByTestId("page")).toBeTruthy();
  expect(setOptions).toHaveBeenLastCalledWith({
    headerBackVisible: false,
    headerTitle: "",
  });
  await screen.unmount();
  setOptions.mockClear();

  await renderAt("items/page", ["index", "items/page"]);
  expect(setOptions).not.toHaveBeenCalled();
});

test("in a browser the header keeps its title, only the back button goes", async () => {
  await renderAt("settings/appearance/page", [
    "index",
    "settings/appearance/page",
  ]);
  expect(setOptions).toHaveBeenLastCalledWith({ headerBackVisible: false });
});

test("on an iPad the settings' categories have no way back to More, nor a fold button", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  Object.defineProperty(Platform, "isPad", { value: true, configurable: true });
  await renderAt("settings/appearance/page", [
    "index",
    "settings/appearance/page",
  ]);
  const sidebar = within(screen.getByTestId("settings-sidebar"));
  expect(sidebar.queryByRole("button", { name: "tabs.more" })).toBeNull();
  expect(
    sidebar.queryByRole("button", { name: "common.collapse_sidebar" }),
  ).toBeNull();
});
