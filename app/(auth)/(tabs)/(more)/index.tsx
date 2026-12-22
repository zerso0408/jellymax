import FavoritesPage from "@/app/(auth)/(tabs)/(more)/favorites/index";
import { MoreMenu } from "@/components/more/MoreMenu";
import { useSidebarPane } from "@/hooks/useSidebarPane";

// A TV build has no More tab: its bar has room for every section
// (utils/tvTabs.ts). With the web's sidebar (components/more/MoreSidebar.tsx)
// the menu stands beside every page, and the tab opens on its first one.
export default function MoreScreen() {
  const { hasSidebar } = useSidebarPane();
  return hasSidebar ? <FavoritesPage /> : <MoreMenu />;
}
