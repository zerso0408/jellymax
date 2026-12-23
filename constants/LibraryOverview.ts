/** Items one request of an overview row asks for; more load as it scrolls. */
export const LIBRARY_OVERVIEW_PAGE_SIZE = 12;

/**
 * How many items a row that cannot page (Not watched yet, Because you
 * watched) shows at most: a random pick has no stable second page, and the
 * recommendations come in one answer.
 */
export const LIBRARY_OVERVIEW_SINGLE_PAGE_LIMIT = 24;

/**
 * How many genres the Genres row shows at most. A library rarely has more;
 * the full list's genre filter lists every one.
 */
export const LIBRARY_OVERVIEW_GENRE_LIMIT = 50;

/** How many "Because you watched" rows a movie library shows. */
export const LIBRARY_OVERVIEW_RECOMMENDATION_ROWS = 2;

/**
 * How long the TV sidebar waits on a library before the preview beside it
 * loads that library. Walking down the list should not start every library's
 * requests on the way.
 */
export const TV_LIBRARY_PREVIEW_DELAY_MS = 300;

/**
 * How long the focus rests on a letter of the TV A–Z rail before the grid
 * jumps there: swiping down the rail crosses letters, and each jump is a new
 * request.
 */
export const TV_ALPHABET_RAIL_DELAY_MS = 350;

/**
 * How long the TV pane waits before it moves the focus onto the segments it
 * has just drawn anew: a view asked for focus as it mounts is not yet one
 * the focus engine can reach, and the focus falls back to the tab bar.
 */
export const TV_LIBRARY_SEGMENT_FOCUS_DELAY_MS = 150;

/**
 * The inset of the TV Libraries pane, beside the folded sidebar: the sidebar
 * already keeps the content off the screen's edge, so the pane needs less
 * than a full page's inset.
 */
export const TV_LIBRARY_PANE_PADDING = 32;

/**
 * The width each segment of a library's switch gets when it stands in the
 * header (beside the iPad's sidebar), where the control has no page width to
 * fill: enough for "Empfehlung" and "Sammlungen" at the default text size.
 */
export const LIBRARY_HEADER_SEGMENT_WIDTH = 130;
