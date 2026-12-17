import type { ComicReadingDirection } from "@/utils/atoms/settings";

/**
 * Which way a tap or a swipe turns a page. Read left to right, the right
 * side goes on; read right to left (manga), the left side does, and a
 * swipe follows the page as a hand turns it.
 */

/** The share of the page on each side that turns it; the middle toggles the bars. */
export const PAGE_TURN_ZONE = 0.3;

/** +1 for the next page, -1 for the previous, 0 for the middle. */
export const pageTurnFor = (
  x: number,
  direction: ComicReadingDirection,
): -1 | 0 | 1 => {
  const forward = direction === "rtl" ? -1 : 1;
  if (x < PAGE_TURN_ZONE) return -forward as -1 | 1;
  if (x > 1 - PAGE_TURN_ZONE) return forward as -1 | 1;
  return 0;
};

/** A finger moving left pulls in the page on the right. */
export const swipeTurnFor = (
  swipe: "left" | "right",
  direction: ComicReadingDirection,
): -1 | 1 => {
  const towardRight = swipe === "left" ? 1 : -1;
  return (direction === "rtl" ? -towardRight : towardRight) as -1 | 1;
};
