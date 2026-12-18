import {
  detailFilterChoices,
  detailFilterKinds,
  detailFilterQuery,
  detailFiltersKey,
  hasDetailFilters,
} from "./detailFilters";

const keys = (...args: Parameters<typeof detailFilterChoices>) =>
  detailFilterChoices(...args).map(({ key }) => key);
const valuesOf = (
  key: string,
  ...args: Parameters<typeof detailFilterChoices>
) => detailFilterChoices(...args).find((choice) => choice.key === key)?.values;

describe("detailFilterQuery", () => {
  test("asks for nothing but an empty year list without a pick", () => {
    expect(detailFilterQuery({}, [])).toEqual({ years: [] });
    expect(detailFilterQuery({ resolution: [] }, [])).toEqual({ years: [] });
  });

  test.each([
    ["4k", { is4K: true }],
    ["hd", { isHd: true }],
    ["sd", { isHd: false }],
  ])("asks the server's own question for %s", (resolution, expected) => {
    expect(detailFilterQuery({ resolution: [resolution] }, [])).toEqual({
      ...expected,
      years: [],
    });
  });

  test("1080p ends where 4K begins and 720p where 1080p does", () => {
    const full = detailFilterQuery({ resolution: ["1080p"] }, []);
    const half = detailFilterQuery({ resolution: ["720p"] }, []);
    // A cropped 1920 file and a cropped 1280 one still count.
    expect(full.minWidth).toBeLessThanOrEqual(1920);
    expect(full.maxWidth).toBeLessThan(3840);
    expect(half.minWidth).toBeLessThanOrEqual(1280);
    expect(half.maxWidth).toBe(full.minWidth! - 1);
  });

  test("a decade goes out as its years, beside the years picked", () => {
    const { years } = detailFilterQuery({ decades: ["1990"] }, [
      "1995",
      "2024",
    ]);
    expect([...years!].sort()).toEqual([
      1990, 1991, 1992, 1993, 1994, 1995, 1996, 1997, 1998, 1999, 2024,
    ]);
  });

  test("sends the rating, status, studios and only the features picked", () => {
    expect(
      detailFilterQuery(
        {
          minRating: ["7"],
          seriesStatus: ["Ended"],
          studios: ["Pixar"],
          features: ["subtitles", "3d"],
        },
        [],
      ),
    ).toEqual({
      minCommunityRating: 7,
      seriesStatus: ["Ended"],
      studios: ["Pixar"],
      hasSubtitles: true,
      is3D: true,
      years: [],
    });
  });
});

describe("detailFilterChoices", () => {
  test("films get 1080p and 720p, a list with series gets HD", () => {
    expect(valuesOf("resolution", ["Movie"], "12.0.0")).toEqual([
      "4k",
      "1080p",
      "720p",
      "sd",
    ]);
    expect(valuesOf("resolution", ["Movie", "Series"], "12.0.0")).toEqual([
      "4k",
      "hd",
      "sd",
    ]);
  });

  // Jellyfin 10.11 looks for the file on the series itself and lists nothing.
  test("an older server gets no file filters on a list with series", () => {
    expect(keys(["Series"], "10.11.11")).toEqual([
      "runtime",
      "decades",
      "minRating",
      "seriesStatus",
    ]);
    expect(keys(["Movie"], "10.11.11")).toContain("resolution");
  });

  test("the series status is for lists with series", () => {
    expect(keys(["Movie"], "12.0.0")).not.toContain("seriesStatus");
    expect(keys(["Series"], "12.0.0")).toContain("seriesStatus");
  });

  test("a list of collections or playlists gets none", () => {
    expect(keys(["BoxSet"], "12.0.0")).toEqual([]);
    expect(keys(["Playlist"], "12.0.0")).toEqual([]);
  });
});

describe("detailFilterKinds", () => {
  test("a mixed library lists films and series", () => {
    expect(detailFilterKinds({ Type: "CollectionFolder" })).toEqual([
      "Movie",
      "Series",
    ]);
  });

  // The server passes over these filters there and would list everything.
  test("a playlist gets none, nor does a library not loaded yet", () => {
    expect(detailFilterKinds({ Type: "Playlist" })).toEqual([]);
    expect(detailFilterKinds(null)).toEqual([]);
  });
});

test("the same picks read the same in any order", () => {
  expect(detailFiltersKey({ studios: ["B", "A"], resolution: ["4k"] })).toBe(
    detailFiltersKey({ resolution: ["4k"], studios: ["A", "B"] }),
  );
  expect(detailFiltersKey({ resolution: [] })).toBe("");
  expect(hasDetailFilters({ resolution: [] })).toBe(false);
  expect(hasDetailFilters({ resolution: ["4k"] })).toBe(true);
});
