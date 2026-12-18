import { CARD_LAYOUTS } from "@/components/cards/CardData";
import {
  GENRE_TILE_WIDTH,
  SEERR_DETAIL_POSTER_WIDTH,
  SEERR_SLIDE_CARD_WIDTH,
  SEERR_SLIDE_CARD_WIDTH_LARGE,
} from "@/constants/Seerr";
import { useLargeWindow } from "@/hooks/useLargeWindow";

/**
 * How wide Seerr's posters and its genre and company cards are in a row: a
 * phone's own sizes, and in a large window the home screen's posters.
 */
export const useSeerrCardWidths = () => {
  const { isLarge, cardScale } = useLargeWindow();
  return isLarge
    ? {
        posterWidth: Math.round(CARD_LAYOUTS.portrait.cardWidth * cardScale),
        slideWidth: Math.round(SEERR_SLIDE_CARD_WIDTH_LARGE * cardScale),
        genreWidth: Math.round(SEERR_SLIDE_CARD_WIDTH_LARGE * cardScale),
      }
    : {
        posterWidth: SEERR_DETAIL_POSTER_WIDTH,
        slideWidth: SEERR_SLIDE_CARD_WIDTH,
        genreWidth: GENRE_TILE_WIDTH,
      };
};
