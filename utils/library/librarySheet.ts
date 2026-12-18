import type { FilterEntry } from "@/hooks/useDetailFilterEntries";
import type {
  TVLibrarySheetGroup,
  TVLibrarySheetOption,
} from "@/utils/atoms/tvLibrarySheet";

/** Where a TV library sheet stands on screen. */
export type TVLibrarySheetPlacement = "bottom" | "right";

/**
 * A sheet rises from the bottom on Apple TV and slides in from the right on
 * Android TV, where the platform's own panels do.
 */
export const tvLibrarySheetPlacement = (os: string): TVLibrarySheetPlacement =>
  os === "android" ? "right" : "bottom";

/** The option that stands for "nothing picked" in a filter's list. */
export const ALL_OPTION = "__all__";

/** A filter's picks after one more press: "all" clears, a pick toggles. */
export const toggled = (selected: string[], value: string): string[] =>
  value === ALL_OPTION
    ? []
    : selected.includes(value)
      ? selected.filter((picked) => picked !== value)
      : [...selected, value];

export interface FilterSummaryLabels {
  all: string;
  count: (count: number) => string;
}

/**
 * What a filter is set to, in a few words: nothing, the one pick by name, or
 * how many.
 */
export const filterSummary = (
  options: TVLibrarySheetOption[],
  labels: FilterSummaryLabels,
): string => {
  const picked = options.filter(
    (option) => option.selected && option.value !== ALL_OPTION,
  );
  if (picked.length === 0) return labels.all;
  if (picked.length === 1) return picked[0].label;
  return labels.count(picked.length);
};

/** A filter as a group of the TV's sheet, with an "all" that clears it. */
export const filterEntryGroup = (
  entry: FilterEntry,
  labels: FilterSummaryLabels,
): TVLibrarySheetGroup => {
  const options = [
    {
      label: labels.all,
      value: ALL_OPTION,
      selected: entry.selected.length === 0,
    },
    ...entry.options.map((option) => ({
      ...option,
      selected: entry.selected.includes(option.value),
    })),
  ];
  return {
    key: entry.key,
    label: entry.title,
    options,
    multi: entry.multiple,
    summary: filterSummary(options, labels),
    onSelect: (value) =>
      entry.set(
        entry.multiple
          ? toggled(entry.selected, value)
          : value === ALL_OPTION
            ? []
            : [value],
      ),
  };
};
