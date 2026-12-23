import { useContext } from "react";
import { Platform, useWindowDimensions } from "react-native";
import { WEB_SCROLLBAR_WIDTH } from "@/constants/WebHeader";
import { useAppSidebar } from "@/hooks/useAppSidebar";
import { SidebarPaneWidthContext } from "@/utils/atoms/webSidebar";

/**
 * The width a page has to lay out in: beside the app's sidebar, or in a
 * sidebar frame, the pane; anywhere else the window's.
 */
export const usePaneWidth = () => {
  const { width: windowWidth } = useWindowDimensions();
  return useContext(SidebarPaneWidthContext) ?? windowWidth;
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
