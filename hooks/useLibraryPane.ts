import { useAtomValue } from "jotai";
import { Platform, useWindowDimensions } from "react-native";
import {
  WEB_LIBRARY_SIDEBAR_COLLAPSED_WIDTH,
  WEB_LIBRARY_SIDEBAR_MIN_WINDOW,
  WEB_LIBRARY_SIDEBAR_WIDTH,
} from "@/constants/LibraryOverview";
import { WEB_SCROLLBAR_WIDTH } from "@/constants/WebHeader";
import { librarySidebarCollapsedAtom } from "@/utils/atoms/librarySidebar";

/**
 * The room a page of the Libraries tab has for its list. A browser or desktop
 * window puts the library sidebar beside it (LibrarySidebarFrame) and the
 * list's scroll bar inside it; anywhere else it is the whole window.
 */
export const useLibraryPane = () => {
  const { width: windowWidth } = useWindowDimensions();
  const collapsed = useAtomValue(librarySidebarCollapsedAtom);

  const isWeb = Platform.OS === "web";
  const hasSidebar = isWeb && windowWidth >= WEB_LIBRARY_SIDEBAR_MIN_WINDOW;
  const sidebarWidth = !hasSidebar
    ? 0
    : collapsed
      ? WEB_LIBRARY_SIDEBAR_COLLAPSED_WIDTH
      : WEB_LIBRARY_SIDEBAR_WIDTH;
  const scrollbarWidth = isWeb ? WEB_SCROLLBAR_WIDTH : 0;

  return {
    hasSidebar,
    sidebarWidth,
    scrollbarWidth,
    listWidth: windowWidth - sidebarWidth - scrollbarWidth,
  };
};
