/**
 * The most pages of the Seerr watchlist read at once, 20 titles a page. The
 * list is read whole, so a page and a button can tell what is on it; the cap
 * only stops a server that keeps answering a next page.
 */
export const SEERR_WATCHLIST_MAX_PAGES = 25;

/**
 * How long the watchlist read is fresh. Short: it changes from Seerr's web
 * page and from other devices, and a stale one shows a wrong bookmark.
 */
export const SEERR_WATCHLIST_STALE_MS = 30 * 1000;

/**
 * An ETag no Seerr answer carries, sent as If-None-Match so React Native's
 * iOS networking skips its URL cache for the watchlist read.
 */
export const WATCHLIST_NO_CACHE_TAG = '"jellymax-watchlist-no-cache"';
