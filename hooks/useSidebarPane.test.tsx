import { renderHook } from "@testing-library/react-native";
import { Dimensions, Platform } from "react-native";
import {
  WEB_SIDEBAR_MIN_WINDOW,
  WEB_SIDEBAR_WIDTH,
} from "@/constants/WebSidebar";
import { SidebarPaneWidthContext } from "@/utils/atoms/webSidebar";
import { useSidebarPane } from "./useSidebarPane";

const at = (width: number) =>
  jest
    .spyOn(Dimensions, "get")
    .mockReturnValue({ width, height: 1200, scale: 2, fontScale: 1 });

const onIos = (isPad: boolean) => {
  jest.replaceProperty(Platform, "OS", "ios");
  Object.defineProperty(Platform, "isPad", {
    value: isPad,
    configurable: true,
  });
};

afterEach(() => {
  jest.restoreAllMocks();
  Object.defineProperty(Platform, "isPad", {
    value: undefined,
    configurable: true,
  });
});

test("a wide iPad gets the sidebar, its list the rest, no scroll bar", async () => {
  onIos(true);
  at(915);
  const { result } = await renderHook(() => useSidebarPane());
  expect(result.current).toEqual({
    hasSidebar: true,
    appSidebar: true,
    sidebarWidth: WEB_SIDEBAR_WIDTH,
    scrollbarWidth: 0,
    listWidth: 915 - WEB_SIDEBAR_WIDTH,
  });
});

test("an iPad narrowed by Split View, and a phone, keep the page alone", async () => {
  onIos(true);
  at(WEB_SIDEBAR_MIN_WINDOW - 1);
  expect((await renderHook(() => useSidebarPane())).result.current).toEqual(
    expect.objectContaining({ hasSidebar: false, listWidth: 799 }),
  );

  onIos(false);
  at(932);
  expect(
    (await renderHook(() => useSidebarPane())).result.current.hasSidebar,
  ).toBe(false);
});

test("inside a frame or beside the app's sidebar, the list takes the measured pane", async () => {
  onIos(true);
  at(1316);
  const { result } = await renderHook(() => useSidebarPane(), {
    wrapper: ({ children }) => (
      <SidebarPaneWidthContext value={760}>{children}</SidebarPaneWidthContext>
    ),
  });
  expect(result.current.listWidth).toBe(760);
});

test("a browser window has a sidebar of its own, not the app's", async () => {
  jest.replaceProperty(Platform, "OS", "web" as never);
  at(1280);
  const { result } = await renderHook(() => useSidebarPane());
  expect(result.current).toEqual(
    expect.objectContaining({ hasSidebar: true, appSidebar: false }),
  );
});
