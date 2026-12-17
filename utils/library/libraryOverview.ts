import type { Api } from "@jellyfin/sdk";
import type {
  BaseItemDto,
  BaseItemKind,
  ImageType,
  ItemFields,
  RecommendationDto,
} from "@jellyfin/sdk/lib/generated-client/models";
import {
  getGenreApi,
  getLibraryApi,
  getMovieApi,
  getShowApi,
} from "@jellyfin/sdk/lib/utils/api";
import {
  LIBRARY_OVERVIEW_GENRE_LIMIT,
  LIBRARY_OVERVIEW_PAGE_SIZE,
  LIBRARY_OVERVIEW_RECOMMENDATION_ROWS,
  LIBRARY_OVERVIEW_SINGLE_PAGE_LIMIT,
} from "@/constants/LibraryOverview";
import { SortByOption, SortOrderOption } from "@/utils/atoms/filters";
import { recentlyAddedSeeAllParams } from "@/utils/library/seeAll";

type Library = Pick<BaseItemDto, "Id" | "Type" | "CollectionType">;

export type LibraryOverviewRowId =
  | "resume"
  | "nextUp"
  | "recentlyAdded"
  | "recentlyReleased"
  | "latestEpisodes"
  | "topRated"
  | "unwatched"
  | "collections";

export interface LibraryOverviewRequest {
  api: Api;
  userId: string;
  libraryId: string;
  startIndex: number;
  /** Now, as the server compares release dates; a spec passes a fixed one. */
  now?: Date;
}

export interface LibraryOverviewRow {
  id: LibraryOverviewRowId;
  titleKey: string;
  /** Landscape cards for what is being watched, posters for the rest. */
  orientation: "horizontal" | "vertical";
  /** The sort "See all" opens the library's full list with, if it has one. */
  seeAll?: { sortBy: SortByOption; sortOrder: SortOrderOption };
  fetch: (request: LibraryOverviewRequest) => Promise<BaseItemDto[]>;
}

/**
 * A place in the overview: a row of its own, the "Because you watched"
 * rows, which only the server's answer can name and count
 * (`fetchLibraryRecommendations`), or the library's genres, which open its
 * full list filtered rather than a title (`fetchLibraryGenres`).
 */
export type LibraryOverviewSection =
  | LibraryOverviewRow
  | { id: "recommendations" }
  | { id: "genres" };

const IMAGE_TYPES: ImageType[] = ["Primary", "Backdrop", "Thumb"];
const FIELDS: ItemFields[] = ["PrimaryImageAspectRatio"];

/**
 * Only movie and show libraries get an overview; every other library keeps
 * its grid alone. A mixed library has no type to pick its rows by.
 */
export const libraryHasOverview = (library: Library): boolean =>
  library.Type === "CollectionFolder" &&
  (library.CollectionType === "movies" || library.CollectionType === "tvshows");

const resumeRow = (itemType: BaseItemKind): LibraryOverviewRow => ({
  id: "resume",
  titleKey: "home.continue_watching",
  orientation: "horizontal",
  fetch: async ({ api, userId, libraryId, startIndex }) =>
    (
      await getLibraryApi(api).getResumeItems({
        userId,
        parentId: libraryId,
        includeItemTypes: [itemType],
        startIndex,
        limit: LIBRARY_OVERVIEW_PAGE_SIZE,
        fields: FIELDS,
        enableImageTypes: IMAGE_TYPES,
      })
    ).data.Items ?? [],
});

const nextUpRow: LibraryOverviewRow = {
  id: "nextUp",
  titleKey: "home.next_up",
  orientation: "horizontal",
  fetch: async ({ api, userId, libraryId, startIndex }) =>
    (
      await getShowApi(api).getNextUp({
        userId,
        parentId: libraryId,
        startIndex,
        limit: LIBRARY_OVERVIEW_PAGE_SIZE,
        fields: FIELDS,
        enableImageTypes: IMAGE_TYPES,
        // Continue watching already holds the episodes started.
        enableResumable: false,
      })
    ).data.Items ?? [],
};

interface ListRowOptions {
  id: LibraryOverviewRowId;
  titleKey: string;
  itemType: BaseItemKind;
  orientation?: LibraryOverviewRow["orientation"];
  /** Newest or best first; ties go by name. */
  sortBy?: SortByOption;
  /** Whether "See all" opens the full list with this sort. */
  seeAll?: boolean;
  /** Only titles released by now: the server knows future release dates. */
  releasedOnly?: boolean;
  isPlayed?: boolean;
}

/**
 * A row of the library's own items in one order, as its full list would show
 * them, so "See all" continues where the row stops. With "Group movies into
 * collections" on, the server answers a movie library's items as the
 * collections holding them; the rows list the movies themselves.
 */
const listRow = ({
  id,
  titleKey,
  itemType,
  orientation = "vertical",
  sortBy,
  seeAll = true,
  releasedOnly = false,
  isPlayed,
}: ListRowOptions): LibraryOverviewRow => ({
  id,
  titleKey,
  orientation,
  seeAll:
    sortBy && seeAll
      ? { sortBy, sortOrder: SortOrderOption.Descending }
      : undefined,
  fetch: async ({ api, userId, libraryId, startIndex, now = new Date() }) => {
    // A random pick has no stable second page: it would repeat titles.
    if (!sortBy && startIndex > 0) return [];
    return (
      (
        await getLibraryApi(api).getItems({
          userId,
          parentId: libraryId,
          recursive: true,
          includeItemTypes: [itemType],
          collapseBoxSetItems: false,
          isPlayed,
          ...(sortBy
            ? {
                sortBy: [sortBy, SortByOption.SortName],
                sortOrder: [
                  SortOrderOption.Descending,
                  SortOrderOption.Ascending,
                ],
              }
            : { sortBy: [SortByOption.Random] }),
          maxPremiereDate: releasedOnly ? now.toISOString() : undefined,
          startIndex,
          limit: sortBy
            ? LIBRARY_OVERVIEW_PAGE_SIZE
            : LIBRARY_OVERVIEW_SINGLE_PAGE_LIMIT,
          fields: FIELDS,
          enableImageTypes: IMAGE_TYPES,
        })
      ).data.Items ?? []
    );
  },
});

const recentlyAddedRow = (collectionType: "movies" | "tvshows") =>
  listRow({
    id: "recentlyAdded",
    titleKey: "home.recently_added",
    // A show counts as added when an episode of it is, as its list sorts it.
    itemType: collectionType === "tvshows" ? "Series" : "Movie",
    sortBy: recentlyAddedSeeAllParams(collectionType).sortBy,
  });

const topRatedRow = (itemType: BaseItemKind) =>
  listRow({
    id: "topRated",
    titleKey: "library.overview.top_rated",
    itemType,
    sortBy: SortByOption.CommunityRating,
  });

// The collections that hold the library's movies, as its Collections tab
// lists them (getLibraryTabQuery). The full list opens on its items.
const collectionsRow: LibraryOverviewRow = {
  id: "collections",
  titleKey: "library.tabs.collections",
  orientation: "vertical",
  fetch: async ({ api, userId, libraryId, startIndex }) =>
    (
      await getLibraryApi(api).getItems({
        userId,
        parentId: libraryId,
        recursive: true,
        includeItemTypes: ["BoxSet"],
        sortBy: [SortByOption.SortName],
        sortOrder: [SortOrderOption.Ascending],
        startIndex,
        limit: LIBRARY_OVERVIEW_PAGE_SIZE,
        fields: FIELDS,
        enableImageTypes: IMAGE_TYPES,
      })
    ).data.Items ?? [],
};

/**
 * The sections of a library's overview, in the order they show. A row with
 * nothing in it is hidden by the screen, so a library nobody has watched from
 * starts at Recently added.
 */
export const getLibraryOverviewSections = (
  library: Library,
): LibraryOverviewSection[] => {
  if (!libraryHasOverview(library)) return [];

  if (library.CollectionType === "tvshows") {
    return [
      resumeRow("Episode"),
      nextUpRow,
      recentlyAddedRow("tvshows"),
      listRow({
        id: "latestEpisodes",
        titleKey: "library.overview.latest_episodes",
        itemType: "Episode",
        orientation: "horizontal",
        sortBy: SortByOption.PremiereDate,
        // The full list shows series, not episodes.
        seeAll: false,
        releasedOnly: true,
      }),
      topRatedRow("Series"),
      { id: "genres" },
    ];
  }

  return [
    resumeRow("Movie"),
    recentlyAddedRow("movies"),
    listRow({
      id: "recentlyReleased",
      titleKey: "library.overview.recently_released",
      itemType: "Movie",
      sortBy: SortByOption.PremiereDate,
      releasedOnly: true,
    }),
    { id: "recommendations" },
    topRatedRow("Movie"),
    listRow({
      id: "unwatched",
      titleKey: "library.overview.unwatched",
      itemType: "Movie",
      isPlayed: false,
    }),
    { id: "genres" },
    collectionsRow,
  ];
};

/**
 * Rows that can end up holding nothing Recently added does not already show:
 * in a small library each lists the whole of it again, merely sorted
 * otherwise, and Not watched yet does while nothing is watched.
 */
export const REPEAT_CANDIDATE_ROW_IDS: readonly LibraryOverviewRowId[] = [
  "recentlyReleased",
  "topRated",
  "unwatched",
];

/**
 * The sections less the rows whose first page shows only titles Recently
 * added already shows above them. A row whose first page is not known yet
 * stays, as do all of them while Recently added's is not.
 */
export const withoutRepeatedRows = (
  sections: LibraryOverviewSection[],
  firstPageIds: Partial<Record<string, string[]>>,
): LibraryOverviewSection[] => {
  const shown = firstPageIds.recentlyAdded;
  if (!shown) return sections;
  const above = new Set(shown);
  return sections.filter((section) => {
    if (!(REPEAT_CANDIDATE_ROW_IDS as readonly string[]).includes(section.id))
      return true;
    const ids = firstPageIds[section.id];
    return !ids || ids.length === 0 || !ids.every((id) => above.has(id));
  });
};

const RECOMMENDATION_TITLE_KEYS: Record<
  NonNullable<RecommendationDto["RecommendationType"]>,
  string
> = {
  SimilarToRecentlyPlayed: "library.overview.because_you_watched",
  SimilarToLikedItem: "library.overview.because_you_like",
  HasDirectorFromRecentlyPlayed: "library.overview.directed_by",
  HasLikedDirector: "library.overview.directed_by",
  HasActorFromRecentlyPlayed: "library.overview.starring",
  HasLikedActor: "library.overview.starring",
};

export interface LibraryRecommendation {
  key: string;
  titleKey: string;
  /** The movie, director or actor the row is about, for its title. */
  name: string;
  items: BaseItemDto[];
}

/**
 * The server's "Because you watched" rows for a movie library, those that name
 * what they are about and hold something.
 */
export const toLibraryRecommendations = (
  answer: RecommendationDto[],
): LibraryRecommendation[] =>
  answer
    .filter(
      (category) =>
        category.RecommendationType &&
        category.BaselineItemName &&
        (category.Items?.length ?? 0) > 0,
    )
    .slice(0, LIBRARY_OVERVIEW_RECOMMENDATION_ROWS)
    .map((category, index) => ({
      key: category.CategoryId ?? `${index}`,
      titleKey: RECOMMENDATION_TITLE_KEYS[category.RecommendationType!],
      name: category.BaselineItemName!,
      items: category.Items!,
    }));

export const fetchLibraryRecommendations = async ({
  api,
  userId,
  libraryId,
}: Omit<LibraryOverviewRequest, "startIndex">): Promise<
  LibraryRecommendation[]
> =>
  toLibraryRecommendations(
    (
      await getMovieApi(api).getMovieRecommendations({
        userId,
        parentId: libraryId,
        fields: FIELDS,
        // Ask for more than shown: the server also answers categories that
        // name nothing.
        categoryLimit: LIBRARY_OVERVIEW_RECOMMENDATION_ROWS + 2,
        itemLimit: LIBRARY_OVERVIEW_SINGLE_PAGE_LIMIT,
      })
    ).data ?? [],
  );

/**
 * The genres of a movie or show library's own titles, by name. Asked for the
 * library's item type: a show library's episodes carry genres of their own,
 * which its list of series would not find.
 */
export const fetchLibraryGenres = async ({
  api,
  userId,
  library,
}: Omit<LibraryOverviewRequest, "startIndex" | "libraryId"> & {
  library: Library;
}): Promise<BaseItemDto[]> =>
  (
    await getGenreApi(api).getGenres({
      userId,
      parentId: library.Id!,
      includeItemTypes: [
        library.CollectionType === "tvshows" ? "Series" : "Movie",
      ],
      sortBy: [SortByOption.SortName],
      sortOrder: [SortOrderOption.Ascending],
      limit: LIBRARY_OVERVIEW_GENRE_LIMIT,
      enableImageTypes: IMAGE_TYPES,
    })
  ).data.Items ?? [];
