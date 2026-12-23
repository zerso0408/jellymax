import { Platform } from "react-native";
import { WEB_SIDEBAR_MIN_WINDOW } from "@/constants/WebSidebar";
import { useFullWindowWidth } from "@/utils/desktop/paneWindow";

/**
 * Whether the app's own sidebar (components/navigation/AppSidebar.tsx) takes
 * the tab bar's place: on an iPad wide enough, as in Apple's TV and Music
 * apps, and in a browser or desktop window as wide. Split View, Slide Over or
 * a small window go below it, and the bar comes back.
 */
export const useAppSidebar = () => {
  const width = useFullWindowWidth();
  return (
    (Platform.OS === "web" ||
      (Platform.OS === "ios" && Platform.isPad === true && !Platform.isTV)) &&
    width >= WEB_SIDEBAR_MIN_WINDOW
  );
};
