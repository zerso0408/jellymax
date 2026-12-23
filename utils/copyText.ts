import { requireOptionalNativeModule } from "expo-modules-core";
import { Platform } from "react-native";

/**
 * Puts a text on the clipboard; false when it did not get there, so the caller
 * only says "copied" when it is.
 */
export const copyText = async (text: string): Promise<boolean> => {
  // Builds that don't ship the expo-clipboard native module yet: the probe
  // answers null, where loading the wrapper would throw. A browser has no
  // native module to find, and a clipboard all the same.
  if (Platform.OS !== "web" && !requireOptionalNativeModule("ExpoClipboard"))
    return false;
  const Clipboard: typeof import("expo-clipboard") = require("expo-clipboard");
  return Clipboard.setStringAsync(text);
};
