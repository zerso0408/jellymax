import { createContext } from "react";
import { Dimensions, type ScaledSize } from "react-native";

/**
 * The window size the pages under the web player go by while it is open. They
 * stay mounted there, and a window going full screen had every one of them
 * render again, twice, before the player itself got its new size.
 */

/** True for the pages the player covers, set around the tabs. */
export const PageBehindPlayerContext = createContext(false);

let last: ScaledSize | null = null;

/**
 * The window's size, as the same object while the numbers are the same: every
 * resize event makes a new one, and a window back at its old size would have
 * the held pages render again for nothing.
 */
export const currentWindow = (): ScaledSize => {
  const now = Dimensions.get("window");
  if (
    last?.width !== now.width ||
    last.height !== now.height ||
    last.scale !== now.scale ||
    last.fontScale !== now.fontScale
  ) {
    last = now;
  }
  return last;
};

let held: ScaledSize | null = null;
const listeners = new Set<() => void>();

export const heldWindow = () => held;

export const subscribeHeldWindow = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Keeps today's size for them. Gives back what lets them follow again. */
export const holdWindow = (): (() => void) => {
  const mine = currentWindow();
  held = mine;
  return () => {
    // The next episode's player may have taken over before this one let go.
    if (held !== mine) return;
    held = null;
    for (const listener of listeners) listener();
  };
};
