import { activeSearchEngine, streamystatsAnswersSearch } from "./searchEngine";

describe("whether Streamystats answers the searches", () => {
  test("is what the search engine is set to", () => {
    expect(streamystatsAnswersSearch({ searchEngine: "Streamystats" })).toBe(
      true,
    );
    expect(streamystatsAnswersSearch({ searchEngine: "Jellyfin" })).toBe(false);
  });

  // An administrator can set Streamystats up for its other pages and keep
  // Jellyfin search: the address being known no longer picks the engine.
  test("is not that a Streamystats address is set", () => {
    expect(
      streamystatsAnswersSearch({
        searchEngine: "Jellyfin",
        streamyStatsServerUrl: "https://stats.example",
      } as never),
    ).toBe(false);
  });

  test("is no before the settings are read", () => {
    expect(streamystatsAnswersSearch(null)).toBe(false);
    expect(streamystatsAnswersSearch(undefined)).toBe(false);
  });
});

describe("the engine the search asks", () => {
  test("is Streamystats only when that is chosen", () => {
    expect(activeSearchEngine({ searchEngine: "Streamystats" })).toBe(
      "Streamystats",
    );
    expect(activeSearchEngine({ searchEngine: "Jellyfin" })).toBe("Jellyfin");
    expect(activeSearchEngine(null)).toBe("Jellyfin");
  });

  // Marlin's client side is gone; a device or a plugin that still names it
  // searches Jellyfin, where the server's Meilisearch plugin answers.
  test("is Jellyfin for a stored Marlin", () => {
    expect(activeSearchEngine({ searchEngine: "Marlin" })).toBe("Jellyfin");
  });
});
