import type {
  BaseItemDto,
  DayOfWeek,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useSeerr } from "@/hooks/useSeerr";
import { apiAtom, userAtom } from "@/utils/atoms/api";

/** How long a series' next episode, as Seerr has it from TMDB, is kept. */
const NEXT_EPISODE_STALE_TIME = 6 * 60 * 60 * 1000;

/** The next episode of a series still to air, as TMDB knows it. */
export type NextEpisode = {
  season: number;
  episode: number;
  /** "YYYY-MM-DD", the day it airs. */
  airDate: string;
  name?: string;
};

/** How many of the most recently watched series are looked at. */
const CONTINUING_SERIES_LIMIT = 40;

const WEEKDAYS: DayOfWeek[] = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/** A series the user has started: some of it played, or played lately. */
export const isStartedSeries = (series: BaseItemDto): boolean =>
  !!series.UserData?.LastPlayedDate ||
  (series.UserData?.PlayedPercentage ?? 0) > 0 ||
  (series.UserData?.UnplayedItemCount != null &&
    (series.RecursiveItemCount ?? 0) > series.UserData.UnplayedItemCount);

/** The weekday a series airs on, in the app's language, or null. */
export const airWeekday = (
  airDays: DayOfWeek[] | null | undefined,
  locale?: string,
): string | null => {
  const day = airDays?.[0];
  const index = day ? WEEKDAYS.indexOf(day) : -1;
  if (index < 0) return null;
  // 2023-01-01 was a Sunday.
  return new Date(Date.UTC(2023, 0, 1 + index)).toLocaleDateString(locale, {
    weekday: "long",
    timeZone: "UTC",
  });
};

/**
 * The series of a library still on the air that the user is watching, last
 * watched first. `/Shows/Upcoming` only knows episodes the server already
 * lists, which is often none; these say what to wait for regardless.
 */
export const useContinuingSeries = (parentId?: string) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  return useQuery({
    queryKey: ["continuing-series", user?.Id, parentId ?? null],
    queryFn: async () => {
      const { data } = await getLibraryApi(api!).getItems({
        userId: user?.Id,
        parentId,
        recursive: true,
        includeItemTypes: ["Series"],
        seriesStatus: ["Continuing"],
        sortBy: ["DatePlayed"],
        sortOrder: ["Descending"],
        fields: ["AirTime", "RecursiveItemCount", "ProviderIds"],
        enableImageTypes: ["Primary", "Backdrop", "Thumb"],
        imageTypeLimit: 1,
        limit: CONTINUING_SERIES_LIMIT,
      });
      return (data.Items ?? []).filter(isStartedSeries);
    },
    enabled: !!api && !!user?.Id,
    staleTime: 60 * 1000,
  });
};

/**
 * The next episode of each series, by its Jellyfin id, where Seerr is set up
 * and TMDB knows one. Jellyfin has no episode that is yet to air.
 */
export const useNextEpisodes = (
  series: BaseItemDto[],
): Map<string, NextEpisode> => {
  const { seerrApi } = useSeerr();
  return useQueries({
    queries: series.map((item) => {
      const tmdbId = Number(item.ProviderIds?.Tmdb);
      return {
        queryKey: ["seerr", "next-episode", tmdbId],
        queryFn: async (): Promise<NextEpisode | null> => {
          const next = (await seerrApi?.tvDetails(tmdbId))?.nextEpisodeToAir;
          return next?.airDate &&
            next.seasonNumber != null &&
            next.episodeNumber != null
            ? {
                season: next.seasonNumber,
                episode: next.episodeNumber,
                airDate: next.airDate,
                name: next.name,
              }
            : null;
        },
        enabled: !!seerrApi && Number.isFinite(tmdbId) && tmdbId > 0,
        staleTime: NEXT_EPISODE_STALE_TIME,
      };
    }),
    combine: (results) => {
      const byId = new Map<string, NextEpisode>();
      results.forEach((result, index) => {
        const id = series[index]?.Id;
        if (id && result.data) byId.set(id, result.data);
      });
      return byId;
    },
  });
};

/**
 * The series with a known next episode first, soonest first; the rest keep
 * the order they were watched in.
 */
export const byNextEpisode = (
  series: BaseItemDto[],
  next: Map<string, NextEpisode>,
): BaseItemDto[] => {
  const known = series
    .filter((item) => item.Id && next.has(item.Id))
    .sort((a, b) =>
      next.get(a.Id!)!.airDate.localeCompare(next.get(b.Id!)!.airDate),
    );
  return [...known, ...series.filter((item) => !item.Id || !next.has(item.Id))];
};

/**
 * Whole days from today to `airDate`, a day ("YYYY-MM-DD"): 0 is today, 1 is
 * tomorrow. Hermes has no Intl.RelativeTimeFormat, so the words come from the
 * catalogues.
 */
export const daysUntil = (airDate: string, now: Date): number => {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((Date.parse(airDate) - today) / 86_400_000);
};
