import { useNavigation } from "expo-router";
import { type ReactNode, useLayoutEffect } from "react";
import { Platform } from "react-native";
import { useSidebarToggleSpot } from "@/components/navigation/SidebarToggle";
import { useSidebarPane } from "@/hooks/useSidebarPane";
import { hideBackOptions, showBackOptions } from "@/utils/webHeader";

/**
 * A page of the Libraries tab. Beside the app's sidebar, which lists the
 * libraries, its header drops what the sidebar does already.
 */
export const LibrarySidebarFrame: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const { hasSidebar } = useSidebarPane();
  return hasSidebar ? <SidebarHeader>{children}</SidebarHeader> : children;
};

const SidebarHeader: React.FC<{ children: ReactNode }> = ({ children }) => {
  useSidebarHeader();
  return children;
};

type HeaderNavigation = {
  setOptions: (options: {
    headerTitle?: string;
    headerBackVisible?: boolean;
    headerLeft?: () => null;
  }) => void;
  getState: () =>
    | { index?: number; routes: readonly { name: string }[] }
    | undefined;
};

/**
 * Beside the sidebar a page's header keeps neither its title nor, when it was
 * opened from the tab's own page, a back button. On an iPad the tab bar fills
 * the header's middle, so iOS gives a title a row of its own and the page and
 * the sidebar start under it; the sidebar names the library already. Back to
 * the tab's page is the sidebar's own work, its libraries being peers; a page
 * reached from elsewhere (Home's "See all") keeps its way back. Both return
 * when the window narrows past the sidebar.
 */
const useSidebarHeader = () => {
  const navigation = useNavigation() as unknown as HeaderNavigation;
  const state = navigation.getState();
  const below = state?.routes[(state.index ?? 0) - 1]?.name;
  const hidesBack = below === undefined || below === "index";
  // No back button: the corner is the iPad sidebar's menu button's.
  useSidebarToggleSpot(hidesBack);
  useLayoutEffect(() => {
    const hidesTitle = Platform.OS === "ios";
    if (!hidesBack && !hidesTitle) return;
    navigation.setOptions({
      ...(hidesBack && hideBackOptions),
      ...(hidesTitle && { headerTitle: "" }),
    });
    return () =>
      navigation.setOptions({
        ...(hidesBack && showBackOptions),
        ...(hidesTitle && { headerTitle: undefined }),
      });
  }, [navigation, hidesBack]);
};
