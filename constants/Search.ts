import type { PersonKind } from "@jellyfin/sdk/lib/generated-client/models";

/** How many results each section of the library search shows. */
export const SEARCH_RESULT_LIMIT = 10;

/**
 * How many people a search asks for before keeping the best matches. The
 * Persons API answers in name order at best, not by relevance, so the first
 * few of a short search are rarely the ones meant. Jellyfin Web asks for as
 * many.
 */
export const SEARCH_PEOPLE_FETCH_LIMIT = 100;

/**
 * How many people a search asks for once more when its first answer came back
 * full. A full answer was cut off somewhere along the alphabet, and the best
 * match can lie past the cut: on a large library "Tom Hanks" sorts after a
 * hundred names that merely contain "tom". Ten times the first ask covers
 * that without making every search carry it.
 */
export const SEARCH_PEOPLE_WIDE_FETCH_LIMIT = 1000;

/**
 * Person types the People section leaves out, as Jellyfin Web does. A music
 * library registers every artist as a person, so without this a search for an
 * actor lists musicians too; those already have the Artists section.
 */
export const SEARCH_EXCLUDED_PERSON_TYPES: PersonKind[] = [
  "Artist",
  "AlbumArtist",
];

/**
 * How many of a studio's titles one page asks for. The TV mounts every poster
 * of its grid at once and shows more of them per screen, so it asks for more.
 */
export const STUDIO_PAGE_SIZE = 18;
export const STUDIO_TV_PAGE_SIZE = 36;

/** How many of the user's own searches the empty search screen lists. */
export const RECENT_SEARCHES_LIMIT = 8;

/**
 * How long a search must stand, with results, before it is kept as a recent
 * one. Typing pauses shorter than this: "aven" on the way to "avengers" is
 * never kept.
 */
export const RECENT_SEARCH_SETTLE_MS = 1500;

/** Where the recent searches are kept, per Jellyfin user. */
export const RECENT_SEARCHES_STORAGE_PREFIX = "search.recent.";

/** How many titles the empty search screen suggests from the library. */
export const SEARCH_SUGGESTIONS_LIMIT = 12;

/**
 * The search bar the page draws itself on iPad and Mac, in points: its field's
 * height and widest width, the space around it, and from which window width
 * the Library and Discover buttons sit beside the field instead of under it.
 */
export const SEARCH_BAR_HEIGHT = 44;
export const SEARCH_BAR_MAX_WIDTH = 520;
export const SEARCH_BAR_GAP = 12;
export const SEARCH_BAR_ONE_ROW_MIN_WIDTH = 700;

/** How many genres the empty search screen offers. */
export const SEARCH_GENRES_LIMIT = 24;

/** How long the empty search screen's rows and genres stand. */
export const SEARCH_SHELF_STALE_MS = 5 * 60 * 1000;

/** The narrowest poster column of a studio's or a genre's grid in a large window. */
export const TITLE_GRID_MIN_COLUMN_WIDTH = 140;

/** The fade under the TV's search field over a scrolled page, in points at 1080p. */
export const SEARCH_TV_FADE_HEIGHT = 64;
