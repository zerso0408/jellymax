import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useNavigation } from "expo-router";
import { useSetAtom } from "jotai";
import { type ReactNode, useLayoutEffect } from "react";
import { Platform } from "react-native";
import { itemRouter } from "@/components/common/TouchableItemRouter";
import {
  WebSidebarFrame,
  WebSidebarItem,
} from "@/components/common/WebSidebar";
import { useSidebarToggleSpot } from "@/components/navigation/SidebarToggle";
import useRouter from "@/hooks/useAppRouter";
import { useSidebarPane } from "@/hooks/useSidebarPane";
import { useUserLibraries } from "@/hooks/useUserLibraries";
import { selectedLibraryIdAtom } from "@/utils/atoms/librarySidebar";
import { libraryIcon } from "@/utils/library/libraryIcon";
import { opensInLibraryTab } from "@/utils/library/opensInLibraryTab";

/**
 * Puts the libraries down the left of a page of the Libraries tab in a browser
 * or desktop window, and on a wide iPad. Everywhere else it is the page alone.
 */
export const LibrarySidebarFrame: React.FC<{
  selectedId?: string;
  /** The tab's own page picks in place; without it the page is left. */
  onPick?: (library: BaseItemDto) => void;
  children: ReactNode;
}> = (props) => {
  const { hasSidebar, appSidebar } = useSidebarPane();
  if (!hasSidebar) return props.children;
  // On a wide iPad the app's sidebar lists the libraries: the page stands
  // alone, with the header it has beside a sidebar.
  if (appSidebar) return <SidebarHeader>{props.children}</SidebarHeader>;
  return <WithSidebar {...props} />;
};

const SidebarHeader: React.FC<{ children: ReactNode }> = ({ children }) => {
  useSidebarHeader();
  return children;
};

const WithSidebar: React.FC<
  React.ComponentProps<typeof LibrarySidebarFrame>
> = ({ selectedId, onPick, children }) => {
  const router = useRouter();
  const { libraries } = useUserLibraries();
  const setSelectedLibraryId = useSetAtom(selectedLibraryIdAtom);
  useSidebarHeader();

  // The libraries are peers: going from one to the next takes the page's
  // place, so Back does not walk through every library looked at.
  const leaveFor = (library: BaseItemDto) => {
    if (opensInLibraryTab(library)) {
      setSelectedLibraryId(library.Id);
      router.dismissTo("/(auth)/(tabs)/(libraries)");
    } else if (library.Id !== selectedId) {
      router.replace(itemRouter(library, "(libraries)") as never);
    }
  };

  return (
    <WebSidebarFrame
      id='library'
      collapsible
      sidebar={libraries.map((library) => (
        <WebSidebarItem
          key={library.Id}
          label={library.Name ?? ""}
          icon={libraryIcon(library)}
          selected={library.Id === selectedId}
          onPress={() => (onPick ?? leaveFor)(library)}
        />
      ))}
    >
      {children}
    </WebSidebarFrame>
  );
};

type HeaderNavigation = {
  setOptions: (options: {
    headerTitle?: string;
    headerBackVisible?: boolean;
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
      ...(hidesBack && { headerBackVisible: false }),
      ...(hidesTitle && { headerTitle: "" }),
    });
    return () =>
      navigation.setOptions({
        ...(hidesBack && { headerBackVisible: true }),
        ...(hidesTitle && { headerTitle: undefined }),
      });
  }, [navigation, hidesBack]);
};
