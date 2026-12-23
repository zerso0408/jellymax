/**
 * The menu a pointer opens on web and desktop (components/common/PopoverMenu):
 * where the phones show a sheet from the bottom, a mouse gets a menu at the
 * click.
 */

/** The menu's width, and the most it may grow to for a long label. */
export const POPOVER_MENU_MIN_WIDTH = 220;
export const POPOVER_MENU_MAX_WIDTH = 320;

/** Kept between the menu and the window's edges. */
export const POPOVER_MENU_EDGE_MARGIN = 8;

/** Between the menu and what it opened from. */
export const POPOVER_MENU_ANCHOR_GAP = 6;

/**
 * Behind the row under the mouse: a soft gray, as the app sidebar's picked
 * row. The accent is white, and the rows' white labels vanished on it.
 */
export const POPOVER_MENU_HIGHLIGHT = "rgba(255,255,255,0.14)";
