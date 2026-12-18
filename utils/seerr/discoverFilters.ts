import {
  DISCOVER_MAIN_PROVIDERS,
  DISCOVER_MIN_VOTES,
  DISCOVER_PROVIDER_LIMIT,
} from "@/constants/Filters";
import { SortByOption, SortOrderOption } from "@/utils/atoms/filters";
import { isPlainObject } from "@/utils/errors";

/*
 * The filters of Seerr's genre, studio and network lists. Seerr hands them to
 * TMDB, which only its two general lists take: /discover/movies and
 * /discover/tv.
 */

export type DiscoverFilterKey =
  | "genres"
  | "providers"
  | "decades"
  | "minRating"
  | "runtime";

export type DiscoverPicks = Partial<Record<DiscoverFilterKey, string[]>>;

export interface WatchProvider {
  id: number;
  name: string;
}

const mainRank = (id: number): number => {
  const index = DISCOVER_MAIN_PROVIDERS.indexOf(id);
  return index < 0 ? DISCOVER_MAIN_PROVIDERS.length : index;
};

/** The streaming services in an answer, those most people have first. */
export const watchProvidersOf = (body: unknown): WatchProvider[] =>
  Array.isArray(body)
    ? body
        .filter(
          (
            item,
          ): item is { id: number; name: string; displayPriority?: number } =>
            isPlainObject(item) &&
            typeof item.id === "number" &&
            typeof item.name === "string",
        )
        .sort(
          (a, b) =>
            mainRank(a.id) - mainRank(b.id) ||
            (a.displayPriority ?? 999) - (b.displayPriority ?? 999),
        )
        .slice(0, DISCOVER_PROVIDER_LIMIT)
        .map(({ id, name }) => ({ id, name }))
    : [];

/** The sorts offered, as TMDB names them for films and for series. */
const SORT_KEYS: Partial<Record<SortByOption, { movie: string; tv: string }>> =
  {
    [SortByOption.Default]: { movie: "popularity", tv: "popularity" },
    [SortByOption.CommunityRating]: {
      movie: "vote_average",
      tv: "vote_average",
    },
    [SortByOption.PremiereDate]: {
      movie: "primary_release_date",
      tv: "first_air_date",
    },
  };

/** The query of a Discover list under these picks, in this order. */
export const discoverFilterParams = ({
  isMovie,
  picks,
  sortBy,
  sortOrder,
  region,
}: {
  isMovie: boolean;
  picks: DiscoverPicks;
  sortBy: SortByOption;
  sortOrder: SortOrderOption;
  region: string;
}): Record<string, string | number> => {
  const decade = picks.decades?.[0];
  const [from, to] = isMovie
    ? ["primaryReleaseDateGte", "primaryReleaseDateLte"]
    : ["firstAirDateGte", "firstAirDateLte"];
  const [bound, minutes] = picks.runtime?.[0]?.split(":") ?? [];
  const sort = SORT_KEYS[sortBy]?.[isMovie ? "movie" : "tv"];
  const direction = sortOrder === SortOrderOption.Ascending ? "asc" : "desc";

  return {
    ...(sort ? { sortBy: `${sort}.${direction}` } : {}),
    // A title with one vote of ten would lead every list of the best.
    ...(picks.minRating?.length || sortBy === SortByOption.CommunityRating
      ? { voteCountGte: DISCOVER_MIN_VOTES }
      : {}),
    ...(picks.minRating?.length
      ? { voteAverageGte: Number(picks.minRating[0]) }
      : {}),
    ...(decade
      ? { [from]: `${decade}-01-01`, [to]: `${Number(decade) + 9}-12-31` }
      : {}),
    ...(bound === "over" ? { withRuntimeGte: Number(minutes) + 1 } : {}),
    // TMDB has many titles whose running time it does not know, at 0.
    ...(bound === "under"
      ? { withRuntimeGte: 1, withRuntimeLte: Number(minutes) }
      : {}),
    // "|" is TMDB's or: any of them, as everywhere else in the app.
    ...(picks.genres?.length ? { genre: picks.genres.join("|") } : {}),
    ...(picks.providers?.length
      ? { watchProviders: picks.providers.join("|"), watchRegion: region }
      : {}),
  };
};
