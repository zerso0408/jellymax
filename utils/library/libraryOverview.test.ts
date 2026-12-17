import {
  LIBRARY_OVERVIEW_PAGE_SIZE,
  LIBRARY_OVERVIEW_RECOMMENDATION_ROWS,
} from "@/constants/LibraryOverview";
import { makeApi } from "@/test-utils/jellyfinApi";
import { SortByOption } from "@/utils/atoms/filters";
import {
  fetchLibraryGenres,
  fetchLibraryRecommendations,
  getLibraryOverviewSections,
  type LibraryOverviewRow,
  type LibraryOverviewSection,
  libraryHasOverview,
  toLibraryRecommendations,
  withoutRepeatedRows,
} from "./libraryOverview";

const MOVIES = {
  Id: "movies-1",
  Type: "CollectionFolder",
  CollectionType: "movies",
} as const;
const SHOWS = {
  Id: "shows-1",
  Type: "CollectionFolder",
  CollectionType: "tvshows",
} as const;

const ids = (sections: LibraryOverviewSection[]) => sections.map((s) => s.id);
const row = (library: typeof MOVIES | typeof SHOWS, id: string) =>
  getLibraryOverviewSections(library).find(
    (s): s is LibraryOverviewRow => s.id === id,
  )!;

const params = (url: string | undefined) =>
  new URL(url!, "https://jellyfin.example.com").searchParams;

describe("libraryHasOverview", () => {
  it("gives movie and show libraries an overview", () => {
    expect(libraryHasOverview(MOVIES)).toBe(true);
    expect(libraryHasOverview(SHOWS)).toBe(true);
  });

  it("leaves every other library with its grid alone", () => {
    for (const CollectionType of [
      "music",
      "books",
      "boxsets",
      "livetv",
      "homevideos",
      undefined,
    ]) {
      expect(
        libraryHasOverview({
          Type: "CollectionFolder",
          CollectionType: CollectionType as never,
        }),
      ).toBe(false);
    }
  });

  // The library screen also opens a playlist or a collection by its id.
  it("is not about a playlist that happens to hold movies", () => {
    expect(
      libraryHasOverview({ Type: "Playlist", CollectionType: "movies" }),
    ).toBe(false);
  });
});

describe("getLibraryOverviewSections", () => {
  it("lists a movie library's rows in order", () => {
    expect(ids(getLibraryOverviewSections(MOVIES))).toEqual([
      "resume",
      "recentlyAdded",
      "recentlyReleased",
      "recommendations",
      "topRated",
      "unwatched",
      "genres",
      "collections",
    ]);
  });

  it("lists a show library's rows in order", () => {
    expect(ids(getLibraryOverviewSections(SHOWS))).toEqual([
      "resume",
      "nextUp",
      "recentlyAdded",
      "latestEpisodes",
      "topRated",
      "genres",
    ]);
  });

  it("has nothing for a library without an overview", () => {
    expect(
      getLibraryOverviewSections({
        Type: "CollectionFolder",
        CollectionType: "music",
      }),
    ).toEqual([]);
  });

  // "See all" opens the full list with the sort the row showed, so its first
  // titles are the ones the user just saw.
  it("opens See all with the row's own sort", () => {
    expect(row(MOVIES, "recentlyAdded").seeAll?.sortBy).toBe(
      SortByOption.DateCreated,
    );
    expect(row(SHOWS, "recentlyAdded").seeAll?.sortBy).toBe(
      SortByOption.DateLastContentAdded,
    );
    expect(row(MOVIES, "recentlyReleased").seeAll?.sortBy).toBe(
      SortByOption.PremiereDate,
    );
    expect(row(MOVIES, "topRated").seeAll?.sortBy).toBe(
      SortByOption.CommunityRating,
    );
    // A random pick has no list to continue in.
    expect(row(MOVIES, "unwatched").seeAll).toBeUndefined();
  });
});

describe("overview row requests", () => {
  const request = (api: ReturnType<typeof makeApi>, startIndex = 0) => ({
    api,
    userId: "user-1",
    libraryId: "movies-1",
    startIndex,
    now: new Date("2026-12-16T12:00:00.000Z"),
  });

  it("asks Continue watching for the library's own items", async () => {
    const api = makeApi({ Items: [{ Id: "m1" }] });
    await expect(
      row(MOVIES, "resume").fetch(request(api, 12)),
    ).resolves.toEqual([{ Id: "m1" }]);
    const query = params(api.mock.history.get[0].url);
    expect(api.mock.history.get[0].url).toContain("/UserItems/Resume");
    expect(query.get("parentId")).toBe("movies-1");
    expect(query.get("includeItemTypes")).toBe("Movie");
    expect(query.get("startIndex")).toBe("12");
    expect(query.get("limit")).toBe(`${LIBRARY_OVERVIEW_PAGE_SIZE}`);
  });

  it("leaves started episodes out of Next up", async () => {
    const api = makeApi({ Items: [] });
    await row(SHOWS, "nextUp").fetch({ ...request(api), libraryId: "shows-1" });
    const query = params(api.mock.history.get[0].url);
    expect(query.get("parentId")).toBe("shows-1");
    expect(query.get("enableResumable")).toBe("false");
  });

  // The server knows the release date of titles that are not out yet.
  it("lists only titles released by now as recently released", async () => {
    const api = makeApi({ Items: [] });
    await row(MOVIES, "recentlyReleased").fetch(request(api));
    const query = params(api.mock.history.get[0].url);
    expect(query.get("maxPremiereDate")).toBe("2026-12-16T12:00:00.000Z");
    expect(query.getAll("sortBy")).toEqual(["PremiereDate", "SortName"]);
    expect(query.get("includeItemTypes")).toBe("Movie");
  });

  it("asks Latest episodes for episodes", async () => {
    const api = makeApi({ Items: [] });
    await row(SHOWS, "latestEpisodes").fetch(request(api));
    expect(params(api.mock.history.get[0].url).get("includeItemTypes")).toBe(
      "Episode",
    );
  });

  // Latest media would answer a show library's seasons and episodes; the
  // row lists the shows, in the order their full list sorts them.
  it.each([
    [MOVIES, "Movie", "DateCreated"],
    [SHOWS, "Series", "DateLastContentAdded"],
  ] as const)(
    "pages Recently added as its list sorts it",
    async (library, type, sort) => {
      const api = makeApi({ Items: [{ Id: "x" }] });
      await expect(
        row(library, "recentlyAdded").fetch(
          request(api, LIBRARY_OVERVIEW_PAGE_SIZE),
        ),
      ).resolves.toEqual([{ Id: "x" }]);
      const query = params(api.mock.history.get[0].url);
      expect(query.get("includeItemTypes")).toBe(type);
      expect(query.getAll("sortBy")).toEqual([sort, "SortName"]);
      expect(query.getAll("sortOrder")).toEqual(["Descending", "Ascending"]);
      expect(query.get("startIndex")).toBe(`${LIBRARY_OVERVIEW_PAGE_SIZE}`);
    },
  );

  // With "Group movies into collections" on, the server would answer the
  // collections in place of the movies they hold.
  it.each(["recentlyAdded", "recentlyReleased", "topRated", "unwatched"])(
    "lists the movies themselves in %s, not their collections",
    async (id) => {
      const api = makeApi({ Items: [] });
      await row(MOVIES, id).fetch(request(api));
      expect(
        params(api.mock.history.get[0].url).get("collapseBoxSetItems"),
      ).toBe("false");
    },
  );

  // A random pick has no stable second page: asking for one would repeat
  // titles at the end of the row.
  it("does not page Not watched yet", async () => {
    const api = makeApi({ Items: [{ Id: "x" }] });
    await expect(
      row(MOVIES, "unwatched").fetch(request(api, LIBRARY_OVERVIEW_PAGE_SIZE)),
    ).resolves.toEqual([]);
    expect(api.mock.history.get).toHaveLength(0);
  });

  it("asks Not watched yet for unplayed movies", async () => {
    const api = makeApi({ Items: [] });
    await row(MOVIES, "unwatched").fetch(request(api));
    const query = params(api.mock.history.get[0].url);
    expect(query.get("isPlayed")).toBe("false");
    expect(query.get("sortBy")).toBe("Random");
  });

  it("asks Collections for the library's collections", async () => {
    const api = makeApi({ Items: [] });
    await row(MOVIES, "collections").fetch(request(api));
    const query = params(api.mock.history.get[0].url);
    expect(query.get("includeItemTypes")).toBe("BoxSet");
    expect(query.get("recursive")).toBe("true");
  });
});

describe("recommendations", () => {
  const category = (over: object) => ({
    CategoryId: "c1",
    RecommendationType: "SimilarToRecentlyPlayed",
    BaselineItemName: "Heat",
    Items: [{ Id: "m1" }],
    ...over,
  });

  it("titles each row after what it is about", () => {
    expect(
      toLibraryRecommendations([
        category({}),
        category({
          CategoryId: "c2",
          RecommendationType: "HasLikedActor",
          BaselineItemName: "Al Pacino",
        }),
      ] as never),
    ).toEqual([
      {
        key: "c1",
        titleKey: "library.overview.because_you_watched",
        name: "Heat",
        items: [{ Id: "m1" }],
      },
      {
        key: "c2",
        titleKey: "library.overview.starring",
        name: "Al Pacino",
        items: [{ Id: "m1" }],
      },
    ]);
  });

  it("drops a category that names nothing or holds nothing", () => {
    expect(
      toLibraryRecommendations([
        category({ BaselineItemName: null }),
        category({ Items: [] }),
        category({ RecommendationType: undefined }),
      ] as never),
    ).toEqual([]);
  });

  it(`shows at most ${LIBRARY_OVERVIEW_RECOMMENDATION_ROWS} rows`, () => {
    const answer = Array.from({ length: 5 }, (_, i) =>
      category({ CategoryId: `c${i}` }),
    );
    expect(toLibraryRecommendations(answer as never)).toHaveLength(
      LIBRARY_OVERVIEW_RECOMMENDATION_ROWS,
    );
  });

  it("asks the server for the library's recommendations", async () => {
    const api = makeApi([category({})]);
    await expect(
      fetchLibraryRecommendations({
        api,
        userId: "user-1",
        libraryId: "movies-1",
      }),
    ).resolves.toHaveLength(1);
    expect(api.mock.history.get[0].url).toContain("/Movies/Recommendations");
    expect(params(api.mock.history.get[0].url).get("parentId")).toBe(
      "movies-1",
    );
  });
});

describe("fetchLibraryGenres", () => {
  it("asks for the genres of a movie library's movies, by name", async () => {
    const api = makeApi({ Items: [{ Id: "g1", Name: "Action" }] });
    await expect(
      fetchLibraryGenres({ api, userId: "user-1", library: MOVIES }),
    ).resolves.toEqual([{ Id: "g1", Name: "Action" }]);
    const request = api.mock.history.get[0];
    expect(request.url).toContain("/Genres");
    const query = params(request.url);
    expect(query.get("parentId")).toBe("movies-1");
    expect(query.get("includeItemTypes")).toBe("Movie");
    expect(query.get("sortBy")).toBe(SortByOption.SortName);
  });

  it("asks a show library for its series' genres, not its episodes'", async () => {
    const api = makeApi({ Items: [] });
    await fetchLibraryGenres({ api, userId: "user-1", library: SHOWS });
    expect(params(api.mock.history.get[0].url).get("includeItemTypes")).toBe(
      "Series",
    );
  });
});

describe("withoutRepeatedRows", () => {
  const sections = getLibraryOverviewSections(MOVIES);

  it("hides a row whose first page Recently added already shows", () => {
    const kept = withoutRepeatedRows(sections, {
      recentlyAdded: ["a", "b", "c"],
      recentlyReleased: ["c", "a", "b"],
      topRated: ["b"],
      unwatched: ["a", "d"],
    });

    expect(ids(kept)).toEqual([
      "resume",
      "recentlyAdded",
      "recommendations",
      "unwatched",
      "genres",
      "collections",
    ]);
  });

  it("keeps every row until Recently added has answered", () => {
    expect(withoutRepeatedRows(sections, { topRated: ["a"] })).toEqual(
      sections,
    );
  });

  it("keeps a row that has not answered or holds nothing", () => {
    const kept = withoutRepeatedRows(sections, {
      recentlyAdded: ["a"],
      recentlyReleased: [],
    });

    expect(ids(kept)).toEqual(ids(sections));
  });

  it("never hides a row that is not a repeat candidate", () => {
    const kept = withoutRepeatedRows(sections, {
      recentlyAdded: ["a"],
      resume: ["a"],
      collections: ["a"],
    });

    expect(ids(kept)).toEqual(ids(sections));
  });
});
