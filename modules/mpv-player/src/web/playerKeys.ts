/** What a key does in the player on a desktop. */
export type PlayerKeyAction =
  | { kind: "togglePlay" }
  | { kind: "seek"; seconds: number }
  | { kind: "fullscreen" }
  | { kind: "mute" };

type PlayerKey = {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  /** Focus is in a text field: its keys are its own. */
  inTextField: boolean;
  /** A menu or a dialog is open over the player. */
  overlayOpen: boolean;
};

/**
 * The player's keys, as in most desktop players: Space or K plays and
 * pauses, the arrows skip by the user's skip times, F fills the screen, M
 * mutes. Esc is the app's own (back), and the browser's in full screen.
 */
export const playerKeyAction = (
  event: PlayerKey,
  skip: { forward: number; rewind: number },
): PlayerKeyAction | null => {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.inTextField || event.overlayOpen) return null;
  switch (event.key) {
    case " ":
    case "k":
    case "K":
      return { kind: "togglePlay" };
    case "ArrowRight":
      return { kind: "seek", seconds: skip.forward };
    case "ArrowLeft":
      return { kind: "seek", seconds: -skip.rewind };
    case "f":
    case "F":
      return { kind: "fullscreen" };
    case "m":
    case "M":
      return { kind: "mute" };
    default:
      return null;
  }
};
