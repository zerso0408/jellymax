import { CARD_LAYOUTS } from "./CardData";

/**
 * Columns of a poster grid on a phone or a tablet, from the window's width. The
 * library, collection and watchlist pages share it, so each picks a new count
 * when the window changes (a rotation, split view). TV lays its grids out
 * itself.
 */
export const posterGridColumns = (windowWidth: number): number => {
  if (windowWidth < 300) return 2;
  if (windowWidth < 500) return 3;
  if (windowWidth < 800) return 5;
  if (windowWidth < 1000) return 6;
  if (windowWidth < 1500) return 7;
  return 6;
};

/**
 * Columns of the grid beside the sidebar (a wide iPad, a browser or desktop
 * window): as many as fit posters about the size of the rows on the library's
 * Recommended page, which grow with the window by `cardScale`
 * (useLargeWindow). A desktop window goes far wider than a tablet, so the
 * columns grow rather than the posters.
 */
export const panePosterColumns = (
  paneWidth: number,
  cardScale: number,
): number => {
  const { cardWidth, spacing, contentInset } = CARD_LAYOUTS.portrait;
  const available = paneWidth - contentInset * 2;
  return Math.max(
    3,
    Math.round((available + spacing) / (cardWidth * cardScale + spacing)),
  );
};
