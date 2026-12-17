import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import {
  BOOK_FINISHED_SHARE,
  BOOK_PROGRESS_KEY,
  BOOK_TICKS_PER_PAGE,
  BOOK_TICKS_PER_SHARE,
} from "@/constants/Books";
import { storage } from "@/utils/mmkv";

/**
 * A reader's place in a book, on the device and on the server.
 *
 * The device keeps the exact place (an EPUB's chapter and how far into it).
 * The server keeps what jellyfin-web keeps, so the two resume each other: the
 * share read for an EPUB, the 0-based page for a PDF or a comic, both in
 * `PlaybackPositionTicks` (constants/Books.ts).
 */

export type BookPosition =
  | {
      kind: "pages";
      /** 0-based. */
      page: number;
      pageCount: number;
    }
  | {
      kind: "epub";
      /** Index into the spine. */
      chapter: number;
      /** How far into the chapter, 0..1. */
      chapterShare: number;
    };

export interface LocalBookProgress {
  itemId: string;
  position: BookPosition;
  /** The share of the whole book read, 0..1, for lists and the server. */
  share: number;
  updatedAt: number;
}

const clamp01 = (value: number) =>
  Number.isFinite(value) ? Math.min(Math.max(value, 0), 1) : 0;

// ---------------------------------------------------------------- shares

/** The share of a paged book read once `page` is on screen. */
export const pagesShare = (page: number, pageCount: number) =>
  pageCount > 0 ? clamp01((page + 1) / pageCount) : 0;

/**
 * The share of an EPUB read, each chapter weighed by its size: a long
 * chapter is more of the book than a title page.
 */
export const epubShare = (
  chapter: number,
  chapterShare: number,
  chapterWeights: readonly number[],
): number => {
  const total = chapterWeights.reduce((sum, weight) => sum + weight, 0);
  if (total <= 0 || chapterWeights.length === 0) return 0;
  const index = Math.min(Math.max(chapter, 0), chapterWeights.length - 1);
  let before = 0;
  for (let i = 0; i < index; i++) before += chapterWeights[i];
  return clamp01(
    (before + clamp01(chapterShare) * chapterWeights[index]) / total,
  );
};

/** The chapter and the place in it a share of the whole book falls on. */
export const epubPositionFromShare = (
  share: number,
  chapterWeights: readonly number[],
): { chapter: number; chapterShare: number } => {
  const total = chapterWeights.reduce((sum, weight) => sum + weight, 0);
  if (total <= 0 || chapterWeights.length === 0) {
    return { chapter: 0, chapterShare: 0 };
  }
  const target = clamp01(share) * total;
  let start = 0;
  for (let i = 0; i < chapterWeights.length; i++) {
    const end = start + chapterWeights[i];
    if (target < end || i === chapterWeights.length - 1) {
      const weight = chapterWeights[i];
      return {
        chapter: i,
        chapterShare: weight > 0 ? clamp01((target - start) / weight) : 0,
      };
    }
    start = end;
  }
  return { chapter: 0, chapterShare: 0 };
};

export const positionShare = (
  position: BookPosition,
  chapterWeights: readonly number[] = [],
) =>
  position.kind === "pages"
    ? pagesShare(position.page, position.pageCount)
    : epubShare(position.chapter, position.chapterShare, chapterWeights);

export const isFinishedShare = (share: number) => share >= BOOK_FINISHED_SHARE;

// ---------------------------------------------------------------- ticks

/** What jellyfin-web would store for this place. */
export const positionToTicks = (
  position: BookPosition,
  share: number,
): number =>
  position.kind === "pages"
    ? Math.max(0, Math.round(position.page)) * BOOK_TICKS_PER_PAGE
    : Math.round(clamp01(share) * BOOK_TICKS_PER_SHARE);

/** The 0-based page a paged book's server position names. */
export const pageFromTicks = (ticks: number | null | undefined): number =>
  ticks && ticks > 0 ? Math.round(ticks / BOOK_TICKS_PER_PAGE) : 0;

/** The share an EPUB's server position names. */
export const shareFromTicks = (ticks: number | null | undefined): number =>
  ticks && ticks > 0 ? clamp01(ticks / BOOK_TICKS_PER_SHARE) : 0;

// ---------------------------------------------------------------- resume

/**
 * Where to open a book: the device's place unless the server holds a later
 * one, set by jellyfin-web or another device since. With neither, the start.
 */
export const resumePoint = ({
  kind,
  local,
  userData,
}: {
  kind: "epub" | "pages";
  local: LocalBookProgress | null;
  userData: BaseItemDto["UserData"] | null | undefined;
}):
  | { from: "local"; position: BookPosition }
  | { from: "server"; page: number }
  | { from: "server"; share: number }
  | { from: "start" } => {
  const ticks = userData?.PlaybackPositionTicks ?? 0;
  const serverAt = userData?.LastPlayedDate
    ? Date.parse(userData.LastPlayedDate)
    : Number.NaN;
  const localUsable = local && local.position.kind === kind;
  const serverNewer =
    ticks > 0 &&
    Number.isFinite(serverAt) &&
    (!localUsable || serverAt > local.updatedAt);

  if (localUsable && !serverNewer) {
    return { from: "local", position: local.position };
  }
  if (ticks > 0) {
    return kind === "pages"
      ? { from: "server", page: pageFromTicks(ticks) }
      : { from: "server", share: shareFromTicks(ticks) };
  }
  return { from: "start" };
};

/**
 * The share read to show on a card: the device's own when it has one, else
 * what the server can tell. A page count is not on the server, so a paged
 * book read elsewhere only shows as started.
 */
export const displayShare = (
  local: LocalBookProgress | null,
  item: Pick<BaseItemDto, "UserData">,
  kind: "epub" | "pages",
): number | null => {
  if (item.UserData?.Played) return 1;
  if (local) return local.share;
  const ticks = item.UserData?.PlaybackPositionTicks ?? 0;
  if (ticks <= 0) return null;
  return kind === "epub" ? shareFromTicks(ticks) : null;
};

// ---------------------------------------------------------------- storage

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const isPosition = (value: unknown): value is BookPosition =>
  isRecord(value) &&
  ((value.kind === "pages" &&
    typeof value.page === "number" &&
    typeof value.pageCount === "number") ||
    (value.kind === "epub" &&
      typeof value.chapter === "number" &&
      typeof value.chapterShare === "number"));

const isProgress = (value: unknown): value is LocalBookProgress =>
  isRecord(value) &&
  typeof value.itemId === "string" &&
  typeof value.share === "number" &&
  typeof value.updatedAt === "number" &&
  isPosition(value.position);

const readAll = (): Record<string, unknown> => {
  try {
    const raw = storage.getString(BOOK_PROGRESS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

/** The account a record belongs to (`serverId:userId`), null signed out. */
export const bookAccountKey = (
  user?: { Id?: string | null; ServerId?: string | null } | null,
): string | null => (user?.Id ? `${user.ServerId ?? ""}:${user.Id}` : null);

export const getBookProgress = (
  account: string | null,
  itemId: string,
): LocalBookProgress | null => {
  if (!account) return null;
  const mine = readAll()[account];
  if (!isRecord(mine)) return null;
  const progress = mine[itemId];
  return isProgress(progress) ? progress : null;
};

export const setBookProgress = (
  account: string | null,
  progress: LocalBookProgress,
) => {
  if (!account) return;
  const all = readAll();
  const mine = isRecord(all[account]) ? all[account] : {};
  all[account] = { ...mine, [progress.itemId]: progress };
  try {
    storage.set(BOOK_PROGRESS_KEY, JSON.stringify(all));
  } catch {
    // A full store loses this save; the next page turn tries again.
  }
};

export const clearBookProgress = (account: string | null, itemId: string) => {
  if (!account) return;
  const all = readAll();
  const mine = all[account];
  if (!isRecord(mine) || !(itemId in mine)) return;
  const { [itemId]: _removed, ...rest } = mine;
  all[account] = rest;
  try {
    storage.set(BOOK_PROGRESS_KEY, JSON.stringify(all));
  } catch {
    // Kept: the book then resumes where it was, which is harmless.
  }
};
