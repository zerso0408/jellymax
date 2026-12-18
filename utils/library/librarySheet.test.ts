import {
  ALL_OPTION,
  filterEntryGroup,
  filterSummary,
  tvLibrarySheetPlacement,
} from "./librarySheet";

const labels = { all: "All", count: (count: number) => `${count} selected` };
const option = (label: string, selected: boolean, value = label) => ({
  label,
  value,
  selected,
});

describe("tvLibrarySheetPlacement", () => {
  test("a sheet is at the bottom on Apple TV and on the right on Android TV", () => {
    expect(tvLibrarySheetPlacement("ios")).toBe("bottom");
    expect(tvLibrarySheetPlacement("android")).toBe("right");
  });
});

describe("filterSummary", () => {
  test("nothing picked reads as all", () => {
    expect(
      filterSummary(
        [option("All", true, ALL_OPTION), option("Drama", false)],
        labels,
      ),
    ).toBe("All");
    expect(filterSummary([], labels)).toBe("All");
  });

  test("one pick is named", () => {
    expect(
      filterSummary(
        [option("All", false, ALL_OPTION), option("Japanese (jpn)", true)],
        labels,
      ),
    ).toBe("Japanese (jpn)");
  });

  test("several picks are counted", () => {
    expect(
      filterSummary(
        [option("Drama", true), option("Comedy", true), option("War", false)],
        labels,
      ),
    ).toBe("2 selected");
  });
});

describe("filterEntryGroup", () => {
  const entry = (multiple: boolean, selected: string[]) => ({
    key: "resolution",
    title: "Resolution",
    options: [
      { value: "4k", label: "4K" },
      { value: "hd", label: "HD" },
    ],
    selected,
    set: jest.fn(),
    multiple,
  });

  test("starts with an all that is picked while nothing else is", () => {
    const group = filterEntryGroup(entry(false, []), labels);
    expect(group.options.map(({ selected }) => selected)).toEqual([
      true,
      false,
      false,
    ]);
    expect(group.summary).toBe("All");
  });

  test("a filter that takes one pick replaces it, and all clears it", () => {
    const resolution = entry(false, ["4k"]);
    const group = filterEntryGroup(resolution, labels);
    expect(group).toMatchObject({ multi: false, summary: "4K" });

    group.onSelect("hd");
    expect(resolution.set).toHaveBeenLastCalledWith(["hd"]);
    group.onSelect(ALL_OPTION);
    expect(resolution.set).toHaveBeenLastCalledWith([]);
  });

  test("a filter that takes several adds a pick and takes it back", () => {
    const features = entry(true, ["4k"]);
    const group = filterEntryGroup(features, labels);

    group.onSelect("hd");
    expect(features.set).toHaveBeenLastCalledWith(["4k", "hd"]);
    group.onSelect("4k");
    expect(features.set).toHaveBeenLastCalledWith([]);
  });
});
