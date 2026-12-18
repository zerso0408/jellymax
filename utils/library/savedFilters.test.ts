import { picksKey, savedFiltersFor, setPicks } from "./savedFilters";

test("the same picks have one key, whatever their order", () => {
  expect(picksKey({ genres: ["Drama", "Crime"], years: ["2024"] })).toBe(
    picksKey({ years: ["2024"], genres: ["Crime", "Drama"], tags: [] }),
  );
  expect(picksKey({ genres: ["Drama"] })).not.toBe(
    picksKey({ tags: ["Drama"] }),
  );
});

test("a filter without a pick is not kept", () => {
  expect(setPicks({ genres: [], years: ["2024"] })).toEqual({
    years: ["2024"],
  });
});

// Its other picks alone would be a different filter under the same name.
test("a list shows only what it can apply in full", () => {
  const plain = { id: "1", name: "Drama", picks: { genres: ["Drama"] } };
  const hdr = {
    id: "2",
    name: "HDR Drama",
    picks: { genres: ["Drama"], dynamicRange: ["hdr"] },
  };
  expect(savedFiltersFor([plain, hdr], ["genres", "years"])).toEqual([plain]);
  expect(savedFiltersFor([plain, hdr], ["genres", "dynamicRange"])).toEqual([
    plain,
    hdr,
  ]);
});
