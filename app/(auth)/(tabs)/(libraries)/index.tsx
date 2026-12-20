import { Platform } from "react-native";
import { LibraryList } from "@/components/library/LibraryList";
import { TVLibraryBrowser } from "@/components/library/TVLibraryBrowser";

export default function LibrariesPage() {
  if (Platform.isTV) {
    return <TVLibraryBrowser />;
  }

  return <LibraryList />;
}
