import { useNavigation } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { LibraryList } from "@/components/library/LibraryList";
import { LibrarySidebarHome } from "@/components/library/LibrarySidebarHome";
import { TVLibraryBrowser } from "@/components/library/TVLibraryBrowser";
import { useSidebarPane } from "@/hooks/useSidebarPane";

export default function LibrariesPage() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { hasSidebar } = useSidebarPane();
  // A browser window narrowed past the sidebar: the header still held the
  // library that stood beside it.
  useEffect(() => {
    if (Platform.OS === "web" && !hasSidebar)
      navigation.setOptions({ headerTitle: t("tabs.library") });
  }, [hasSidebar, navigation, t]);

  if (Platform.isTV) {
    return <TVLibraryBrowser />;
  }

  // A wide iPad or a desktop window lists the libraries in the sidebar, the
  // one picked beside it; a phone lists them on a page of their own.
  return hasSidebar ? <LibrarySidebarHome /> : <LibraryList />;
}
