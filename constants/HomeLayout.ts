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
/**
 * The width of one of those actions in the browser and the desktop app, where
 * they stand together next to Play: spread over the row, two of them ended up
 * far apart, a long way for the mouse.
 */
export const WEB_ACTION_CELL_WIDTH = 88;

/**
 * How long the phone and iPad home hero shows a slide before it moves on to
 * the next one; the current slide's dot fills over this time.
 */
export const HERO_AUTO_ADVANCE_MS = 8000;

/**
 * The most titles a home row's own page loads to search and sort in the app;
 * a Recently added row's page goes through the whole library, so it stops
 * here.
 */
export const HOME_SECTION_PAGE_MAX_ITEMS = 600;
/** A Recently added row's page loads its library this many titles at a time. */
export const HOME_SECTION_PAGE_SIZE = 100;

/**
 * A detail page's backdrop in a large window: its height against the width, as
 * on TV, but never more of the window's height than the share, in landscape.
 */
export const LARGE_WINDOW_BACKDROP_RATIO = 0.5;
export const LARGE_WINDOW_BACKDROP_SHARE = 0.6;
/**
 * An item page's poster in a large window, as Apple's TV app draws it: across
 * the page and most of its height, the logo, the genres and Play over its
 * lower part. Its height against the page's width, at most this share of the
 * window's height.
 */
export const LARGE_ITEM_HERO_RATIO = 0.8;
export const LARGE_ITEM_HERO_SHARE = 0.72;
/** The width of Play, the gear beside it included, under that poster. */
export const LARGE_ITEM_PLAY_WIDTH = 380;
/**
 * The least the item's actions (trailer, watchlist, favorite, watched,
 * download) take beside Play. A page with less room than Play, the gap and
 * this, beside the iPad's sidebar, puts them under it: side by side they
 * were pressed into one another.
 */
export const LARGE_WINDOW_ACTION_ROW_MIN_WIDTH = 320;
/** About four lines of the full-width overview before "Show more". */
export const LARGE_WINDOW_OVERVIEW_CHARACTER_LIMIT = 600;
