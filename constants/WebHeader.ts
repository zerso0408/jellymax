/**
 * The bar at the top of the web build and the desktop app: a page's header with
 * the tabs over its middle (utils/webHeader.ts, utils/webStyles.ts).
 */

/** The header's height; the router's own is 64. */
export const WEB_HEADER_HEIGHT = 52;

/** The tab pill's height, centred in the header. */
export const WEB_TAB_BAR_HEIGHT = 36;

/** Kept between the header's buttons and the window's edges, as the rows below. */
export const WEB_HEADER_INSET = 16;

/**
 * What the thin scroll bar (utils/webStyles.ts) takes of a list in Chromium on
 * Windows, measured. A grid sized by the window leaves it this much.
 */
export const WEB_SCROLLBAR_WIDTH = 10;
