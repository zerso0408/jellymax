import { DISCOVER_MIN_VOTES } from "@/constants/Filters";
import { SortByOption, SortOrderOption } from "@/utils/atoms/filters";
import {
  type DiscoverPicks,
  discoverFilterParams,
  watchProvidersOf,
} from "./discoverFilters";

const paramsFor = (
  picks: DiscoverPicks,
  { isMovie = true, sortBy = SortByOption.Default } = {},
) =>
  discoverFilterParams({
    isMovie,
    picks,
    sortBy,
    sortOrder: SortOrderOption.Descending,
    region: "DE",
  });

test("a decade is the release date of a film and the first air date of a series", () => {
  expect(paramsFor({ decades: ["1990"] })).toMatchObject({
    sortBy: "popularity.desc",
    primaryReleaseDateGte: "1990-01-01",
    primaryReleaseDateLte: "1999-12-31",
  });
  expect(paramsFor({ decades: ["1990"] }, { isMovie: false })).toMatchObject({
    firstAirDateGte: "1990-01-01",
    firstAirDateLte: "1999-12-31",
  });
});

test("several genres or services mean any of them", () => {
  expect(
    paramsFor({ genres: ["18", "80"], providers: ["8", "337"] }),
  ).toMatchObject({
    genre: "18|80",
    watchProviders: "8|337",
    watchRegion: "DE",
  });
});

// TMDB knows many titles at 0 minutes, which are no short films.
test("a running time leaves out the titles that have none", () => {
  expect(paramsFor({ runtime: ["under:90"] })).toMatchObject({
    withRuntimeGte: 1,
    withRuntimeLte: 90,
  });
  expect(paramsFor({ runtime: ["over:120"] })).toMatchObject({
    withRuntimeGte: 121,
  });
});

test("a rating counts only with enough votes, as a filter and as a sort", () => {
  expect(paramsFor({ minRating: ["7"] })).toMatchObject({
    voteAverageGte: 7,
    voteCountGte: DISCOVER_MIN_VOTES,
  });
  expect(paramsFor({}, { sortBy: SortByOption.CommunityRating })).toMatchObject(
    {
      sortBy: "vote_average.desc",
      voteCountGte: DISCOVER_MIN_VOTES,
    },
  );
  expect(paramsFor({})).not.toHaveProperty("voteCountGte");
});

test("the services most people have stand first, then TMDB's order", () => {
  expect(
    watchProvidersOf([
      { id: 5001, name: "Second", displayPriority: 2 },
      { id: 5000, name: "First", displayPriority: 1 },
      { id: 337, name: "Disney Plus", displayPriority: 90 },
      { id: 8, name: "Netflix", displayPriority: 80 },
      { id: "x", name: "Not one" },
    ]).map(({ name }) => name),
  ).toEqual(["Netflix", "Disney Plus", "First", "Second"]);
});

test("an answer that is no list offers no services", () => {
  expect(watchProvidersOf("<html>")).toEqual([]);
});
