import { Platform, useWindowDimensions } from "react-native";
import { WEB_SIDEBAR_MIN_WINDOW } from "@/constants/WebSidebar";

/**
 * Whether the app's own sidebar (components/navigation/AppSidebar.tsx) takes
 * the tab bar's place: on an iPad wide enough, as in Apple's TV and Music
 * apps. Split View and Slide Over narrow the window below it, and the bar
 * comes back.
 */
export const useAppSidebar = () => {
  const { width } = useWindowDimensions();
  return (
    Platform.OS === "ios" &&
    Platform.isPad === true &&
    !Platform.isTV &&
    width >= WEB_SIDEBAR_MIN_WINDOW
  );
};
