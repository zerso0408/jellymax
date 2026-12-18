import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { SEERR_HERO_BACKDROP_SIZE, SEERR_HERO_ITEMS } from "@/constants/Seerr";
import { Endpoints, useSeerr } from "@/hooks/useSeerr";
import type { QuickRequestTitle } from "@/hooks/useSeerrQuickRequest";
import type { HeroCarouselItem } from "@/modules";
import { canRequest } from "@/utils/seerr/requests";
import type { MovieResult, TvResult } from "@/utils/seerr/types";
import { MediaType } from "@/utils/seerr/types";

/**
 * Today's trending titles for Discover's hero, on every device: as the slides
 * draw them (`items`), and by a slide's id as a request or its page needs them
 * (`titles`).
 */
export const useDiscoverHeroTitles = () => {
  const { t } = useTranslation();
  const {
    seerrApi,
    seerrUser,
    isSeerrMovieOrTvResult,
    getTitle,
    getYear,
    getMediaType,
  } = useSeerr();

  const { data: results, isLoading } = useQuery({
    queryKey: ["seerr", "discover", "hero", "titles"],
    queryFn: async () => {
      const page = await seerrApi?.discover(Endpoints.DISCOVER_TRENDING, {
        page: 1,
      });
      return ((page?.results ?? []) as (MovieResult | TvResult)[])
        .filter(
          (result) => isSeerrMovieOrTvResult(result) && !!result.backdropPath,
        )
        .slice(0, SEERR_HERO_ITEMS);
    },
    enabled: !!seerrApi,
  });

  // By media type too: a film and a series can share a TMDB id.
  const titles = useMemo(
    () =>
      new Map<string, QuickRequestTitle>(
        (results ?? []).map((item) => [
          `${item.mediaType}-${item.id}`,
          {
            item,
            title: getTitle(item) ?? "",
            year: getYear(item),
            posterSrc:
              seerrApi?.imageProxy(item.posterPath, "w300_and_h450_face") ?? "",
            mediaType: getMediaType(item),
            canRequest: !!seerrUser && canRequest(item, seerrUser.permissions),
          },
        ]),
      ),
    [results, seerrApi, seerrUser, getTitle, getYear, getMediaType],
  );

  const items = useMemo(
    () =>
      [...titles].map(
        ([id, { item, title, year, mediaType }]): HeroCarouselItem => ({
          id,
          title,
          overview: item.overview ?? "",
          label: t("search.trending_now"),
          labelIcon: "sparkles",
          backdropUrl: seerrApi?.imageProxy(
            item.backdropPath,
            SEERR_HERO_BACKDROP_SIZE,
          ),
          badges: [
            ...(year ? [String(year)] : []),
            mediaType === MediaType.TV
              ? t("search.type_series")
              : t("search.type_movie"),
          ],
          communityRating: item.voteAverage,
        }),
      ),
    [titles, seerrApi, t],
  );

  return { titles, items, isLoading };
};
