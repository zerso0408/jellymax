import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import {
  availableFilters,
  showsSection,
  topHit,
  topHitDetail,
  withRecentSearch,
} from "./searchResults";

const item = (Name: string, Type: BaseItemDto["Type"]): BaseItemDto => ({
  Id: Name,
  Name,
  Type,
});

describe("topHit", () => {
  test("a title that is what was typed wins, whatever its kind", () => {
    const hit = topHit("dune", {
      movies: [item("Dune: Part Two", "Movie"), item("Dune", "Movie")],
      actors: [item("Dune Fan", "Person")],
    });
    expect(hit?.Name).toBe("Dune");
  });

  test("else a title that starts with it", () => {
    const hit = topHit("Tom", {
      movies: [item("Atomic Blonde", "Movie")],
      actors: [item("Tom Hanks", "Person")],
    });
    expect(hit?.Name).toBe("Tom Hanks");
  });

  test("else the first film, then the first series", () => {
    expect(
      topHit("xyz", { movies: [item("A", "Movie")], series: [] })?.Name,
    ).toBe("A");
    expect(topHit("xyz", { series: [item("B", "Series")] })?.Name).toBe("B");
  });

  test("episodes and music are never the top hit", () => {
    expect(
      topHit("pilot", {
        episodes: [item("Pilot", "Episode")],
        songs: [item("Pilot", "Audio")],
      }),
    ).toBeUndefined();
  });

  test("nothing for an empty search", () => {
    expect(topHit("  ", { movies: [item("A", "Movie")] })).toBeUndefined();
  });
});

describe("availableFilters", () => {
  test("all, and every kind that found something", () => {
    expect(
      availableFilters({
        movies: [item("A", "Movie")],
        actors: [item("B", "Person")],
        songs: [item("C", "Audio")],
        series: [],
      }),
    ).toEqual(["all", "movies", "people", "music"]);
  });

  test("one kind alone is no choice", () => {
    expect(availableFilters({ movies: [item("A", "Movie")] })).toEqual(["all"]);
  });
});

describe("showsSection", () => {
  test("all shows every section, a chip its own", () => {
    expect(showsSection("all", "studios")).toBe(true);
    expect(showsSection("music", "albums")).toBe(true);
    expect(showsSection("music", "movies")).toBe(false);
    expect(showsSection("people", "actors")).toBe(true);
  });
});

describe("withRecentSearch", () => {
  test("puts the search first, once, and keeps to the limit", () => {
    expect(withRecentSearch(["Dune", "Alien", "Heat"], " alien ", 3)).toEqual([
      "alien",
      "Dune",
      "Heat",
    ]);
    expect(withRecentSearch(["A", "B", "C"], "D", 3)).toEqual(["D", "A", "B"]);
  });

  test("an empty search changes nothing", () => {
    expect(withRecentSearch(["A"], "   ", 3)).toEqual(["A"]);
  });
});

describe("topHitDetail", () => {
  const t = (key: string) => key;
  test("names the kind and the year", () => {
    expect(topHitDetail({ Type: "Series", ProductionYear: 2018 }, t)).toBe(
      "search.kind.series · 2018",
    );
  });
  test("leaves out what it does not know", () => {
    expect(topHitDetail({ Type: "Episode" }, t)).toBe("");
    expect(topHitDetail({ Type: "Person" }, t)).toBe("search.kind.person");
  });
});
