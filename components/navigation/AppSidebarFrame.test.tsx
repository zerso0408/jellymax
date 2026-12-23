import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { useContext, useEffect } from "react";
import { Dimensions, Platform, Text } from "react-native";
import * as Reanimated from "react-native-reanimated";
import {
  APP_SIDEBAR_HIDDEN_KEY,
  APP_SIDEBAR_WIDTH,
} from "@/constants/WebSidebar";
import {
  appSidebarHiddenAtom,
  SidebarPaneWidthContext,
  sidebarSwipeSpotsAtom,
} from "@/utils/atoms/webSidebar";
import { storage } from "@/utils/mmkv";
import { AppSidebarFrame } from "./AppSidebarFrame";

jest.mock(
  "react-native-reanimated",
  () => jest.requireActual("@/test-utils/reanimated").reanimatedModule,
);
jest.mock(
  "react-native-gesture-handler",
  () => jest.requireActual("@/test-utils/gestureHandler").gestureHandlerModule,
);
// The sidebar has its own spec: here it only has to be there, with one entry
// that does what its rows do after a pick.
jest.mock("./AppSidebar", () => ({
  AppSidebar: () => {
    const { Pressable, Text } = require("react-native");
    const { useContext } = require("react");
    const { AppSidebarPickContext } = require("@/utils/atoms/webSidebar");
    const afterPick = useContext(AppSidebarPickContext);
    return (
      <Pressable testID='app-sidebar' onPress={() => afterPick?.()}>
        <Text>sidebar</Text>
      </Pressable>
    );
  },
}));

const Pane = () => (
  <Text testID='pane'>{String(useContext(SidebarPaneWidthContext))}</Text>
);

const renderFrame = async (enabled: boolean) => {
  const store = createStore();
  await render(
    <JotaiProvider store={store}>
      <AppSidebarFrame enabled={enabled}>
        <Pane />
      </AppSidebarFrame>
    </JotaiProvider>,
  );
  return store;
};

beforeEach(() => {
  jest
    .spyOn(Dimensions, "get")
    .mockReturnValue({ width: 1316, height: 915, scale: 2, fontScale: 1 });
});
afterEach(() => {
  jest.restoreAllMocks();
  storage.remove(APP_SIDEBAR_HIDDEN_KEY);
});

test("off, the tabs stand alone and size by the window", async () => {
  await renderFrame(false);
  expect(screen.queryByTestId("app-sidebar")).toBeNull();
  expect(screen.getByTestId("pane")).toHaveTextContent("null");
});

// A desktop window dragged past the threshold built every open page again.
test("coming and going, the sidebar leaves the pages mounted", async () => {
  const mounted = jest.fn();
  const Page = () => {
    useEffect(() => {
      mounted();
    }, []);
    return null;
  };
  const tree = (enabled: boolean) => (
    <JotaiProvider store={createStore()}>
      <AppSidebarFrame enabled={enabled}>
        <Page />
      </AppSidebarFrame>
    </JotaiProvider>
  );
  const view = await render(tree(true));
  await view.rerender(tree(false));
  await view.rerender(tree(true));
  expect(mounted).toHaveBeenCalledTimes(1);
});

test("on, the pages size by what the sidebar leaves", async () => {
  await renderFrame(true);
  expect(screen.getByTestId("app-sidebar")).toBeTruthy();
  expect(screen.getByTestId("pane")).toHaveTextContent(
    String(1316 - APP_SIDEBAR_WIDTH),
  );
});

test("put away, the pages lay out for the window at once", async () => {
  const store = await renderFrame(true);
  await act(() => store.set(appSidebarHiddenAtom, true));
  // Still mounted, to slide back in at once, but out of VoiceOver's reach.
  expect(screen.queryByTestId("app-sidebar")).toBeNull();
  expect(
    screen.getByTestId("app-sidebar", { includeHiddenElements: true }),
  ).toBeTruthy();
  // The slide moves the page to where it is laid out: the width is the end's.
  expect(screen.getByTestId("pane")).toHaveTextContent("1316");
});

test("brought back, the pages narrow once the sidebar is in", async () => {
  const store = await renderFrame(true);
  await act(() => store.set(appSidebarHiddenAtom, true));
  await act(() => store.set(appSidebarHiddenAtom, false));
  // The slide runs over a page still wide, and ends (at once here) by
  // laying it out beside the sidebar.
  expect(screen.getByTestId("pane")).toHaveTextContent(
    String(1316 - APP_SIDEBAR_WIDTH),
  );
  expect(screen.getByTestId("app-sidebar")).toBeTruthy();
});

// The spring settles long after the eye sees it still: the page waited for
// that, and the search's buttons at its right edge stayed out of the window.
test("brought back, the pages narrow as the sidebar is seen in, not at the spring's end", async () => {
  jest.useFakeTimers();
  const store = await renderFrame(true);
  await act(() => store.set(appSidebarHiddenAtom, true));
  // The slide away starts on a frame after the wide layout.
  await act(() => jest.advanceTimersByTime(100));
  const spring = jest
    .spyOn(Reanimated, "withSpring")
    // Arrives, and never says it finished.
    .mockImplementation(((toValue: number) => toValue) as never);
  try {
    await act(() => store.set(appSidebarHiddenAtom, false));
    expect(screen.getByTestId("pane")).toHaveTextContent(
      String(1316 - APP_SIDEBAR_WIDTH),
    );
  } finally {
    spring.mockRestore();
    jest.useRealTimers();
  }
});

test("put away, a page with its left edge free offers it to a swipe", async () => {
  const store = await renderFrame(true);
  // Shown, the sidebar itself takes the swipe away: no edge.
  await act(() => store.set(sidebarSwipeSpotsAtom, 1));
  expect(screen.queryByTestId("app-sidebar-edge")).toBeNull();
  await act(() => store.set(appSidebarHiddenAtom, true));
  expect(screen.getByTestId("app-sidebar-edge")).toBeTruthy();
  // A back button's page leaves the edge to the system's back swipe.
  await act(() => store.set(sidebarSwipeSpotsAtom, 0));
  expect(screen.queryByTestId("app-sidebar-edge")).toBeNull();
});

test("a window dragged wide has its pages narrowed at once, without a slide", async () => {
  const tree = (enabled: boolean) => (
    <JotaiProvider store={createStore()}>
      <AppSidebarFrame enabled={enabled}>
        <Pane />
      </AppSidebarFrame>
    </JotaiProvider>
  );
  const view = await render(tree(false));
  await view.rerender(tree(true));
  expect(screen.getByTestId("pane")).toHaveTextContent(
    String(1316 - APP_SIDEBAR_WIDTH),
  );
});

/** An iPad, held upright or wide. */
const asIPad = (upright: boolean) => {
  jest.replaceProperty(Platform, "OS", "ios");
  Object.defineProperty(Platform, "isPad", { value: true, configurable: true });
  jest
    .spyOn(Dimensions, "get")
    .mockReturnValue(
      upright
        ? { width: 915, height: 1316, scale: 2, fontScale: 1 }
        : { width: 1316, height: 915, scale: 2, fontScale: 1 },
    );
};
afterEach(() => {
  Object.defineProperty(Platform, "isPad", {
    value: false,
    configurable: true,
  });
});

test("an upright iPad has the sidebar over the page, put away until asked", async () => {
  asIPad(true);
  const store = await renderFrame(true);
  expect(store.get(appSidebarHiddenAtom)).toBe(true);
  await act(async () => store.set(appSidebarHiddenAtom, false));
  // Out, it takes none of the page's width.
  expect(screen.getByTestId("pane")).toHaveTextContent("915");
  expect(screen.getByTestId("app-sidebar-backdrop")).toBeTruthy();
});

test("over the page, a tap beside the sidebar or a pick in it puts it away", async () => {
  asIPad(true);
  const store = await renderFrame(true);
  await act(async () => store.set(appSidebarHiddenAtom, false));
  await fireEvent.press(screen.getByTestId("app-sidebar-backdrop"));
  expect(store.get(appSidebarHiddenAtom)).toBe(true);

  await act(async () => store.set(appSidebarHiddenAtom, false));
  await fireEvent.press(screen.getByTestId("app-sidebar"));
  expect(store.get(appSidebarHiddenAtom)).toBe(true);
});

test("held wide, the sidebar stands beside the page and a pick leaves it out", async () => {
  asIPad(false);
  const store = await renderFrame(true);
  expect(store.get(appSidebarHiddenAtom)).toBe(false);
  expect(screen.queryByTestId("app-sidebar-backdrop")).toBeNull();
  await fireEvent.press(screen.getByTestId("app-sidebar"));
  expect(store.get(appSidebarHiddenAtom)).toBe(false);
});

// Upright, it starts put away each time; the choice made wide is the one kept.
test("putting it away upright leaves what the wide iPad keeps", async () => {
  asIPad(true);
  const store = await renderFrame(true);
  await act(async () => store.set(appSidebarHiddenAtom, false));
  await act(async () => store.set(appSidebarHiddenAtom, true));
  expect(storage.getBoolean(APP_SIDEBAR_HIDDEN_KEY)).toBeUndefined();
});
