import type { LibraryApiGetItemsRequest } from "@jellyfin/sdk/lib/generated-client/api/library-api";
import type {
  BaseItemDto,
  BaseItemKind,
  SeriesStatus,
} from "@jellyfin/sdk/lib/generated-client/models";
import {
  FILTER_DECADES,
  MIN_RATING_STEPS,
  RESOLUTION_MIN_WIDTH,
  RUNTIME_STEPS,
} from "@/constants/Filters";
import { filtersFoldersByTheirFiles } from "@/utils/jellyfin/serverVersion";
import { getLibraryItemTypes } from "@/utils/library/libraryItemTypes";

/** The filters on what a title is like, beside its genre, year and tags. */
export type DetailFilterKey =
  | "resolution"
  | "dynamicRange"
  | "runtime"
  | "minRating"
  | "decades"
  | "seriesStatus"
  | "features"
  | "studios";

/** What each of them holds. A key without a pick is missing or empty. */
export type DetailFilters = Partial<Record<DetailFilterKey, string[]>>;

const SINGLE_FILTERS: ReadonlySet<DetailFilterKey> = new Set([
  "resolution",
  "dynamicRange",
  "runtime",
  "minRating",
]);

/** The ones that take a set of picks; the others take one. */
export const isMultiDetailFilter = (key: DetailFilterKey): boolean =>
  !SINGLE_FILTERS.has(key);

export const hasDetailFilters = (details: DetailFilters): boolean =>
  Object.values(details).some((values) => values.length > 0);

/** A selection as one string that is the same for the same picks. */
export const detailFiltersKey = (details: DetailFilters): string =>
  Object.entries(details)
    .filter(([, values]) => values.length > 0)
    .map(([key, values]) => `${key}=${[...values].sort().join(",")}`)
    .sort()
    .join("&");

const resolutionQuery = (
  resolution: string | undefined,
): Partial<LibraryApiGetItemsRequest> => {
  switch (resolution) {
    case "4k":
      return { is4K: true };
    case "1080p":
      return {
        minWidth: RESOLUTION_MIN_WIDTH.hd1080,
        maxWidth: RESOLUTION_MIN_WIDTH.uhd - 1,
      };
    case "720p":
      return {
        minWidth: RESOLUTION_MIN_WIDTH.hd720,
        maxWidth: RESOLUTION_MIN_WIDTH.hd1080 - 1,
      };
    case "hd":
      return { isHd: true };
    case "sd":
      return { isHd: false };
    default:
      return {};
  }
};

const yearsOfDecade = (decade: string): number[] => {
  const first = Number.parseInt(decade, 10);
  return Array.from({ length: 10 }, (_, index) => first + index);
};

/**
 * The part of an items request the picks stand for. `years` are the ones
 * picked one by one: the server knows no decade, so both go out as one list.
 */
export const detailFilterQuery = (
  details: DetailFilters,
  years: string[],
): Partial<LibraryApiGetItemsRequest> => {
  const features = details.features ?? [];
  return {
    ...resolutionQuery(details.resolution?.[0]),
    ...(details.minRating?.[0]
      ? { minCommunityRating: Number(details.minRating[0]) }
      : {}),
    ...(details.seriesStatus?.length
      ? { seriesStatus: details.seriesStatus as SeriesStatus[] }
      : {}),
    ...(details.studios?.length ? { studios: details.studios } : {}),
    ...(features.includes("subtitles") ? { hasSubtitles: true } : {}),
    ...(features.includes("trailer") ? { hasTrailer: true } : {}),
    ...(features.includes("extras") ? { hasSpecialFeature: true } : {}),
    ...(features.includes("3d") ? { is3D: true } : {}),
    years: [
      ...new Set([
        ...years.map((year) => Number.parseInt(year, 10)),
        ...(details.decades ?? []).flatMap(yearsOfDecade),
      ]),
    ],
  };
};

/**
 * The kinds of title a library lists, as far as these filters care. A mixed
 * library names none of its own. A playlist gets none of them: the server goes
 * through its entries by hand and passes over these filters.
 */
export const detailFilterKinds = (
  library: Pick<BaseItemDto, "Type" | "CollectionType"> | null | undefined,
): BaseItemKind[] => {
  if (!library) return [];
  const kinds = getLibraryItemTypes(library.CollectionType);
  if (kinds) return kinds;
  return library.Type === "Playlist" ? [] : ["Movie", "Series"];
};

/**
 * The filters that make sense for these kinds of title on this server, each
 * with its choices. Studios are not among them: their choices come from the
 * server.
 *
 * A series has no file of its own. Jellyfin 12 answers for its episodes; an
 * older server finds no width on it and lists nothing, so a list with series
 * gets none of the file's filters there. 1080p and 720p are told apart by
 * width, which no server looks up in the episodes: those lists say HD.
 */
export const detailFilterChoices = (
  kinds: BaseItemKind[],
  serverVersion: string | null | undefined,
): { key: Exclude<DetailFilterKey, "studios">; values: string[] }[] => {
  const hasSeries = kinds.includes("Series");
  const hasTitles = hasSeries || kinds.includes("Movie");
  const hasMovies = kinds.includes("Movie");
  const hasFiles =
    hasTitles ||
    kinds.some((kind) => ["Video", "MusicVideo", "Episode"].includes(kind));
  if (!hasFiles) return [];
  const answersForFiles =
    !hasSeries || filtersFoldersByTheirFiles(serverVersion);

  return [
    ...(answersForFiles
      ? [
          {
            key: "resolution" as const,
            values: hasSeries
              ? ["4k", "hd", "sd"]
              : ["4k", "1080p", "720p", "sd"],
          },
        ]
      : []),
    // Told by the film's own file, which a series has not: see localFilters.
    ...(hasMovies
      ? [{ key: "dynamicRange" as const, values: ["hdr", "dv", "hdr10plus"] }]
      : []),
    {
      key: "runtime" as const,
      values:
        hasSeries && !hasMovies ? RUNTIME_STEPS.series : RUNTIME_STEPS.titles,
    },
    { key: "decades" as const, values: FILTER_DECADES.map(String) },
    ...(hasTitles
      ? [{ key: "minRating" as const, values: MIN_RATING_STEPS }]
      : []),
    ...(hasSeries
      ? [
          {
            key: "seriesStatus" as const,
            values: ["Continuing", "Ended", "Unreleased"],
          },
        ]
      : []),
    ...(answersForFiles
      ? [
          {
            key: "features" as const,
            values: [
              "subtitles",
              ...(hasTitles ? ["trailer", "extras"] : []),
              ...(hasSeries ? [] : ["3d"]),
            ],
          },
        ]
      : []),
  ];
};
