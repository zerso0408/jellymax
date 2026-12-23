import { act, render, screen } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { useContext } from "react";
import { Dimensions, Text } from "react-native";
import {
  APP_SIDEBAR_ANIMATION_MS,
  APP_SIDEBAR_HIDDEN_KEY,
  APP_SIDEBAR_WIDTH,
} from "@/constants/WebSidebar";
import {
  appSidebarHiddenAtom,
  SidebarPaneWidthContext,
} from "@/utils/atoms/webSidebar";
import { storage } from "@/utils/mmkv";
import { AppSidebarFrame } from "./AppSidebarFrame";

jest.mock(
  "react-native-reanimated",
  () => jest.requireActual("@/test-utils/reanimated").reanimatedModule,
);
// The sidebar has its own spec: here it only has to be there.
jest.mock("./AppSidebar", () => ({
  AppSidebar: () => {
    const { Text } = require("react-native");
    return <Text testID='app-sidebar'>sidebar</Text>;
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
  jest.useRealTimers();
  jest.restoreAllMocks();
  storage.remove(APP_SIDEBAR_HIDDEN_KEY);
});

test("off, the tabs stand alone and size by the window", async () => {
  await renderFrame(false);
  expect(screen.queryByTestId("app-sidebar")).toBeNull();
  expect(screen.getByTestId("pane")).toHaveTextContent("null");
});

test("on, the pages size by what the sidebar leaves", async () => {
  await renderFrame(true);
  expect(screen.getByTestId("app-sidebar")).toBeTruthy();
  expect(screen.getByTestId("pane")).toHaveTextContent(
    String(1316 - APP_SIDEBAR_WIDTH),
  );
});

test("put away, the pages take the window once the slide is over", async () => {
  jest.useFakeTimers();
  const store = await renderFrame(true);
  await act(() => store.set(appSidebarHiddenAtom, true));
  // Still mounted, to slide back in at once, but out of VoiceOver's reach.
  expect(screen.queryByTestId("app-sidebar")).toBeNull();
  expect(
    screen.getByTestId("app-sidebar", { includeHiddenElements: true }),
  ).toBeTruthy();
  expect(screen.getByTestId("pane")).toHaveTextContent(
    String(1316 - APP_SIDEBAR_WIDTH),
  );
  await act(() => jest.advanceTimersByTime(APP_SIDEBAR_ANIMATION_MS));
  expect(screen.getByTestId("pane")).toHaveTextContent("1316");
});
