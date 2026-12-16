import { Platform } from "react-native";
import { Libraries } from "@/components/library/Libraries";
import { TVLibraryBrowser } from "@/components/library/TVLibraryBrowser";

export default function LibrariesPage() {
  if (Platform.isTV) {
    return <TVLibraryBrowser />;
  }

  return <Libraries />;
}
