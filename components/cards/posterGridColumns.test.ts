import { panePosterColumns, posterGridColumns } from "./posterGridColumns";

describe("posterGridColumns", () => {
  test.each([
    ["a narrow window", 280, 2],
    ["a phone held upright", 390, 3],
    ["a small tablet upright", 744, 5],
    ["a phone turned to landscape", 844, 6],
    ["a tablet turned to landscape", 1194, 7],
    ["a desktop-sized window", 1600, 6],
  ])("gives %s (%i wide) %i columns", (_, width, columns) => {
    expect(posterGridColumns(width)).toBe(columns);
  });
});

describe("panePosterColumns", () => {
  it.each([
    ["a narrow pane", 400, 1, 3],
    ["an 11 inch iPad beside the sidebar", 683, 1.2, 4],
    ["the same iPad, the sidebar folded", 854, 1.2, 5],
    ["a desktop window", 1196, 1.18, 8],
    ["a very wide desktop window", 2328, 1.2, 15],
  ])(
    "gives %s (%i points, scale %d) %i columns",
    (_, width, scale, columns) => {
      expect(panePosterColumns(width, scale)).toBe(columns);
    },
  );

  it("makes the posters about as wide as the Recommended rows'", () => {
    const scale = 1.2;
    const columns = panePosterColumns(854, scale);
    const poster = (854 - 32 - 10 * (columns - 1)) / columns;
    expect(Math.abs(poster - 118 * scale) / (118 * scale)).toBeLessThan(0.15);
  });
});
