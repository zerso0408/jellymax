import { Platform } from "react-native";
import { LibraryList } from "@/components/library/LibraryList";
import { LibrarySidebarHome } from "@/components/library/LibrarySidebarHome";
import { TVLibraryBrowser } from "@/components/library/TVLibraryBrowser";
import { useSidebarPane } from "@/hooks/useSidebarPane";

export default function LibrariesPage() {
  const { hasSidebar } = useSidebarPane();

  if (Platform.isTV) {
    return <TVLibraryBrowser />;
  }

  // A wide iPad or a desktop window lists the libraries in the sidebar, the
  // one picked beside it; a phone lists them on a page of their own.
  return hasSidebar ? <LibrarySidebarHome /> : <LibraryList />;
}
