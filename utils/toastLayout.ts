import { TOAST_MAX_WIDTH, TOAST_SIDE_MARGIN } from "@/constants/Values";

/**
 * The side margin of a toast in a window this wide: the library's own on a
 * phone, and on a wide window as much as keeps the toast at its widest,
 * centered, clear of the header's buttons.
 */
export const toastSideMargin = (windowWidth: number): number =>
  Math.max(TOAST_SIDE_MARGIN, (windowWidth - TOAST_MAX_WIDTH) / 2);
