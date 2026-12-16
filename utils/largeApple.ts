import { Platform } from "react-native";

/**
 * An iPad, or a Mac running the iPad app: where the tab bar sits at the top,
 * in the navigation bar. Layout that only needs more room goes by the window
 * width instead (docs/conventions/window-dimensions.md); this is for the
 * native bars, which differ by device.
 */
export const isLargeApple =
  Platform.OS === "ios" && (Platform.isPad || Platform.isMacCatalyst === true);
