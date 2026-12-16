import { toPushPreferences } from "./pushPreferences";

describe("toPushPreferences", () => {
  test("reads camelCase and PascalCase alike", () => {
    const expected = {
      episodesAvailable: true,
      requestsAvailable: false,
      episodes: false,
      requests: true,
      newRequestsAvailable: true,
      newRequests: false,
      watchlistAvailable: true,
      watchlist: true,
    };
    expect(
      toPushPreferences({
        episodesAvailable: true,
        requestsAvailable: false,
        episodes: false,
        requests: true,
        newRequestsAvailable: true,
        newRequests: false,
        watchlistAvailable: true,
        watchlist: true,
      }),
    ).toEqual(expected);
    expect(
      toPushPreferences({
        EpisodesAvailable: true,
        RequestsAvailable: false,
        Episodes: false,
        Requests: true,
        NewRequestsAvailable: true,
        NewRequests: false,
        WatchlistAvailable: true,
        Watchlist: true,
      }),
    ).toEqual(expected);
  });

  test("a plugin from before the watchlist and new requests offers neither", () => {
    const read = toPushPreferences({
      episodesAvailable: true,
      requestsAvailable: true,
      episodes: true,
      requests: true,
    });
    expect(read.watchlistAvailable).toBe(false);
    expect(read.newRequestsAvailable).toBe(false);
  });
});
