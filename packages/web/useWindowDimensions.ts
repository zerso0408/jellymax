import { useCallback, useContext, useSyncExternalStore } from "react";
import { Dimensions } from "react-native";
import {
  currentWindow,
  heldWindow,
  PageBehindPlayerContext,
  subscribeHeldWindow,
} from "@/utils/desktop/heldWindow";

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
 * the size they had, see `utils/desktop/heldWindow.ts`.
 */
export default function useWindowDimensions() {
  const behind = useContext(PageBehindPlayerContext);
  const size = useCallback(
    () => (behind && heldWindow()) || currentWindow(),
    [behind],
  );
  return useSyncExternalStore(subscribe, size, size);
}
