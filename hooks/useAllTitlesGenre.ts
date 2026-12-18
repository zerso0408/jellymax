import { useTranslation } from "react-i18next";
import { SEERR_ALL_TITLES_ID } from "@/constants/Seerr";
import { DiscoverSliderType, type GenreSliderItem } from "@/utils/seerr/types";

/** A tile of a genres row: a genre, or the one that stands for all of them. */
export type GenreTileItem = Pick<GenreSliderItem, "name"> & {
  id: number | string;
  backdrops?: GenreSliderItem["backdrops"];
};

/** The tile ahead of the genres: every film or series, there to be filtered. */
export const useAllTitlesGenre = (
  type: DiscoverSliderType,
  genres?: GenreSliderItem[],
): GenreTileItem => {
  const { t } = useTranslation();
  return {
    id: SEERR_ALL_TITLES_ID,
    name:
      type === DiscoverSliderType.MOVIE_GENRES
        ? t("seerr.filters.all_movies")
        : t("seerr.filters.all_series"),
    // Seerr has no picture for it. The last genre's second one is far from the
    // tile it belongs to, and not the picture shown there.
    backdrops: genres?.at(-1)?.backdrops?.slice(1),
  };
};
