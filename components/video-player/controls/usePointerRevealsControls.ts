import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { CONTROLS_CONSTANTS } from "./constants";

/**
 * The controls under a mouse, as desktop players do it: a move brings them
 * up, and a mouse left still while the film plays takes them and the pointer
 * away again. Not while a menu or dialog is open over the player, or the
 * pointer rests on the controls themselves. A tap still toggles them.
 */
export const usePointerRevealsControls = ({
  showControls,
  setShowControls,
  isPlaying,
  hideControls,
}: {
  showControls: boolean;
  setShowControls: (shown: boolean) => void;
  isPlaying: boolean;
  hideControls: () => void;
}) => {
  const state = useRef({ showControls, isPlaying });
  state.current = { showControls, isPlaying };
  const actions = useRef({ setShowControls, hideControls });
  actions.current = { setShowControls, hideControls };

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    let idle: ReturnType<typeof setTimeout> | null = null;
    let overControls = false;

    const hideLater = () => {
      if (idle) clearTimeout(idle);
      idle = setTimeout(() => {
        const overlayOpen =
          document.querySelector('[aria-modal="true"]') != null;
        if (!state.current.isPlaying || overlayOpen || overControls) return;
        actions.current.hideControls();
        document.body.style.cursor = "none";
      }, CONTROLS_CONSTANTS.POINTER_IDLE_HIDE_MS);
    };

    const onMove = (event: MouseEvent) => {
      document.body.style.cursor = "";
      const target = event.target as HTMLElement | null;
      overControls =
        target?.closest('button,[role="button"],[role="slider"]') != null;
      if (!state.current.showControls) actions.current.setShowControls(true);
      hideLater();
    };

    document.addEventListener("mousemove", onMove);
    return () => {
      document.removeEventListener("mousemove", onMove);
      if (idle) clearTimeout(idle);
      document.body.style.cursor = "";
    };
  }, []);
};
