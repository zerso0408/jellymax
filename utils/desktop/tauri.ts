import { Platform } from "react-native";

/**
 * Whether the web build runs inside the desktop app (Tauri, `tauri/`) rather
 * than a browser tab. The desktop app plays video through libmpv under its
 * window and reaches the window itself; a browser has its own video element.
 * Tauri puts its bridge on the window before the page's first script runs.
 */
export const isTauri = (): boolean =>
  Platform.OS === "web" &&
  typeof window !== "undefined" &&
  "__TAURI_INTERNALS__" in window;
