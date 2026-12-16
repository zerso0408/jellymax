import { Platform } from "react-native";
import { LibraryBrowser } from "@/components/library/LibraryBrowser";
import { TVLibraryBrowser } from "@/components/library/TVLibraryBrowser";

export default function LibrariesPage() {
  if (Platform.isTV) {
    return <TVLibraryBrowser />;
  }

  return <LibraryBrowser />;
}
