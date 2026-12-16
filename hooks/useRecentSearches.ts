import { useAtomValue } from "jotai";
import { useCallback, useEffect, useState } from "react";
import {
  RECENT_SEARCH_SETTLE_MS,
  RECENT_SEARCHES_LIMIT,
  RECENT_SEARCHES_STORAGE_PREFIX,
} from "@/constants/Search";
import { userAtom } from "@/utils/atoms/api";
import { storage } from "@/utils/mmkv";
import { withRecentSearch } from "@/utils/searchResults";

/**
 * The user's own recent searches, kept on the device per Jellyfin user, so a
 * shared device does not show one profile's searches to another.
 *
 * `settled` is the search on screen and whether it found anything: once it
 * has stood for RECENT_SEARCH_SETTLE_MS with results, it is kept.
 */
export const useRecentSearches = (settled?: {
  query: string;
  found: boolean;
}) => {
  const user = useAtomValue(userAtom);
  const key = user?.Id ? `${RECENT_SEARCHES_STORAGE_PREFIX}${user.Id}` : null;
  const [recent, setRecent] = useState<string[]>(() =>
    key ? (storage.get<string[]>(key) ?? []) : [],
  );

  // Another profile, another list.
  useEffect(() => {
    setRecent(key ? (storage.get<string[]>(key) ?? []) : []);
  }, [key]);

  const save = useCallback(
    (next: string[]) => {
      setRecent(next);
      if (key) storage.setAny(key, next.length > 0 ? next : undefined);
    },
    [key],
  );

  const add = useCallback(
    (query: string) => {
      const current = key ? (storage.get<string[]>(key) ?? []) : [];
      save(withRecentSearch(current, query, RECENT_SEARCHES_LIMIT));
    },
    [key, save],
  );

  const clear = useCallback(() => save([]), [save]);

  const query = settled?.query.trim() ?? "";
  const found = settled?.found ?? false;
  useEffect(() => {
    if (!query || !found) return;
    const timeout = setTimeout(() => add(query), RECENT_SEARCH_SETTLE_MS);
    return () => clearTimeout(timeout);
  }, [query, found, add]);

  return { recent, add, clear };
};
