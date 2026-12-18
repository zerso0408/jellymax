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
