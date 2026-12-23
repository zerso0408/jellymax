import { useEffect, useRef } from "react";
import { useSettings } from "@/utils/atoms/settings";
import { toggleWebPlayerMute } from "@/utils/atoms/webPlayerVolume";
import { setFullscreen, toggleFullscreen } from "@/utils/desktop/fullscreen";
import type { WebPlayerEngine } from "./engine";
import { playerKeyAction } from "./playerKeys";

const isTextField = (target: EventTarget | null) => {
  const element = target as HTMLElement | null;
  return (
    element?.tagName === "INPUT" ||
    element?.tagName === "TEXTAREA" ||
    element?.isContentEditable === true
  );
};

/**
 * The player's keys and a double click to fill the screen, while the player
 * is open. Leaving the player leaves full screen too: the rest of the app has
 * no way out of it but Esc.
 */
export const usePlayerKeys = (engine: WebPlayerEngine | null) => {
  const { settings } = useSettings();
  const skip = useRef({ forward: 30, rewind: 10 });
  skip.current = {
    forward: settings.forwardSkipTime ?? 30,
    rewind: settings.rewindSkipTime ?? 10,
  };

  useEffect(() => {
    if (!engine || typeof document === "undefined") return;
    const onKey = (event: KeyboardEvent) => {
      const action = playerKeyAction(
        {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          inTextField: isTextField(event.target),
          overlayOpen: document.querySelector('[aria-modal="true"]') != null,
        },
        skip.current,
      );
      if (!action) return;
      // Space would also press the focused button.
      event.preventDefault();
      switch (action.kind) {
        case "togglePlay":
          void engine
            .isPaused()
            .then((paused) => (paused ? engine.play() : engine.pause()));
          return;
        case "seek":
          void engine.seekBy(action.seconds);
          return;
        case "fullscreen":
          void toggleFullscreen();
          return;
        case "mute":
          toggleWebPlayerMute();
          return;
      }
    };
    const onDoubleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('button,[role="button"],[role="slider"]')) return;
      void toggleFullscreen();
    };
    // A clicked button would keep the focus, and the next Space press it again
    // instead of pausing. One reached with Tab still answers Space itself.
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('button,[role="button"]')) event.preventDefault();
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKey);
    document.addEventListener("dblclick", onDoubleClick);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("dblclick", onDoubleClick);
      void setFullscreen(false);
    };
  }, [engine]);
};
