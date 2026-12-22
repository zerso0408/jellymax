import { WEB_LIBRARY_POSTER_WIDTH } from "@/constants/LibraryOverview";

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
 * Columns of the grid beside the web's library sidebar. A desktop window goes
 * far wider than a tablet, so the posters keep their size and the columns grow.
 */
export const panePosterColumns = (paneWidth: number): number =>
  Math.max(3, Math.floor(paneWidth / WEB_LIBRARY_POSTER_WIDTH));
