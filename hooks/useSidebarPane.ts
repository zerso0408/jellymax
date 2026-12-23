import { useAtomValue } from "jotai";
import { useContext } from "react";
import { Platform, useWindowDimensions } from "react-native";
import { WEB_SCROLLBAR_WIDTH } from "@/constants/WebHeader";
import { APP_SIDEBAR_WIDTH } from "@/constants/WebSidebar";
import { useAppSidebar } from "@/hooks/useAppSidebar";
import {
  appSidebarHiddenAtom,
  appSidebarOverlayAtom,
  SidebarPaneWidthContext,
} from "@/utils/atoms/webSidebar";
import { PaneWindowContext } from "@/utils/desktop/paneWindow";

/**
 * The width a page has to lay out in: beside the app's sidebar, or in a
 * sidebar frame, the pane; anywhere else the window's.
 */
export const usePaneWidth = () => {
  const { width: windowWidth } = useWindowDimensions();
  return useContext(SidebarPaneWidthContext) ?? windowWidth;
};

/**
 * The width the page beside the app's sidebar has once the sidebar's slide is
 * over. Coming in, the sidebar slides over a page still wide, narrowed only
 * at the end (AppSidebarFrame), so what stands at the page's right edge runs
 * off the window for the whole slide and comes back with a jump. A bar laid
 * out at this width slides in whole. Anywhere else, the pane's width.
 */
export const useSettledPaneWidth = () => {
  const paneWidth = usePaneWidth();
  const paneWindow = useContext(PaneWindowContext);
  const hidden = useAtomValue(appSidebarHiddenAtom);
  const overlay = useAtomValue(appSidebarOverlayAtom);
  if (!paneWindow) return paneWidth;
  // Over the page, the sidebar takes none of its width.
  return paneWindow.windowWidth - (hidden || overlay ? 0 : APP_SIDEBAR_WIDTH);
};

/**
 * The room a page of the Libraries or the More tab has for its list. A browser
 * or desktop window, and an iPad held wide enough, has the app's sidebar
 * beside it (`hasSidebar`), which holds the Libraries and More menus; a
 * browser also puts the list's scroll bar inside the page. Anywhere else it is
 * the whole window.
 */
export const useSidebarPane = () => {
  const paneWidth = usePaneWidth();
  const hasSidebar = useAppSidebar();
  const scrollbarWidth = Platform.OS === "web" ? WEB_SCROLLBAR_WIDTH : 0;

  return {
    hasSidebar,
    scrollbarWidth,
    listWidth: paneWidth - scrollbarWidth,
  };
};
