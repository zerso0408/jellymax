import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useCallback, useRef, useState } from "react";
import { writeErrorLog } from "@/utils/log";

/**
 * One suggestion at a time out of a batch. Past the last one the next batch
 * is asked for; when none comes it starts over with those it has.
 */
export const useSuggestionDeck = (
  first: BaseItemDto[],
  fetchMore: () => Promise<BaseItemDto[]>,
) => {
  const [deck, setDeck] = useState({ titles: first, index: 0 });
  const [isLoading, setIsLoading] = useState(false);
  const loading = useRef(false);

  const next = useCallback(async () => {
    if (loading.current) return;
    if (deck.index + 1 < deck.titles.length) {
      setDeck({ ...deck, index: deck.index + 1 });
      return;
    }
    loading.current = true;
    setIsLoading(true);
    const shown = deck.titles[deck.index]?.Id;
    let titles: BaseItemDto[] = [];
    try {
      titles = (await fetchMore()).filter(({ Id }) => Id !== shown);
    } catch (error) {
      writeErrorLog("More suggestions failed to load", error);
    } finally {
      loading.current = false;
      setIsLoading(false);
    }
    setDeck({ titles: titles.length > 0 ? titles : deck.titles, index: 0 });
  }, [deck, fetchMore]);

  return {
    item: deck.titles[deck.index] as BaseItemDto | undefined,
    /** A list of one title has no other to suggest. */
    hasNext: first.length > 1,
    next,
    isLoading,
  };
};
