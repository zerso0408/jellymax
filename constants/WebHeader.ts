/**
 * The bar at the top of the web build and the desktop app: a page's header with
 * the tabs over its middle (utils/webHeader.ts, utils/webStyles.ts).
 */

/** The header's height; the router's own is 64. */
export const WEB_HEADER_HEIGHT = 52;

/** The tab pill's height, centred in the header. */
export const WEB_TAB_BAR_HEIGHT = 36;

/** In a window narrower than this the tabs move together. */
export const WEB_TAB_BAR_TIGHT_BELOW = 1100;

/** What a tab keeps on each side of its name there; the router's is 20. */
export const WEB_TAB_TIGHT_PADDING = 12;

/** Half of the six tabs then, the back button before a title, and some air. */
export const WEB_TITLE_CLEARANCE = 330;

/** Kept between the header's buttons and the window's edges, as the rows below. */
export const WEB_HEADER_INSET = 16;

/**
 * The buttons that lie over the headers' start beside the app's sidebar: the
 * menu button while it is put away, and the search. Their size, and what the
 * header leaves for each.
 */
export const WEB_OVERLAY_BUTTON_SIZE = 36;
export const WEB_OVERLAY_BUTTON_ROOM = 40;

/**
 * What the thin scroll bar (utils/webStyles.ts) takes of a list in Chromium on
 * Windows, measured. A grid sized by the window leaves it this much.
 */
export const WEB_SCROLLBAR_WIDTH = 10;

/**
 * The shade over the top of a picture under the web's header, which is solid
 * black: the picture comes out of it with no edge. And its height on a page's
 * backdrop.
 */
export const WEB_TOP_SHADE_COLORS = [
  "#000000",
  "rgba(0,0,0,0.5)",
  "transparent",
] as const;
export const WEB_BACKDROP_SHADE_HEIGHT = 140;

/** The dot on a header icon that is on or has news, its dark edge included. */
export const HEADER_DOT_SIZE = 12;
export const HEADER_DOT_EDGE = 2;
