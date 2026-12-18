import type { DetailFilterKey } from "@/utils/library/detailFilters";

/** Every filter a list of titles can have, by the key its entry carries. */
export type TitleFilterKey =
  | DetailFilterKey
  | "kind"
  | "genres"
  | "years"
  | "tags"
  | "officialRatings"
  | "filterBy"
  | "audioLanguages"
  | "subtitleLanguages";

/** What a list's filters hold. A filter without a pick is missing or empty. */
export type FilterPicks = Partial<Record<TitleFilterKey, string[]>>;

/** Picks the user gave a name, kept with the account. */
export interface SavedFilter {
  id: string;
  name: string;
  picks: FilterPicks;
}

/** The filters that hold something, and nothing else. */
export const setPicks = (picks: FilterPicks): FilterPicks =>
  Object.fromEntries(
    Object.entries(picks).filter(([, values]) => values.length > 0),
  );

/** Picks as one string that is the same for the same picks. */
export const picksKey = (picks: FilterPicks): string =>
  JSON.stringify(
    Object.entries(setPicks(picks))
      .map(([key, values]) => [key, [...values].sort()] as const)
      .sort(([a], [b]) => a.localeCompare(b)),
  );

/**
 * The saved filters a list can show. One with a filter the list does not
 * offer is left out: its other picks alone would be a different filter.
 */
export const savedFiltersFor = (
  saved: SavedFilter[],
  offered: string[],
): SavedFilter[] =>
  saved.filter(({ picks }) =>
    Object.keys(setPicks(picks)).every((key) => offered.includes(key)),
  );
