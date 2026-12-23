import { renderHook } from "@testing-library/react-native";
import { Dimensions, Platform } from "react-native";
import { WEB_SCROLLBAR_WIDTH } from "@/constants/WebHeader";
import { WEB_SIDEBAR_MIN_WINDOW } from "@/constants/WebSidebar";
import { SidebarPaneWidthContext } from "@/utils/atoms/webSidebar";
import { PaneWindowContext } from "@/utils/desktop/paneWindow";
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
    scrollbarWidth: 0,
    listWidth: 915,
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

test("a browser window as wide has the sidebar, and its scroll bar in the page", async () => {
  jest.replaceProperty(Platform, "OS", "web" as never);
  at(1280);
  const { result } = await renderHook(() => useSidebarPane());
  expect(result.current).toEqual({
    hasSidebar: true,
    scrollbarWidth: WEB_SCROLLBAR_WIDTH,
    listWidth: 1280 - WEB_SCROLLBAR_WIDTH,
  });
});

// There the page's window width is the room beside the sidebar: the sidebar
// went again as soon as it stood.
test("the sidebar goes by the whole window, not by what it leaves", async () => {
  jest.replaceProperty(Platform, "OS", "web" as never);
  at(700);
  const { result } = await renderHook(() => useSidebarPane(), {
    wrapper: ({ children }) => (
      <PaneWindowContext value={{ paneWidth: 700, windowWidth: 964 }}>
        {children}
      </PaneWindowContext>
    ),
  });
  expect(result.current.hasSidebar).toBe(true);
});
