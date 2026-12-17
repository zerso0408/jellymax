import {
  type CollectionType,
  ItemFilter,
} from "@jellyfin/sdk/lib/generated-client/models";
import i18next from "i18next";
import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { useMemo } from "react";
import { storage } from "../mmkv";
import { useSettings } from "./settings";

export enum SortByOption {
  Default = "Default",
  SortName = "SortName",
  CommunityRating = "CommunityRating",
  CriticRating = "CriticRating",
  DateCreated = "DateCreated",
  DateLastContentAdded = "DateLastContentAdded",
  DatePlayed = "DatePlayed",
  PlayCount = "PlayCount",
  ProductionYear = "ProductionYear",
  Runtime = "Runtime",
  OfficialRating = "OfficialRating",
  PremiereDate = "PremiereDate",
  StartDate = "StartDate",
  AirTime = "AirTime",
  Studio = "Studio",
  IndexNumber = "IndexNumber",
  Random = "Random",
}
// These go to the server as they are, so each one is the SDK's own ItemFilter
// constant: a name the server does not have no longer compiles.
export const FilterByOption = {
  IsFavoriteOrLikes: ItemFilter.IsFavoriteOrLikes,
  IsUnplayed: ItemFilter.IsUnplayed,
  IsPlayed: ItemFilter.IsPlayed,
  Likes: ItemFilter.Likes,
  IsFavorite: ItemFilter.IsFavorite,
  IsResumable: ItemFilter.IsResumable,
} as const satisfies Record<string, ItemFilter>;
export type FilterByOption =
  (typeof FilterByOption)[keyof typeof FilterByOption];

// How the favourite-or-liked filter was spelt until the server's name replaced
// it. Per-library preferences saved before that still hold it.
const LEGACY_IS_FAVORITE_OR_LIKES = "IsFavoriteOrLiked";

export enum SortOrderOption {
  Ascending = "Ascending",
  Descending = "Descending",
}

export type SortOption = {
  key: SortByOption;
  value: string;
};

/**
 * An option whose label is read in the app's language each time it is shown:
 * the lists are built once, at load, before the language is known, and a
 * change of language must reach them too.
 */
const labelled = <K>(key: K, labelKey: string): { key: K; value: string } => ({
  key,
  get value() {
    return i18next.t(labelKey);
  },
});

export const sortOptions: SortOption[] = [
  labelled(SortByOption.Default, "library.sort_options.default"),
  labelled(SortByOption.SortName, "library.sort_options.name"),
  labelled(
    SortByOption.CommunityRating,
    "library.sort_options.community_rating",
  ),
  labelled(SortByOption.CriticRating, "library.sort_options.critic_rating"),
  labelled(SortByOption.DateCreated, "library.sort_options.date_added"),
  labelled(SortByOption.DatePlayed, "library.sort_options.date_played"),
  labelled(SortByOption.PlayCount, "library.sort_options.play_count"),
  labelled(SortByOption.ProductionYear, "library.sort_options.production_year"),
  labelled(SortByOption.Runtime, "library.sort_options.runtime"),
  labelled(SortByOption.OfficialRating, "library.sort_options.official_rating"),
  labelled(SortByOption.PremiereDate, "library.sort_options.premiere_date"),
  labelled(SortByOption.StartDate, "library.sort_options.start_date"),

  labelled(SortByOption.AirTime, "library.sort_options.air_time"),
  labelled(SortByOption.Studio, "library.sort_options.studio"),
  labelled(SortByOption.IndexNumber, "library.sort_options.index_number"),

  labelled(SortByOption.Random, "library.sort_options.random"),
];

// The server keeps DateLastContentAdded on containers only, and what it means
// depends on the container. For a playlist it is the last time an item went in,
// for a series the date of its newest episode. Each reading needs its own
// label, so the option is offered only in those libraries, worded for each.
const withDateLastContentAdded = (
  labelKey: string,
  dateCreatedLabelKey?: string,
): SortOption[] =>
  sortOptions.flatMap((option) =>
    option.key === SortByOption.DateCreated
      ? [
          dateCreatedLabelKey
            ? labelled(SortByOption.DateCreated, dateCreatedLabelKey)
            : option,
          labelled(SortByOption.DateLastContentAdded, labelKey),
        ]
      : [option],
  );

const playlistSortOptions = withDateLastContentAdded(
  "library.sort_options.date_playlist_updated",
);
// Right above the episode date, the series' own date says whose it is, as in
// jellyfin-web.
const tvShowSortOptions = withDateLastContentAdded(
  "library.sort_options.date_episode_added",
  "library.sort_options.date_show_added",
);

/**
 * The sort options a library of this type offers. Every list is built once,
 * so the result is safe to use as a hook dependency.
 */
export const sortOptionsFor = (
  collectionType: CollectionType | null | undefined,
): SortOption[] => {
  if (collectionType === "playlists") return playlistSortOptions;
  if (collectionType === "tvshows") return tvShowSortOptions;
  return sortOptions;
};

export const useFilterOptions = () => {
  const { settings } = useSettings();
  // Memoized so the array identity stays stable across renders: a fresh array
  // every render invalidates the library screen's ListHeaderComponent callback,
  // which rebuilds the whole filter bar on any unrelated re-render.
  // We only show the watchlist option if someone has ticked that setting.
  return useMemo(
    (): { key: FilterByOption; value: string }[] =>
      settings?.useKefinTweaks
        ? [
            labelled(
              FilterByOption.IsFavoriteOrLikes,
              "library.filter_options.favorite_or_liked",
            ),
            labelled(
              FilterByOption.IsUnplayed,
              "library.filter_options.unplayed",
            ),
            labelled(FilterByOption.IsPlayed, "library.filter_options.played"),
            labelled(
              FilterByOption.IsFavorite,
              "library.filter_options.favorite",
            ),
            labelled(
              FilterByOption.IsResumable,
              "library.filter_options.resumable",
            ),
            labelled(FilterByOption.Likes, "library.filter_options.watchlist"),
          ]
        : [
            labelled(
              FilterByOption.IsFavoriteOrLikes,
              "library.filter_options.favorite_or_liked",
            ),
            labelled(
              FilterByOption.IsUnplayed,
              "library.filter_options.unplayed",
            ),
            labelled(FilterByOption.IsPlayed, "library.filter_options.played"),
            labelled(
              FilterByOption.IsFavorite,
              "library.filter_options.favorite",
            ),
            labelled(
              FilterByOption.IsResumable,
              "library.filter_options.resumable",
            ),
          ],
    [settings?.useKefinTweaks],
  );
};

export const sortOrderOptions: {
  key: SortOrderOption;
  value: string;
}[] = [
  labelled(SortOrderOption.Ascending, "library.filters.asc"),
  labelled(SortOrderOption.Descending, "library.filters.desc"),
];

export const genreFilterAtom = atom<string[]>([]);
// Ratings as the server spells them ("PG-13", "TV-MA"), not a normalized scale.
export const officialRatingFilterAtom = atom<string[]>([]);
export const tagsFilterAtom = atom<string[]>([]);
export const yearFilterAtom = atom<string[]>([]);
// Language tags as Filters2 reports them, not display names (Jellyfin 12+).
export const audioLanguageFilterAtom = atom<string[]>([]);
export const subtitleLanguageFilterAtom = atom<string[]>([]);
export const sortByAtom = atom<SortByOption[]>([SortByOption.Default]);
export const sortOrderAtom = atom<SortOrderOption[]>([
  SortOrderOption.Ascending,
]);
export const filterByAtom = atom<FilterByOption[]>([]);

// The filter atoms above are shared by every library and collection screen, and
// the stack keeps several of those mounted at once. This names the screen
// whose selection they hold right now: a screen writes its id here together
// with its filters, and reads them back through useLibraryFilters, which hands
// them out to that screen only.
export const filterOwnerAtom = atom<string | null>(null);

export interface SortPreference {
  [libraryId: string]: SortByOption;
}

export interface SortOrderPreference {
  [libraryId: string]: SortOrderOption;
}

export interface FilterPreference {
  [libraryId: string]: FilterByOption;
}

// Genres, official ratings, years, tags and the two language filters are multi-select, so each
// library remembers a list.
export interface MultiFilterPreference {
  [libraryId: string]: string[];
}

const defaultSortPreference: SortPreference = {};
const defaultSortOrderPreference: SortOrderPreference = {};
const defaultFilterPreference: FilterPreference = {};
const defaultMultiFilterPreference: MultiFilterPreference = {};

// Every preference map below persists the same way: one JSON blob per key.
const mmkvStorage = <T>() => ({
  getItem: (key: string, initialValue: T): T => {
    const value = storage.getString(key);
    if (!value) return initialValue;
    try {
      return JSON.parse(value) as T;
    } catch {
      return initialValue;
    }
  },
  setItem: (key: string, value: T) => {
    storage.set(key, JSON.stringify(value));
  },
  removeItem: (key: string) => {
    storage.remove(key);
  },
});

export const sortByPreferenceAtom = atomWithStorage<SortPreference>(
  "sortByPreference",
  defaultSortPreference,
  mmkvStorage<SortPreference>(),
);

// Renames the legacy spelling as the map is read, so every reader gets a
// filter the server accepts and the next save writes the fixed name back.
const filterPreferenceStorage = () => {
  const base = mmkvStorage<FilterPreference>();
  return {
    ...base,
    getItem: (key: string, initialValue: FilterPreference) => {
      const stored: Record<string, string> = base.getItem(key, initialValue);
      const migrated: FilterPreference = {};
      for (const [libraryId, filter] of Object.entries(stored ?? {})) {
        migrated[libraryId] = (
          filter === LEGACY_IS_FAVORITE_OR_LIKES
            ? FilterByOption.IsFavoriteOrLikes
            : filter
        ) as FilterByOption;
      }
      return migrated;
    },
  };
};

export const FilterByPreferenceAtom = atomWithStorage<FilterPreference>(
  "filterByPreference",
  defaultFilterPreference,
  filterPreferenceStorage(),
);

export const sortOrderPreferenceAtom = atomWithStorage<SortOrderPreference>(
  "sortOrderPreference",
  defaultSortOrderPreference,
  mmkvStorage<SortOrderPreference>(),
);

export const genrePreferenceAtom = atomWithStorage<MultiFilterPreference>(
  "genrePreference",
  defaultMultiFilterPreference,
  mmkvStorage<MultiFilterPreference>(),
);

export const officialRatingPreferenceAtom =
  atomWithStorage<MultiFilterPreference>(
    "officialRatingPreference",
    defaultMultiFilterPreference,
    mmkvStorage<MultiFilterPreference>(),
  );

export const yearPreferenceAtom = atomWithStorage<MultiFilterPreference>(
  "yearPreference",
  defaultMultiFilterPreference,
  mmkvStorage<MultiFilterPreference>(),
);

export const tagPreferenceAtom = atomWithStorage<MultiFilterPreference>(
  "tagPreference",
  defaultMultiFilterPreference,
  mmkvStorage<MultiFilterPreference>(),
);

export const audioLanguagePreferenceAtom =
  atomWithStorage<MultiFilterPreference>(
    "audioLanguagePreference",
    defaultMultiFilterPreference,
    mmkvStorage<MultiFilterPreference>(),
  );

export const subtitleLanguagePreferenceAtom =
  atomWithStorage<MultiFilterPreference>(
    "subtitleLanguagePreference",
    defaultMultiFilterPreference,
    mmkvStorage<MultiFilterPreference>(),
  );

export const getSortByPreference = (
  libraryId: string,
  preferences: SortPreference,
) => {
  return preferences?.[libraryId] || null;
};

export const getSortOrderPreference = (
  libraryId: string,
  preferences: SortOrderPreference,
) => {
  return preferences?.[libraryId] || null;
};

export const getFilterByPreference = (
  libraryId: string,
  preferences: FilterPreference,
) => {
  return preferences?.[libraryId] || null;
};

export const getMultiFilterPreference = (
  libraryId: string,
  preferences: MultiFilterPreference,
) => preferences?.[libraryId] ?? [];
