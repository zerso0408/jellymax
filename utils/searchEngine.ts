import type { Settings } from "@/utils/atoms/settings";

/**
 * Whether Streamystats answers the person's searches. Read from the engine itself rather than from a Streamystats address being set:
 * an administrator can set Streamystats up for its other pages and keep Jellyfin search.
 */
export const streamystatsAnswersSearch = (
  settings: Pick<Settings, "searchEngine"> | null | undefined,
): boolean => settings?.searchEngine === "Streamystats";

/**
 * The engine the search asks. Anything but Streamystats is Jellyfin's own
 * search: a device or a server plugin can still hold "Marlin", whose client
 * side the app no longer has, and that search goes to Jellyfin, where a
 * Meilisearch plugin answers it if the server has one.
 */
export const activeSearchEngine = (
  settings: { searchEngine?: string } | null | undefined,
): Settings["searchEngine"] =>
  settings?.searchEngine === "Streamystats" ? "Streamystats" : "Jellyfin";
