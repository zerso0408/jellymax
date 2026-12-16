import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import axios, { type AxiosInstance } from "axios";
import {
  SEERR_WATCHLIST_MAX_PAGES,
  WATCHLIST_NO_CACHE_TAG,
} from "@/constants/SeerrWatchlist";
import {
  MediaStatus,
  MediaType,
  type MovieDetails,
  type MovieResult,
  type TvDetails,
  type TvResult,
} from "@/utils/seerr/types";

/** A title on the user's Seerr watchlist, as Seerr keys it. */
export interface SeerrWatchlistEntry {
  tmdbId: number;
  mediaType: "movie" | "tv";
  title?: string;
}

/** What the watchlist calls need of a client: its transport, and whom it acts for. */
export interface SeerrWatchlistClient {
  axios: AxiosInstance;
  actAsUserId?: number;
}

/** One key for a title, the same for an entry, a Jellyfin item and Seerr's details. */
export const watchlistKey = (entry: {
  tmdbId: number;
  mediaType: string;
}): string => `${entry.mediaType}:${entry.tmdbId}`;

const mediaTypeOfEntry = (value: unknown): "movie" | "tv" | undefined => {
  if (value === "movie") return "movie";
  // Seerr's own list says "tv"; one read from Plex's watchlist says "show".
  if (value === "tv" || value === "show") return "tv";
  return undefined;
};

/**
 * The titles of one watchlist page, read defensively: Seerr's own list
 * (users without Plex) answers its stored rows with `mediaType`, the Plex
 * one answers `type`, and a proxy answering in Seerr's place answers neither.
 */
export const watchlistEntriesOf = (data: unknown): SeerrWatchlistEntry[] => {
  const results = (data as { results?: unknown })?.results;
  if (!Array.isArray(results)) return [];
  const entries: SeerrWatchlistEntry[] = [];
  for (const row of results) {
    if (!row || typeof row !== "object") continue;
    const { tmdbId, mediaType, type, title } = row as Record<string, unknown>;
    const id = Number(tmdbId);
    const kind = mediaTypeOfEntry(mediaType ?? type);
    if (!Number.isInteger(id) || id <= 0 || !kind) continue;
    entries.push({
      tmdbId: id,
      mediaType: kind,
      title: typeof title === "string" ? title : undefined,
    });
  }
  return entries;
};

/**
 * Who the call is for. An API-key client acts as the key's owner unless
 * Seerr's auth reads X-API-User; a cookie session ignores the header.
 */
const actingHeaders = (client: SeerrWatchlistClient) =>
  client.actAsUserId != null
    ? { "X-API-User": String(client.actAsUserId) }
    : undefined;

/**
 * The whole watchlist, every page of it, newest pages last. Seerr reads
 * `page` with Number(), so it is always sent: without it the server asks its
 * database for page NaN.
 */
export const fetchSeerrWatchlist = async (
  client: SeerrWatchlistClient,
): Promise<SeerrWatchlistEntry[]> => {
  const entries: SeerrWatchlistEntry[] = [];
  const seen = new Set<string>();
  for (let page = 1; page <= SEERR_WATCHLIST_MAX_PAGES; page++) {
    const { data } = await client.axios.get<unknown>(
      "/api/v1/discover/watchlist",
      {
        params: { page },
        // Seerr answers with an ETag and no cache rules, and iOS's URL cache
        // then served the list from before an add or a removal to the read
        // that followed it: the change showed only after a manual refresh.
        // React Native bypasses that cache only for a request carrying
        // If-None-Match (RCTNetworking.mm); a tag no answer has makes Seerr
        // send the list in full. Cache-Control alone is ignored there, and a
        // query parameter is refused by Seerr's OpenAPI check.
        headers: {
          ...actingHeaders(client),
          "Cache-Control": "no-cache",
          "If-None-Match": WATCHLIST_NO_CACHE_TAG,
        },
      },
    );
    for (const entry of watchlistEntriesOf(data)) {
      const key = watchlistKey(entry);
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push(entry);
    }
    const totalPages = Number((data as { totalPages?: unknown })?.totalPages);
    if (!Number.isFinite(totalPages) || page >= totalPages) break;
  }
  return entries;
};

/** Puts a title on the watchlist. One already there counts as added. */
export const addToSeerrWatchlist = async (
  client: SeerrWatchlistClient,
  entry: SeerrWatchlistEntry,
): Promise<void> => {
  try {
    await client.axios.post(
      "/api/v1/watchlist",
      {
        tmdbId: entry.tmdbId,
        mediaType: entry.mediaType,
        title: entry.title,
      },
      { headers: actingHeaders(client) },
    );
  } catch (e) {
    // Seerr's DuplicateWatchlistRequestError: another device was first.
    if (axios.isAxiosError(e) && e.response?.status === 409) return;
    throw e;
  }
};

/** Takes a title off the watchlist. One already gone counts as removed. */
export const removeFromSeerrWatchlist = async (
  client: SeerrWatchlistClient,
  entry: SeerrWatchlistEntry,
): Promise<void> => {
  try {
    await client.axios.delete(`/api/v1/watchlist/${entry.tmdbId}`, {
      params: { mediaType: entry.mediaType },
      headers: actingHeaders(client),
    });
  } catch (e) {
    if (axios.isAxiosError(e) && e.response?.status === 404) return;
    throw e;
  }
};

/**
 * The watchlist entry for a Jellyfin film or series, through its TMDB id.
 * Seasons and episodes have none of their own on the watchlist: Seerr keeps
 * whole series.
 */
export const watchlistEntryOfItem = (
  item: BaseItemDto | undefined,
): SeerrWatchlistEntry | undefined => {
  if (!item) return undefined;
  const mediaType =
    item.Type === "Movie" ? "movie" : item.Type === "Series" ? "tv" : undefined;
  if (!mediaType) return undefined;
  const raw = Object.entries(item.ProviderIds ?? {}).find(
    ([key]) => key.toLowerCase() === "tmdb",
  )?.[1];
  const tmdbId = Number(raw);
  if (!raw || !Number.isInteger(tmdbId) || tmdbId <= 0) return undefined;
  return { tmdbId, mediaType, title: item.Name ?? undefined };
};

/**
 * The watchlist entry for a Seerr page's title, from its route's id (a
 * string there) and its type; none for a person or a broken route.
 */
export const watchlistEntryOfTitle = (
  id: unknown,
  mediaType: unknown,
  title?: string,
): SeerrWatchlistEntry | undefined => {
  const tmdbId = Number(id);
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) return undefined;
  if (mediaType !== "movie" && mediaType !== "tv") return undefined;
  return { tmdbId, mediaType, title };
};

/** Where a title on the watchlist stands: to watch, asked for, or missing. */
export type WatchlistShelf = "available" | "requested" | "missing";

/** The watchlist page's sections, in the order it shows them. */
export const WATCHLIST_SHELVES: readonly WatchlistShelf[] = [
  "available",
  "requested",
  "missing",
];

/**
 * The shelf of a title by its Seerr media status: one at least partly in the
 * library can be played, one pending or on its way was asked for, anything
 * else (unknown, deleted, blocklisted, never asked for) is missing.
 */
export const watchlistShelfOf = (
  status: number | undefined,
): WatchlistShelf => {
  switch (status) {
    case MediaStatus.AVAILABLE:
    case MediaStatus.PARTIALLY_AVAILABLE:
      return "available";
    case MediaStatus.PENDING:
    case MediaStatus.PROCESSING:
      return "requested";
    default:
      return "missing";
  }
};

/**
 * A watchlist title as a search result, the shape Seerr's posters take. Slim
 * on purpose: a poster hands its result to the Seerr page as route params,
 * and the whole details (cast, crew, every video) would all go along.
 */
export const watchlistPosterResult = (
  entry: SeerrWatchlistEntry,
  details: (MovieDetails | TvDetails) | undefined,
): MovieResult | TvResult => {
  const common = {
    id: entry.tmdbId,
    posterPath: details?.posterPath,
    backdropPath: details?.backdropPath,
    overview: details?.overview ?? "",
    mediaInfo: details?.mediaInfo,
  };
  if (entry.mediaType === "movie") {
    const movie = details as MovieDetails | undefined;
    return {
      ...common,
      mediaType: MediaType.MOVIE,
      title: movie?.title ?? entry.title ?? "",
      releaseDate: movie?.releaseDate,
    } as unknown as MovieResult;
  }
  const tv = details as TvDetails | undefined;
  return {
    ...common,
    mediaType: MediaType.TV,
    name: tv?.name ?? entry.title ?? "",
    firstAirDate: tv?.firstAirDate,
  } as unknown as TvResult;
};

/**
 * The card the TV focus goes back to once the watchlist's menu closed: the
 * title the menu was for when it is still there, otherwise the next one
 * after it in the order the page showed before, then the one before it, then
 * the first card left. None when the list is empty.
 */
export const watchlistFocusAfterMenu = (
  before: readonly string[],
  now: readonly string[],
  key: string,
): string | undefined => {
  const left = new Set(now);
  if (left.has(key)) return key;
  const at = before.indexOf(key);
  if (at >= 0) {
    const next = before.slice(at + 1).find((k) => left.has(k));
    if (next) return next;
    const previous = before
      .slice(0, at)
      .reverse()
      .find((k) => left.has(k));
    if (previous) return previous;
  }
  return now[0];
};
