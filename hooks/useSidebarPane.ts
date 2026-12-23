import { useContext } from "react";
import { Platform, useWindowDimensions } from "react-native";
import { WEB_SCROLLBAR_WIDTH } from "@/constants/WebHeader";
import {
  WEB_SIDEBAR_COLLAPSED_WIDTH,
  WEB_SIDEBAR_MIN_WINDOW,
  WEB_SIDEBAR_WIDTH,
} from "@/constants/WebSidebar";
import {
  SidebarPaneWidthContext,
  useSidebarCollapsed,
} from "@/utils/atoms/webSidebar";

/**
 * The room a page of the Libraries or the More tab has for its list. A browser
 * or desktop window, and an iPad held wide enough, puts a sidebar beside it
 * (WebSidebarFrame); a browser also puts the list's scroll bar inside it.
 * Anywhere else it is the whole window.
 */
export const useSidebarPane = () => {
  const { width: windowWidth } = useWindowDimensions();
  const collapsed = useSidebarCollapsed();
  // Inside a frame, the page's measured width: it also leaves out the tabs'
  // own sidebar on an iPad, which no window size tells.
  const paneWidth = useContext(SidebarPaneWidthContext);

  const isWeb = Platform.OS === "web";
  const isPad = Platform.OS === "ios" && Platform.isPad && !Platform.isTV;
  // Split View and Slide Over narrow an iPad's window: below the threshold it
  // takes the phone's layout, as a narrow browser window does.
  const hasSidebar = (isWeb || isPad) && windowWidth >= WEB_SIDEBAR_MIN_WINDOW;
  const sidebarWidth = !hasSidebar
    ? 0
    : collapsed
      ? WEB_SIDEBAR_COLLAPSED_WIDTH
      : WEB_SIDEBAR_WIDTH;
  const scrollbarWidth = isWeb ? WEB_SCROLLBAR_WIDTH : 0;

  return {
    hasSidebar,
    /** The app's sidebar (useAppSidebar) holds the Libraries and More menus. */
    appSidebar: hasSidebar && isPad,
    sidebarWidth,
    scrollbarWidth,
    listWidth: (paneWidth ?? windowWidth - sidebarWidth) - scrollbarWidth,
  };
};

/**
 * The width a page has to lay out in: beside the iPad's app sidebar, or in a
 * sidebar frame, the measured pane; anywhere else the window's. For pages
 * outside the Libraries and More frames, Home among them.
 */
export const usePaneWidth = () => {
  const { width: windowWidth } = useWindowDimensions();
  return useContext(SidebarPaneWidthContext) ?? windowWidth;
};
