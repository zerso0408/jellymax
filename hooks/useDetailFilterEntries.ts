import type {
  BaseItemKind,
  NameValuePair,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getStudioApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner-native";
import { useServerVersion } from "@/hooks/useServerVersion";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import {
  type LanguageFilterOption,
  withSelectedLanguages,
} from "@/utils/jellyfin/languageFilters";
import {
  type DetailFilterKey,
  type DetailFilters,
  detailFilterChoices,
  isMultiDetailFilter,
} from "@/utils/library/detailFilters";
import { knowsHdrMovies } from "@/utils/library/localFilters";

/** One filter of a list: its name, its choices, its picks and how to set them. */
export interface FilterEntry {
  key: string;
  title: string;
  options: LanguageFilterOption[];
  selected: string[];
  set: (values: string[]) => void;
  /** Takes a set of picks; one that does not takes a single one. */
  multiple: boolean;
}

const NO_STUDIOS: NameValuePair[] = [];

/**
 * The resolution, rating, decade, status, feature and studio filters of a
 * list, ready for a phone's chips and a TV's sheet. `setDetails` takes an
 * updater: a sheet stays open across picks and keeps the setter of the render
 * that opened it.
 */
export const useDetailFilterEntries = ({
  kinds,
  studiosOf,
  details,
  setDetails,
}: {
  kinds: BaseItemKind[];
  /** The library or collection whose studios are offered; none without it. */
  studiosOf?: string;
  details: DetailFilters;
  setDetails: (update: (previous: DetailFilters) => DetailFilters) => void;
}): FilterEntry[] => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const queryClient = useQueryClient();
  const serverVersion = useServerVersion();
  const kindsKey = kinds.join(",");

  const studioKinds = kinds.filter(
    (kind) => kind === "Movie" || kind === "Series",
  );
  const { data: studios = NO_STUDIOS } = useQuery({
    queryKey: ["filters", "Studios", studiosOf, kindsKey, user?.Id],
    queryFn: async (): Promise<NameValuePair[]> => {
      if (!api) return NO_STUDIOS;
      const response = await getStudioApi(api).getStudios({
        userId: user?.Id,
        parentId: studiosOf,
        includeItemTypes: studioKinds,
        enableImages: false,
        enableUserData: false,
        enableTotalRecordCount: false,
      });
      // Only the names: the answer is kept, and a library has hundreds.
      return (response.data.Items ?? []).map(({ Name }) => ({
        Name,
        Value: Name,
      }));
    },
    enabled: !!api && !!user?.Id && !!studiosOf && studioKinds.length > 0,
  });

  // The first time takes seconds, where every other filter is instant. Told
  // from the picks, so that a saved filter says it too.
  const hasRange = !!details.dynamicRange?.length;
  useEffect(() => {
    if (hasRange && !knowsHdrMovies(queryClient, user?.Id)) {
      toast(t("library.filters.dynamic_range_first_time"), {
        id: "hdr-first-time",
      });
    }
  }, [hasRange, queryClient, user?.Id, t]);

  return useMemo(() => {
    const titles: Record<DetailFilterKey, string> = {
      resolution: t("library.filters.resolution"),
      // A series has no file to tell it by, and a list with both says so.
      dynamicRange: kindsKey.includes("Series")
        ? t("library.filters.dynamic_range_movies")
        : t("library.filters.dynamic_range"),
      runtime: t("library.filters.runtime"),
      minRating: t("library.filters.min_rating"),
      decades: t("library.filters.decades"),
      seriesStatus: t("library.filters.series_status"),
      features: t("library.filters.features"),
      studios: t("library.filters.studios"),
    };
    // Whole keys, so the catalogue check sees each one used.
    const names: Record<string, string> = {
      "4k": t("library.filter_options.resolution_4k"),
      "1080p": t("library.filter_options.resolution_1080p"),
      "720p": t("library.filter_options.resolution_720p"),
      hd: t("library.filter_options.resolution_hd"),
      sd: t("library.filter_options.resolution_sd"),
      hdr: t("library.filter_options.hdr"),
      dv: t("library.filter_options.dolby_vision"),
      hdr10plus: t("library.filter_options.hdr10_plus"),
      Continuing: t("library.filter_options.continuing"),
      Ended: t("library.filter_options.ended"),
      Unreleased: t("library.filter_options.unreleased"),
      subtitles: t("library.filter_options.subtitles"),
      trailer: t("library.filter_options.trailer"),
      extras: t("library.filter_options.extras"),
      "3d": t("library.filter_options.three_d"),
    };
    const label = (key: DetailFilterKey, value: string): string => {
      if (key === "decades")
        return t("library.filters.decade", { decade: value });
      if (key === "minRating")
        return t("library.filters.rating_from", { rating: value });
      if (key === "runtime") {
        const [bound, minutes] = value.split(":");
        return bound === "over"
          ? t("library.filters.runtime_over", { minutes })
          : t("library.filters.runtime_under", { minutes });
      }
      return names[value] ?? value;
    };
    const entry = (
      key: DetailFilterKey,
      options: LanguageFilterOption[],
    ): FilterEntry => {
      const selected = details[key] ?? [];
      return {
        key,
        title: titles[key],
        // A saved studio the server no longer lists still filters, so it
        // stays among the choices, where it can be taken back.
        options: withSelectedLanguages(options, selected),
        selected,
        set: (values) =>
          setDetails((previous) => ({ ...previous, [key]: values })),
        multiple: isMultiDetailFilter(key),
      };
    };

    const entries = detailFilterChoices(
      kindsKey ? (kindsKey.split(",") as BaseItemKind[]) : [],
      serverVersion,
    ).map(({ key, values }) =>
      entry(
        key,
        values.map((value) => ({ value, label: label(key, value) })),
      ),
    );
    const studioEntry = entry(
      "studios",
      studios.flatMap(({ Name }) =>
        Name ? [{ value: Name, label: Name }] : [],
      ),
    );
    return studioEntry.options.length > 0 ? [...entries, studioEntry] : entries;
  }, [t, kindsKey, serverVersion, studios, details, setDetails]);
};
