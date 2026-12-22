/**
 * Which version of an item is preselected when the server has several, see
 * `utils/jellyfin/selectMediaSource.ts`.
 */

/**
 * The bitrate a version may have while Auto has not measured the connection
 * yet: enough for a good 1080p file, short of a 4K disc rip a slow line would
 * stall on.
 */
export const UNMEASURED_VERSION_BITRATE = 20_000_000;

/**
 * The share of the screen's height from which a version fills it: 1080p does
 * on a 1920x1200 laptop, where 4K would add nothing but bandwidth.
 */
export const SCREEN_COVERED_SHARE = 0.85;

/**
 * The same on a phone or a tablet, held in the hand: 1080p fills a phone with
 * 1440 lines to the eye, and 4K would cost its battery and data plan.
 */
export const HANDHELD_COVERED_SHARE = 0.7;

/**
 * What a converted stream is worth preparing for: the server scales and
 * encodes in real time, and a source larger than this mostly costs it work.
 */
export const TRANSCODE_SOURCE_HEIGHT = 1080;

/**
 * How far the running times of two versions may differ, in ticks (2 min), for
 * them to be the same film: a longer one is another cut, which is the user's
 * choice and not a matter of quality.
 */
export const SAME_CUT_TOLERANCE_TICKS = 2 * 60 * 10_000_000;

/** MMKV key of the version each item was last played in. */
export const PLAYED_VERSIONS_STORAGE_KEY = "playedVersions.v1";

/** How many items that remembers, the oldest dropped first. */
export const PLAYED_VERSIONS_MAX_ITEMS = 200;
