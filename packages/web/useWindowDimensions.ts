import { useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import { Dimensions } from "react-native";
import {
  currentWindow,
  heldWindow,
  PageBehindPlayerContext,
  subscribeHeldWindow,
} from "@/utils/desktop/heldWindow";
import { PaneWindowContext } from "@/utils/desktop/paneWindow";

const subscribe = (listener: () => void) => {
  const window = Dimensions.addEventListener("change", listener);
  const release = subscribeHeldWindow(listener);
  return () => {
    window.remove();
    release();
  };
};

/**
 * react-native-web's hook, but for the pages under the open player: those keep
 * the size they had, see `utils/desktop/heldWindow.ts`. Beside the app's
 * sidebar the width is the page's, see `utils/desktop/paneWindow.ts`.
 */
export default function useWindowDimensions() {
  const behind = useContext(PageBehindPlayerContext);
  const size = useCallback(
    () => (behind && heldWindow()) || currentWindow(),
    [behind],
  );
  const window = useSyncExternalStore(subscribe, size, size);
  const paneWidth = useContext(PaneWindowContext)?.paneWidth;
  return useMemo(
    () => (paneWidth === undefined ? window : { ...window, width: paneWidth }),
    [window, paneWidth],
  );
}
