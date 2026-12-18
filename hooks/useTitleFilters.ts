import type { LibraryApiGetItemsRequest } from "@jellyfin/sdk/lib/generated-client/api/library-api";
import type { BaseItemKind } from "@jellyfin/sdk/lib/generated-client/models";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type FilterEntry,
  useDetailFilterEntries,
} from "@/hooks/useDetailFilterEntries";
import { useSavedFilters } from "@/hooks/useSavedFilters";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import {
  type FilterByOption,
  type SortByOption,
  type SortOption,
  SortOrderOption,
  useFilterOptions,
} from "@/utils/atoms/filters";
import {
  getLanguageFilterLabel,
  withSelectedLanguages,
} from "@/utils/jellyfin/languageFilters";
import {
  type DetailFilters,
  detailFilterQuery,
  detailFiltersKey,
} from "@/utils/library/detailFilters";
import type { FilterPicks } from "@/utils/library/savedFilters";
import { fetchTitleFilterChoices } from "@/utils/library/titleFilterChoices";

/** The filters whose choices the server lists, or that are the same anywhere. */
type PlainFilterKey =
  | "kind"
  | "genres"
  | "years"
  | "tags"
  | "officialRatings"
  | "filterBy";

interface TitleFilterSelection {
  plain: Partial<Record<PlainFilterKey, string[]>>;
  details: DetailFilters;
  /** Unset is the order the list opens in. */
  sortBy?: SortByOption;
  sortOrder?: SortOrderOption;
}

const NOTHING: TitleFilterSelection = { plain: {}, details: {} };

interface Options {
  /** The list: its choices and its request are cached under it. */
  id: string;
  /** Where the titles live; every library without it. */
  parentId?: string;
  kinds: BaseItemKind[];
  /** The plain filters this list offers, in their order. */
  offers: readonly PlainFilterKey[];
  sortOptions: SortOption[];
  defaultSortBy: SortByOption;
  enabled?: boolean;
}

/**
 * The filters and the sort of a list that is no library: a genre, a studio, a
 * collection, the favorites. They last as long as the page does, where a
 * library remembers its own. The phone draws them with TitleFilterHeader and
 * the TV with TVTitleFilterToolbar; the page adds `request` to its own.
 */
export const useTitleFilters = ({
  id,
  parentId,
  kinds,
  offers,
  sortOptions,
  defaultSortBy,
  enabled = true,
}: Options) => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const filterByOptions = useFilterOptions();
  const [selection, setSelection] = useState<TitleFilterSelection>(NOTHING);
  const { plain, details } = selection;
  const kindsKey = kinds.join(",");
  const offersKey = offers.join(",");

  const { data: choices } = useQuery({
    queryKey: ["filters", "titles", id, parentId, kindsKey, user?.Id],
    queryFn: () =>
      api
        ? fetchTitleFilterChoices(api, { userId: user?.Id, parentId, kinds })
        : null,
    enabled: enabled && !!api && !!user?.Id && kinds.length > 0,
  });

  const setDetails = useCallback(
    (update: (previous: DetailFilters) => DetailFilters) =>
      setSelection((previous) => ({
        ...previous,
        details: update(previous.details),
      })),
    [],
  );
  const detailEntries = useDetailFilterEntries({
    kinds,
    studiosOf: enabled ? parentId : undefined,
    details,
    setDetails,
  });

  const entries = useMemo((): FilterEntry[] => {
    const same = (values: (string | number)[] | null | undefined) =>
      (values ?? []).map((value) => ({
        value: String(value),
        label: String(value),
      }));
    const all: Record<
      PlainFilterKey,
      Pick<FilterEntry, "title" | "options" | "multiple">
    > = {
      kind: {
        title: t("library.filters.kind"),
        options: [
          { value: "Movie", label: t("search.filters.movies") },
          { value: "Series", label: t("search.filters.series") },
        ],
        multiple: false,
      },
      genres: {
        title: t("library.filters.genres"),
        options: same(choices?.Genres),
        multiple: true,
      },
      years: {
        title: t("library.filters.years"),
        options: same(choices?.Years),
        multiple: true,
      },
      tags: {
        title: t("library.filters.tags"),
        options: same(choices?.Tags),
        multiple: true,
      },
      officialRatings: {
        title: t("library.filters.official_ratings"),
        options: same(choices?.OfficialRatings),
        multiple: true,
      },
      filterBy: {
        title: t("library.filters.filter_by"),
        options: filterByOptions.map(({ key, value }) => ({
          value: key,
          label: value,
        })),
        multiple: false,
      },
    };
    const entry = (key: PlainFilterKey): FilterEntry => {
      const selected = plain[key] ?? [];
      return {
        key,
        ...all[key],
        options: withSelectedLanguages(all[key].options, selected),
        selected,
        // An updater, since a sheet keeps the setter it was opened with.
        set: (values) =>
          setSelection((previous) => ({
            ...previous,
            plain: { ...previous.plain, [key]: values },
          })),
      };
    };
    const offered = offersKey
      ? (offersKey.split(",") as PlainFilterKey[]).map(entry)
      : [];
    // What narrows the most comes first, the watched state last.
    return [
      ...offered.filter(({ key }) => key !== "filterBy"),
      ...detailEntries,
      ...offered.filter(({ key }) => key === "filterBy"),
    ].filter(({ options }) => options.length > 0);
  }, [t, choices, filterByOptions, plain, offersKey, detailEntries]);

  const sortBy = selection.sortBy ?? defaultSortBy;
  const sortOrder = selection.sortOrder ?? SortOrderOption.Ascending;

  // Identifies the list on screen, for its query key and its place on screen.
  const key = [
    ...Object.entries(plain)
      .filter(([, values]) => values?.length)
      .map(([name, values]) => `${name}=${[...values].sort().join(",")}`)
      .sort(),
    detailFiltersKey(details),
    sortBy,
    sortOrder,
  ].join("|");

  const request = useMemo(
    (): Partial<LibraryApiGetItemsRequest> => ({
      ...(plain.kind?.length
        ? { includeItemTypes: plain.kind as BaseItemKind[] }
        : {}),
      genres: plain.genres ?? [],
      tags: plain.tags ?? [],
      officialRatings: plain.officialRatings ?? [],
      filters: (plain.filterBy ?? []) as FilterByOption[],
      ...detailFilterQuery(details, plain.years ?? []),
    }),
    [plain, details],
  );

  const apply = useCallback(
    ({
      kind,
      genres,
      years,
      tags,
      officialRatings,
      filterBy,
      audioLanguages: _audio,
      subtitleLanguages: _subtitles,
      ...details
    }: FilterPicks) =>
      setSelection((previous) => ({
        ...previous,
        plain: { kind, genres, years, tags, officialRatings, filterBy },
        details,
      })),
    [],
  );
  const saved = useSavedFilters({
    offered: entries.map(({ key }) => key),
    picks: { ...plain, ...details },
    labels: entries.flatMap((entry) =>
      entry.selected.map((value) =>
        getLanguageFilterLabel(entry.options, value),
      ),
    ),
    apply,
  });

  return {
    entries,
    request,
    /** The picks the request cannot carry are among these: see fetchTitles. */
    details,
    saved,
    key,
    sort: {
      options: sortOptions,
      sortBy: [sortBy],
      setSortBy: ([picked]: SortByOption[]) =>
        setSelection((previous) => ({ ...previous, sortBy: picked })),
      sortOrder: [sortOrder],
      setSortOrder: ([picked]: SortOrderOption[]) =>
        setSelection((previous) => ({ ...previous, sortOrder: picked })),
    },
    hasFilters: entries.some(({ selected }) => selected.length > 0),
    /** Anything at all differs from how the list opened. */
    isTouched: selection !== NOTHING,
    reset: () => setSelection(NOTHING),
  };
};

export type TitleFilters = ReturnType<typeof useTitleFilters>;

/**
 * What the filter bars read of a list's filters. Seerr's lists have them too,
 * over other choices and without saved ones (useSeerrTitleFilters).
 */
export type ListFilters = Pick<
  TitleFilters,
  "entries" | "key" | "hasFilters" | "reset" | "sort"
> & { saved?: TitleFilters["saved"] };
