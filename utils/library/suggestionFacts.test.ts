import { suggestionFacts } from "./suggestionFacts";

const RunTimeTicks = 90 * 600_000_000;

test("a film says its year, length, rating and two genres", () => {
  const facts = suggestionFacts({
    Type: "Movie",
    ProductionYear: 2026,
    RunTimeTicks,
    CommunityRating: 7.25,
    Genres: ["Drama", "Crime", "Thriller"],
  });
  expect(facts).toHaveLength(5);
  expect(facts[0]).toBe("2026");
  expect(facts.slice(2)).toEqual(["★ 7.3", "Drama", "Crime"]);
});

// It is an episode's time, and reads as the whole show's.
test("a series leaves its running time out", () => {
  expect(suggestionFacts({ Type: "Series", RunTimeTicks })).toEqual([]);
});
