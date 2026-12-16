import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { makeSeerrApi } from "@/test-utils/seerr";
import { MediaStatus, type MovieDetails } from "@/utils/seerr/types";
import {
  addToSeerrWatchlist,
  fetchSeerrWatchlist,
  removeFromSeerrWatchlist,
  watchlistEntriesOf,
  watchlistEntryOfItem,
  watchlistEntryOfTitle,
  watchlistFocusAfterMenu,
  watchlistKey,
  watchlistPosterResult,
  watchlistShelfOf,
} from "./watchlist";

jest.mock("@/utils/log", () => ({
  logAndCaptureError: jest.fn(),
  writeErrorLog: jest.fn(),
  writeToLog: jest.fn(),
}));

describe("watchlistEntriesOf", () => {
  test("reads Seerr's own rows and Plex's alike", () => {
    expect(
      watchlistEntriesOf({
        results: [
          { tmdbId: 603, mediaType: "movie", title: "The Matrix" },
          { tmdbId: "1399", type: "show", title: "Game of Thrones" },
        ],
      }),
    ).toEqual([
      { tmdbId: 603, mediaType: "movie", title: "The Matrix" },
      { tmdbId: 1399, mediaType: "tv", title: "Game of Thrones" },
    ]);
  });

  test("skips rows it cannot key, and answers that are no list", () => {
    expect(
      watchlistEntriesOf({
        results: [{ tmdbId: 0, mediaType: "movie" }, { tmdbId: 5 }, null],
      }),
    ).toEqual([]);
    expect(watchlistEntriesOf("<html>proxy</html>")).toEqual([]);
  });
});

describe("fetchSeerrWatchlist", () => {
  test("reads every page, sending the page and the user it acts for", async () => {
    const asked: unknown[] = [];
    const api = makeSeerrApi(({ url, params }) => {
      if (url !== "/api/v1/discover/watchlist") return undefined;
      asked.push(params?.page);
      return {
        data: {
          page: params?.page,
          totalPages: 2,
          results: [
            {
              tmdbId: Number(params?.page) * 10,
              mediaType: "movie",
            },
          ],
        },
      };
    });
    api.actAsUserId = 7;
    let header: unknown;
    let cache: unknown;
    api.axios.interceptors.request.use((config) => {
      header = config.headers.get("X-API-User");
      cache = [
        config.headers.get("Cache-Control"),
        config.headers.get("If-None-Match"),
      ];
      return config;
    });

    const entries = await fetchSeerrWatchlist(api);

    expect(asked).toEqual([1, 2]);
    expect(entries.map((e) => e.tmdbId)).toEqual([10, 20]);
    expect(header).toBe("7");
    // Never the cached list from before a change: iOS served it otherwise.
    expect(cache).toEqual(["no-cache", '"jellymax-watchlist-no-cache"']);
  });

  test("stops when the server tells no page count", async () => {
    let calls = 0;
    const api = makeSeerrApi(() => {
      calls++;
      return { data: { results: [] } };
    });
    await expect(fetchSeerrWatchlist(api)).resolves.toEqual([]);
    expect(calls).toBe(1);
  });
});

describe("adding and removing", () => {
  const entry = { tmdbId: 603, mediaType: "movie" as const, title: "Matrix" };

  test("posts the title, and takes a duplicate as added", async () => {
    let body: unknown;
    const api = makeSeerrApi(({ method, url }) =>
      method === "post" && url === "/api/v1/watchlist"
        ? { status: 409 }
        : undefined,
    );
    api.axios.interceptors.request.use((config) => {
      body = config.data;
      return config;
    });
    await expect(addToSeerrWatchlist(api, entry)).resolves.toBeUndefined();
    expect(body).toEqual(entry);
  });

  test("deletes by TMDB id and type, and takes one already gone as removed", async () => {
    let asked: { url?: string; params?: Record<string, unknown> } = {};
    const api = makeSeerrApi(({ method, url, params }) => {
      if (method !== "delete") return undefined;
      asked = { url, params };
      return { status: 404 };
    });
    await expect(removeFromSeerrWatchlist(api, entry)).resolves.toBeUndefined();
    expect(asked).toEqual({
      url: "/api/v1/watchlist/603",
      params: { mediaType: "movie" },
    });
  });

  test("passes any other refusal on", async () => {
    const api = makeSeerrApi(() => ({ status: 500 }));
    await expect(addToSeerrWatchlist(api, entry)).rejects.toThrow();
  });
});

describe("watchlistEntryOfItem", () => {
  test("keys a film or a series by its TMDB id", () => {
    expect(
      watchlistEntryOfItem({
        Type: "Movie",
        Name: "Matrix",
        ProviderIds: { Tmdb: "603" },
      } as BaseItemDto),
    ).toEqual({ tmdbId: 603, mediaType: "movie", title: "Matrix" });
    expect(
      watchlistEntryOfItem({
        Type: "Series",
        ProviderIds: { tmdb: "1399" },
      } as BaseItemDto)?.mediaType,
    ).toBe("tv");
  });

  test("has none for an episode, or an item without a TMDB id", () => {
    expect(
      watchlistEntryOfItem({
        Type: "Episode",
        ProviderIds: { Tmdb: "1" },
      } as BaseItemDto),
    ).toBeUndefined();
    expect(
      watchlistEntryOfItem({ Type: "Movie", ProviderIds: {} } as BaseItemDto),
    ).toBeUndefined();
  });
});

describe("watchlistEntryOfTitle", () => {
  test("reads a Seerr page's route id", () => {
    expect(watchlistEntryOfTitle("603", "movie", "Matrix")).toEqual({
      tmdbId: 603,
      mediaType: "movie",
      title: "Matrix",
    });
    expect(watchlistEntryOfTitle("abc", "movie")).toBeUndefined();
    expect(watchlistEntryOfTitle("5", "person")).toBeUndefined();
  });
});

describe("watchlistShelfOf", () => {
  test("puts each Seerr status on its shelf", () => {
    expect(watchlistShelfOf(MediaStatus.AVAILABLE)).toBe("available");
    expect(watchlistShelfOf(MediaStatus.PARTIALLY_AVAILABLE)).toBe("available");
    expect(watchlistShelfOf(MediaStatus.PENDING)).toBe("requested");
    expect(watchlistShelfOf(MediaStatus.PROCESSING)).toBe("requested");
    expect(watchlistShelfOf(MediaStatus.DELETED)).toBe("missing");
    expect(watchlistShelfOf(undefined)).toBe("missing");
  });
});

describe("watchlistPosterResult", () => {
  test("keeps only what a poster shows, so the route stays small", () => {
    const result = watchlistPosterResult({ tmdbId: 603, mediaType: "movie" }, {
      id: 603,
      title: "The Matrix",
      posterPath: "/p.jpg",
      releaseDate: "1999-03-31",
      credits: { cast: [{ id: 1 }] },
      mediaInfo: { status: MediaStatus.AVAILABLE },
    } as unknown as MovieDetails);
    expect(result).toMatchObject({
      id: 603,
      mediaType: "movie",
      title: "The Matrix",
      posterPath: "/p.jpg",
    });
    expect(result).not.toHaveProperty("credits");
    expect(watchlistKey({ tmdbId: 603, mediaType: "movie" })).toBe("movie:603");
  });

  test("names a series without its details from the entry", () => {
    expect(
      watchlistPosterResult(
        { tmdbId: 1, mediaType: "tv", title: "Dark" },
        undefined,
      ),
    ).toMatchObject({ mediaType: "tv", name: "Dark" });
  });
});

describe("watchlistFocusAfterMenu", () => {
  const before = ["movie:1", "movie:2", "tv:3"];

  test("stays on the title when it is still there", () => {
    expect(watchlistFocusAfterMenu(before, before, "movie:2")).toBe("movie:2");
  });

  test("moves to the next title when it left", () => {
    expect(
      watchlistFocusAfterMenu(before, ["movie:1", "tv:3"], "movie:2"),
    ).toBe("tv:3");
  });

  test("moves back when the last one left", () => {
    expect(
      watchlistFocusAfterMenu(before, ["movie:1", "movie:2"], "tv:3"),
    ).toBe("movie:2");
  });

  test("has none for an empty list", () => {
    expect(watchlistFocusAfterMenu(["tv:3"], [], "tv:3")).toBeUndefined();
  });
});
