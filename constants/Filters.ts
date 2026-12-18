/**
 * The widths, in pixels, that tell one resolution from the next. 1200 is
 * where the server's own HD begins, and cropped or slightly narrow files of a
 * resolution still count as it.
 */
export const RESOLUTION_MIN_WIDTH = { hd720: 1200, hd1080: 1800, uhd: 3800 };

/** The lowest community ratings the rating filter offers, out of ten. */
export const MIN_RATING_STEPS = ["9", "8", "7", "6", "5"];

/** The decades the decade filter offers, by their first year, newest first. */
export const FILTER_DECADES = [
  2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950, 1940, 1930,
];

/** How many of a collection's titles are read for its genres, years and tags. */
export const FILTER_CHOICES_ITEM_LIMIT = 500;

/**
 * How many titles of a collection are named in one request. Each id takes
 * some 37 characters of the address, and a server refuses one over 8 KB.
 */
export const COLLECTION_IDS_PER_REQUEST = 100;

/**
 * The running times the runtime filter offers, in minutes. "under" leaves the
 * number itself in, "over" starts above it. An episode's time stands for its
 * series, so a list of series gets its own.
 */
export const RUNTIME_STEPS = {
  titles: ["under:90", "under:120", "over:120", "over:150"],
  series: ["under:30", "under:60", "over:60"],
};

/**
 * Titles per request, and requests at a time, while the HDR films are looked
 * up. The server only tells them by the streams of each file: 5,508 films took
 * 17 s one request after the other in pages of 1000, and 8 to 10 s this way
 * (Jellyfin 12.0, 2026-12-18).
 */
export const HDR_LOOKUP_PAGE_SIZE = 500;
export const HDR_LOOKUP_PARALLEL = 4;

/** How old the list of HDR films gets before it is looked up again. */
export const HDR_LOOKUP_STALE_MS = 6 * 60 * 60 * 1000;

/** How many random titles one request for suggestions brings. */
export const SUGGESTION_BATCH_SIZE = 12;

/** The suggestion sheet's width on a tablet, where a sheet spans the screen. */
export const SUGGESTION_SHEET_MAX_WIDTH = 560;

/** How many picks a saved filter's suggested name lists. */
export const SAVED_FILTER_NAME_PARTS = 3;

/** Votes a title needs on Seerr before its rating counts for a filter. */
export const DISCOVER_MIN_VOTES = 50;

/**
 * TMDB's ids of the services most people have, which the Discover filter lists
 * first. TMDB's own order puts Sun Nxt and GuideDoc ahead of Amazon (Germany,
 * 2026-12-18). Amazon has two ids, one for some countries and one for others.
 */
export const DISCOVER_MAIN_PROVIDERS = [
  8, // Netflix
  9, // Amazon Prime Video
  119, // Amazon Prime Video
  337, // Disney Plus
  350, // Apple TV
  1899, // HBO Max
  531, // Paramount Plus
  30, // WOW
  298, // RTL+
  304, // Joyn
  283, // Crunchyroll
];

/** How many streaming services the Discover filter offers. */
export const DISCOVER_PROVIDER_LIMIT = 40;
