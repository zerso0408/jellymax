import type { MovieDetails, TvDetails } from "@/utils/seerr/types";
import {
  arrangeWatchlist,
  naturalWatchlistOrder,
  watchlistKinds,
} from "./watchlistView";

const movie = (
  tmdbId: number,
  title: string,
  date?: string,
  vote?: number,
) => ({
  entry: { tmdbId, mediaType: "movie" as const, title },
  details: { title, releaseDate: date, voteAverage: vote } as MovieDetails,
});
const series = (
  tmdbId: number,
  name: string,
  date?: string,
  vote?: number,
) => ({
  entry: { tmdbId, mediaType: "tv" as const, title: name },
  details: { name, firstAirDate: date, voteAverage: vote } as TvDetails,
});

const names = (titles: { entry: { title?: string } }[]) =>
  titles.map((t) => t.entry.title);

// Seerr's order, newest first.
const LIST = [
  movie(1, "Runner", "2026-03-01", 6.1),
  series(2, "Ärger im Paradies", "2019-05-01", 8.2),
  movie(3, "Hope", "2026-01-01", 7.4),
  movie(4, "Jagdfieber", "2015-09-01", undefined),
];

describe("arrangeWatchlist", () => {
  it("keeps Seerr's order for added, newest first", () => {
    expect(names(arrangeWatchlist(LIST, "all", "added", "desc"))).toEqual([
      "Runner",
      "Ärger im Paradies",
      "Hope",
      "Jagdfieber",
    ]);
    expect(names(arrangeWatchlist(LIST, "all", "added", "asc"))[0]).toBe(
      "Jagdfieber",
    );
  });

  it("shows one kind only", () => {
    expect(names(arrangeWatchlist(LIST, "movie", "added", "desc"))).toEqual([
      "Runner",
      "Hope",
      "Jagdfieber",
    ]);
    expect(names(arrangeWatchlist(LIST, "tv", "added", "desc"))).toEqual([
      "Ärger im Paradies",
    ]);
  });

  it("sorts names ignoring accents, series by their name", () => {
    expect(names(arrangeWatchlist(LIST, "all", "name", "asc"))).toEqual([
      "Ärger im Paradies",
      "Hope",
      "Jagdfieber",
      "Runner",
    ]);
  });

  it("sorts by year, series by their first air date", () => {
    expect(names(arrangeWatchlist(LIST, "all", "year", "asc"))).toEqual([
      "Jagdfieber",
      "Ärger im Paradies",
      "Hope",
      "Runner",
    ]);
  });

  // Details still loading have no rating: they must not lead an ascending sort.
  it("puts a title with no rating last either way", () => {
    expect(names(arrangeWatchlist(LIST, "all", "rating", "desc"))).toEqual([
      "Ärger im Paradies",
      "Hope",
      "Runner",
      "Jagdfieber",
    ]);
    expect(names(arrangeWatchlist(LIST, "all", "rating", "asc")).at(-1)).toBe(
      "Jagdfieber",
    );
  });

  it("never reorders the list it was given", () => {
    const copy = [...LIST];
    arrangeWatchlist(LIST, "all", "name", "asc");
    expect(LIST).toEqual(copy);
  });
});

describe("watchlistKinds", () => {
  it("offers movies and series only when the list holds both", () => {
    expect(watchlistKinds(LIST)).toEqual(["all", "movie", "tv"]);
    expect(
      watchlistKinds(LIST.filter((t) => t.entry.mediaType === "movie")),
    ).toEqual(["all"]);
  });
});

describe("naturalWatchlistOrder", () => {
  it("starts names from A and the rest newest or best first", () => {
    expect(naturalWatchlistOrder("name")).toBe("asc");
    expect(naturalWatchlistOrder("year")).toBe("desc");
    expect(naturalWatchlistOrder("rating")).toBe("desc");
  });
});
