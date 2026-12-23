import { useAtomValue } from "jotai";
import { Platform, useWindowDimensions } from "react-native";
import { WEB_SCROLLBAR_WIDTH } from "@/constants/WebHeader";
import {
  WEB_SIDEBAR_COLLAPSED_WIDTH,
  WEB_SIDEBAR_MIN_WINDOW,
  WEB_SIDEBAR_WIDTH,
} from "@/constants/WebSidebar";
import { webSidebarCollapsedAtom } from "@/utils/atoms/webSidebar";

/**
 * The room a page of the Libraries or the More tab has for its list. A browser
 * or desktop window puts a sidebar beside it (WebSidebarFrame) and the list's
 * scroll bar inside it; anywhere else it is the whole window.
 */
export const useSidebarPane = () => {
  const { width: windowWidth } = useWindowDimensions();
  const collapsed = useAtomValue(webSidebarCollapsedAtom);

  const isWeb = Platform.OS === "web";
  const hasSidebar = isWeb && windowWidth >= WEB_SIDEBAR_MIN_WINDOW;
  const sidebarWidth = !hasSidebar
    ? 0
    : collapsed
      ? WEB_SIDEBAR_COLLAPSED_WIDTH
      : WEB_SIDEBAR_WIDTH;
  const scrollbarWidth = isWeb ? WEB_SCROLLBAR_WIDTH : 0;

  return {
    hasSidebar,
    sidebarWidth,
    scrollbarWidth,
    listWidth: windowWidth - sidebarWidth - scrollbarWidth,
  };
};
