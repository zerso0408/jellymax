import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FILTER_DECADES,
  MIN_RATING_STEPS,
  RUNTIME_STEPS,
} from "@/constants/Filters";
import type { FilterEntry } from "@/hooks/useDetailFilterEntries";
import { Endpoints, useSeerr } from "@/hooks/useSeerr";
import type { SeerrTitlesSource } from "@/hooks/useSeerrDiscoverTitles";
import type { ListFilters } from "@/hooks/useTitleFilters";
import { SortByOption, SortOrderOption } from "@/utils/atoms/filters";
import { deviceRegion } from "@/utils/deviceLanguage";
import {
  type DiscoverFilterKey,
  type DiscoverPicks,
  discoverFilterParams,
} from "@/utils/seerr/discoverFilters";
import { genresOf } from "@/utils/seerr/sliders";
import { DiscoverSliderType } from "@/utils/seerr/types";

interface Selection {
  picks: DiscoverPicks;
  sortBy: SortByOption;
  sortOrder: SortOrderOption;
}

// Seerr's own order.
const NOTHING: Selection = {
  picks: {},
  sortBy: SortByOption.Default,
  sortOrder: SortOrderOption.Descending,
};

const A_DAY_MS = 24 * 60 * 60 * 1000;

/** Whether a list is of films; the type arrives as a string from a route. */
export const isMovieSource = ({ type }: SeerrTitlesSource): boolean =>
  [DiscoverSliderType.MOVIE_GENRES, DiscoverSliderType.STUDIOS].includes(
    Number(type),
  );

/**
 * The filters and the sort of a list in Discover, in the shape the filter
 * bars of the Jellyfin lists draw. They last as long as the page does.
 */
export const useSeerrTitleFilters = (
  source: SeerrTitlesSource,
): {
  filters: ListFilters;
  params: Record<string, string | number>;
  isTouched: boolean;
} => {
  const { t } = useTranslation();
  const { seerrApi, seerrUser } = useSeerr();
  const [selection, setSelection] = useState(NOTHING);
  const { picks, sortBy, sortOrder } = selection;
  const isMovie = isMovieSource(source);
  // Empty on an account that never set one: then where the device is.
  const region =
    seerrUser?.settings?.streamingRegion ||
    seerrUser?.settings?.discoverRegion ||
    deviceRegion();

  const { data: providers } = useQuery({
    queryKey: ["seerr", "watchProviders", isMovie, region],
    queryFn: async () =>
      (await seerrApi?.watchProviders(isMovie ? "movies" : "tv", region)) ?? [],
    enabled: !!seerrApi,
    staleTime: A_DAY_MS,
  });
  // A genre's own page is of that genre, and needs no choice of it.
  const offersGenres = source.kind !== "genre";
  const { data: genres } = useQuery({
    queryKey: ["seerr", "genreChoices", isMovie],
    queryFn: async () =>
      (await seerrApi?.getGenreSliders(
        isMovie ? Endpoints.MOVIE : Endpoints.TV,
      )) ?? [],
    select: genresOf,
    enabled: !!seerrApi && offersGenres,
    staleTime: A_DAY_MS,
  });

  const entries = useMemo((): FilterEntry[] => {
    const entry = (
      key: DiscoverFilterKey,
      title: string,
      options: FilterEntry["options"],
      multiple = false,
    ): FilterEntry => ({
      key,
      title,
      options,
      multiple,
      selected: picks[key] ?? [],
      // An updater, since a sheet keeps the setter it was opened with.
      set: (values) =>
        setSelection((previous) => ({
          ...previous,
          picks: { ...previous.picks, [key]: values },
        })),
    });
    const named = (list: { id: number; name: string }[] | undefined) =>
      (list ?? []).map(({ id, name }) => ({ value: String(id), label: name }));
    return [
      entry("genres", t("library.filters.genres"), named(genres), true),
      entry("providers", t("seerr.filters.providers"), named(providers), true),
      entry(
        "decades",
        t("library.filters.decades"),
        FILTER_DECADES.map((decade) => ({
          value: String(decade),
          label: t("library.filters.decade", { decade }),
        })),
      ),
      entry(
        "minRating",
        t("library.filters.min_rating"),
        MIN_RATING_STEPS.map((rating) => ({
          value: rating,
          label: t("library.filters.rating_from", { rating }),
        })),
      ),
      entry(
        "runtime",
        t("library.filters.runtime"),
        (isMovie ? RUNTIME_STEPS.titles : RUNTIME_STEPS.series).map((value) => {
          const [bound, minutes] = value.split(":");
          return {
            value,
            label:
              bound === "over"
                ? t("library.filters.runtime_over", { minutes })
                : t("library.filters.runtime_under", { minutes }),
          };
        }),
      ),
    ].filter(({ options }) => options.length > 0);
  }, [t, picks, genres, providers, isMovie]);

  const params =
    selection === NOTHING
      ? {}
      : discoverFilterParams({ isMovie, picks, sortBy, sortOrder, region });

  return {
    params,
    /** The list is not as Seerr opens it. */
    isTouched: selection !== NOTHING,
    filters: {
      entries,
      key: JSON.stringify(params),
      hasFilters: entries.some(({ selected }) => selected.length > 0),
      reset: () => setSelection(NOTHING),
      sort: {
        options: [
          { key: SortByOption.Default, value: t("seerr.filters.popularity") },
          {
            key: SortByOption.CommunityRating,
            value: t("library.sort_options.community_rating"),
          },
          {
            key: SortByOption.PremiereDate,
            value: t("library.sort_options.premiere_date"),
          },
        ],
        sortBy: [sortBy],
        setSortBy: ([picked]) =>
          setSelection((previous) => ({ ...previous, sortBy: picked })),
        sortOrder: [sortOrder],
        setSortOrder: ([picked]) =>
          setSelection((previous) => ({ ...previous, sortOrder: picked })),
      },
    },
  };
};
