import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useSetAtom } from "jotai";
import type { ReactNode } from "react";
import { itemRouter } from "@/components/common/TouchableItemRouter";
import {
  WebSidebarFrame,
  WebSidebarItem,
} from "@/components/common/WebSidebar";
import useRouter from "@/hooks/useAppRouter";
import { useSidebarPane } from "@/hooks/useSidebarPane";
import { useUserLibraries } from "@/hooks/useUserLibraries";
import { selectedLibraryIdAtom } from "@/utils/atoms/librarySidebar";
import { libraryIcon } from "@/utils/library/libraryIcon";
import { opensInLibraryTab } from "@/utils/library/opensInLibraryTab";

/**
 * Puts the libraries down the left of a page of the Libraries tab in a browser
 * or desktop window. Everywhere else it is the page alone.
 */
export const LibrarySidebarFrame: React.FC<{
  selectedId?: string;
  /** The tab's own page picks in place; without it the page is left. */
  onPick?: (library: BaseItemDto) => void;
  children: ReactNode;
}> = (props) => {
  const { hasSidebar } = useSidebarPane();
  return hasSidebar ? <WithSidebar {...props} /> : props.children;
};

const WithSidebar: React.FC<
  React.ComponentProps<typeof LibrarySidebarFrame>
> = ({ selectedId, onPick, children }) => {
  const router = useRouter();
  const { libraries } = useUserLibraries();
  const setSelectedLibraryId = useSetAtom(selectedLibraryIdAtom);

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
