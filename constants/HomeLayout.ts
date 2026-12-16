/**
 * The space above each row of the phone home. Each row carries its own, so a
 * row hidden because it is empty (a seasonal row out of its season) takes its
 * space with it: spacing between wrappers left one gap per hidden row.
 */
export const HOME_ROW_SPACING = 16;

// The plugin's first rows that load before the rest of the phone home asks
// for its own; seasonal rows do not count (see customSectionPriorities).
export const HIGH_PRIORITY_CUSTOM_SECTIONS = 2;

/**
 * Shortest window side from which the app lays itself out for a large window
 * (an iPad, a Mac window, an unfolded foldable): the TV-like hero and the
 * larger cards. The shortest side, not the width: an iPhone turned to
 * landscape is wider than an iPad mini is tall, and stays a phone.
 */
export const LARGE_WINDOW_MIN_SIDE = 600;

/**
 * How much the cards grow in a large window: by the shortest side over this
 * many points, up to {@link LARGE_WINDOW_CARD_SCALE_MAX}. An 11 inch iPad
 * comes to about 1.08 (six posters across in portrait), a 13 inch one to the
 * cap (about seven); more and the rows showed five large posters.
 */
export const LARGE_WINDOW_CARD_SCALE_BASE = 760;
export const LARGE_WINDOW_CARD_SCALE_MAX = 1.2;

/**
 * A large window's item and series pages: Play keeps this width and the
 * item's actions (watchlist, favorite, watched, download) sit beside it, up
 * to the second width, instead of a phone's full-width button and a row
 * under it.
 */
export const LARGE_WINDOW_PLAY_WIDTH = 420;
export const LARGE_WINDOW_ACTION_ROW_MAX_WIDTH = 480;
export const LARGE_WINDOW_PLAY_ROW_GAP = 24;
