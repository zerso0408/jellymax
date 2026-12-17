import type { SortOrder } from "@/components/search/searchSort";
import type { MovieDetails, TvDetails } from "@/utils/seerr/types";
import type { SeerrWatchlistEntry } from "@/utils/seerr/watchlist";

/** Which titles of the watchlist the page shows: all, or one kind. */
export type WatchlistKind = "all" | "movie" | "tv";

/** How a shelf of the watchlist is ordered. "added" is Seerr's own order. */
export type WatchlistSort = "added" | "name" | "year" | "rating";
export const WATCHLIST_SORTS: WatchlistSort[] = [
  "added",
  "name",
  "year",
  "rating",
];

interface Title {
  entry: SeerrWatchlistEntry;
  details?: MovieDetails | TvDetails;
}

/** The order a sort starts in: names from A, everything else newest or best first. */
export const naturalWatchlistOrder = (sort: WatchlistSort): SortOrder =>
  sort === "name" ? "asc" : "desc";

const nameOf = ({ entry, details }: Title): string =>
  (details && "title" in details ? details.title : undefined) ??
  (details && "name" in details ? details.name : undefined) ??
  entry.title ??
  "";

// The whole date, not the year alone: two titles of one year still come in
// the order they came out.
const releasedOf = ({ details }: Title): number | undefined => {
  const date =
    (details && "releaseDate" in details ? details.releaseDate : undefined) ??
    (details && "firstAirDate" in details ? details.firstAirDate : undefined);
  const time = date ? Date.parse(date) : Number.NaN;
  return Number.isFinite(time) ? time : undefined;
};

const ratingOf = ({ details }: Title): number | undefined =>
  details?.voteAverage ? details.voteAverage : undefined;

/** The kinds a watchlist holds, "all" first when it holds both. */
export const watchlistKinds = (titles: Title[]): WatchlistKind[] => {
  const movies = titles.some((t) => t.entry.mediaType === "movie");
  const series = titles.some((t) => t.entry.mediaType === "tv");
  return movies && series ? ["all", "movie", "tv"] : ["all"];
};

/**
 * One shelf as the page shows it: the kind picked, in the sort picked.
 * Seerr answers its list newest first, so "added" descending is its order.
 * A title with no year or rating yet (details still loading) goes last
 * either way, not to the top of an ascending sort. Spec:
 * utils/seerr/watchlistView.test.ts.
 */
export const arrangeWatchlist = <T extends Title>(
  titles: T[],
  kind: WatchlistKind,
  sort: WatchlistSort,
  order: SortOrder,
): T[] => {
  const shown =
    kind === "all" ? titles : titles.filter((t) => t.entry.mediaType === kind);
  const sign = order === "asc" ? 1 : -1;
  if (sort === "added") return order === "desc" ? shown : [...shown].reverse();
  if (sort === "name") {
    return [...shown].sort(
      (a, b) =>
        sign *
        nameOf(a).localeCompare(nameOf(b), undefined, { sensitivity: "base" }),
    );
  }
  const measure = sort === "year" ? releasedOf : ratingOf;
  return [...shown].sort((a, b) => {
    const x = measure(a);
    const y = measure(b);
    if (x === undefined || y === undefined) {
      return x === y ? 0 : x === undefined ? 1 : -1;
    }
    return sign * (x - y);
  });
};
