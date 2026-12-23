import { useEffect, useRef } from "react";
import { Platform } from "react-native";

export type AudiobookKey = "toggle" | "back" | "forward" | "mute";

/** What a key does in the audiobook player, as in the video player. */
export const audiobookKey = (
  event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey">,
): AudiobookKey | null => {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  switch (event.key) {
    case " ":
      return "toggle";
    case "ArrowLeft":
      return "back";
    case "ArrowRight":
      return "forward";
    case "m":
    case "M":
      return "mute";
    default:
      return null;
  }
};

/** The audiobook player's keys in a browser and the desktop app. */
export const useAudiobookKeys = (actions: Record<AudiobookKey, () => void>) => {
  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const onKey = (event: KeyboardEvent) => {
      const key = audiobookKey(event);
      if (!key) return;
      const target = event.target as HTMLElement | null;
      if (target?.matches?.("input, textarea, [contenteditable='true']"))
        return;
      // An open menu has the keys to itself.
      if (document.querySelector('[role="menu"]')) return;
      // Before the button clicked last, which still has the focus and would
      // take the space bar as a press of its own.
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat && (key === "toggle" || key === "mute")) return;
      actionsRef.current[key]();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, []);
};
