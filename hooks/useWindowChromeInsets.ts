import { useSyncExternalStore } from "react";
import {
  subscribeWindowChrome,
  type WindowChromeInsets,
  windowChromeInsets,
} from "@/utils/desktop/windowChrome";

/**
 * What the desktop app's window buttons cover at the top right, for a screen
 * without a header that has controls of its own there. Zero everywhere else,
 * and in full screen.
 */
export const useWindowChromeInsets = (): WindowChromeInsets =>
  useSyncExternalStore(
    subscribeWindowChrome,
    windowChromeInsets,
    windowChromeInsets,
  );
