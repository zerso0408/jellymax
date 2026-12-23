import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerVersion } from "@/hooks/useServerVersion";
import {
  type AlphabetJumpParams,
  alphabetBeforeParams,
  type ListWindow,
  letterOfTitle,
  nextWindow,
  previousWindow,
} from "@/utils/jellyfin/alphabetJump";
import { supportsNameBounds } from "@/utils/jellyfin/serverVersion";

/** One stretch of a list sorted by name, and how long the whole list is. */
export type LetterPage = { items: BaseItemDto[]; total: number };

interface Options {
  /** The list's own key; the jump is added to it. */
  queryKey: readonly unknown[];
  /** Loads a stretch, cut at a name when `bounds` are given. */
  fetchPage: (
    window: ListWindow,
    bounds?: AlphabetJumpParams,
  ) => Promise<LetterPage>;
  enabled: boolean;
  pageSize: number;
}

/**
 * A single-column list sorted by name A to Z, paged, that can open at a
 * letter: the library grid's jump (`[libraryId].tsx`) for the music lists.
 * A jump loads from the letter's first title on, and what sorts ahead of it
 * comes in as the list is scrolled back up.
 */
export const useLetterJumpPages = ({
  queryKey,
  fetchPage,
  enabled,
  pageSize,
}: Options) => {
  const serverVersion = useServerVersion();
  const canJump = supportsNameBounds(serverVersion);
  // `serial` tells one jump from the next, the same letter again included:
  // that is the way back to its first title.
  const [jump, setJump] = useState<{
    letter: string;
    serial: number;
    offset: number;
  } | null>(null);
  const start = jump?.offset ?? 0;

  const query = useInfiniteQuery({
    queryKey: [...queryKey, jump?.serial ?? 0, start],
    queryFn: ({ pageParam }: { pageParam: ListWindow }) => fetchPage(pageParam),
    initialPageParam: { start, limit: pageSize } as ListWindow,
    getNextPageParam: (last, _pages, lastParam: ListWindow) =>
      nextWindow(lastParam, last.items.length, last.total, pageSize),
    getPreviousPageParam: (_first, _pages, firstParam: ListWindow) =>
      previousWindow(firstParam.start, 1, pageSize),
    // The list on screen stays until the letter's page lands.
    placeholderData: jump ? keepPreviousData : undefined,
    enabled,
  });

  // A jump's list starts at the letter, at the top of the list view, where
  // a scroll up has nowhere to go and the start is never "reached": the page
  // ahead of the letter is loaded at once, the list holding its place.
  const { hasPreviousPage, isFetchingPreviousPage, fetchPreviousPage } = query;
  const pageCount = query.data?.pages.length ?? 0;
  useEffect(() => {
    if (jump && pageCount === 1 && hasPreviousPage && !isFetchingPreviousPage)
      fetchPreviousPage();
  }, [
    jump,
    pageCount,
    hasPreviousPage,
    isFetchingPreviousPage,
    fetchPreviousPage,
  ]);

  const items = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data],
  );

  // The rail marks the letter of the first row on screen. After a jump it
  // keeps the letter until the list is scrolled by hand: the page loaded
  // ahead of it showed for a moment and marked the letter before.
  const [visibleLetter, setVisibleLetter] = useState<string | null>(null);
  const userScrolled = useRef(false);

  const jumpTo = useCallback(
    async (letter: string) => {
      const before = alphabetBeforeParams(letter, false);
      // How many titles sort ahead of the letter is where it stands.
      const offset = before
        ? (await fetchPage({ start: 0, limit: 1 }, before)).total
        : 0;
      userScrolled.current = false;
      setVisibleLetter(null);
      setJump((previous) => ({
        letter,
        serial: (previous?.serial ?? 0) + 1,
        offset,
      }));
    },
    [fetchPage],
  );

  const onViewableItemsChanged = useRef(
    ({
      viewableItems,
    }: {
      viewableItems: { item: BaseItemDto; index: number | null }[];
    }) => {
      const first = [...viewableItems].sort(
        (a, b) => (a.index ?? 0) - (b.index ?? 0),
      )[0]?.item;
      if (!first || !userScrolled.current) return;
      const letter = letterOfTitle(first.Name, first.SortName);
      setVisibleLetter((previous) => (previous === letter ? previous : letter));
    },
  ).current;

  return {
    ...query,
    items,
    canJump,
    jumpTo,
    /** Changes with every jump: a list keyed by it opens at its top. */
    listKey: jump?.serial ?? 0,
    activeLetter: visibleLetter ?? jump?.letter ?? null,
    onViewableItemsChanged,
    onScrollBeginDrag: () => {
      userScrolled.current = true;
    },
  };
};
