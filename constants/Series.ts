/**
 * Where the series pages keep the season each series was last left on, so a
 * series opens there again after the app restarts.
 */
export const SEASON_MEMORY_STORAGE_KEY = "seriesSeasonMemory";

/**
 * The season number offline pages give the episodes the server files under
 * "Season Unknown", which carry none. The pages select and fetch a downloaded
 * season by its number, so without one these episodes could not be opened
 * (upstream #2704). The largest number sorts the season last, as Jellyfin does.
 */
export const UNKNOWN_SEASON_NUMBER = Number.MAX_SAFE_INTEGER;
