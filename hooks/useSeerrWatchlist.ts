import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { t } from "i18next";
import { useAtomValue } from "jotai";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { toast } from "sonner-native";
import { SEERR_WATCHLIST_STALE_MS } from "@/constants/SeerrWatchlist";
import { type SeerrApi, useSeerr } from "@/hooks/useSeerr";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { useSettings } from "@/utils/atoms/settings";
import type { MovieDetails, TvDetails } from "@/utils/seerr/types";
import {
  addToSeerrWatchlist,
  fetchSeerrWatchlist,
  removeFromSeerrWatchlist,
  type SeerrWatchlistEntry,
  WATCHLIST_SHELVES,
  type WatchlistShelf,
  watchlistKey,
  watchlistShelfOf,
} from "@/utils/seerr/watchlist";

/**
 * The watchlist's cache key: "seerr" first, so signing out of Seerr clears
 * it with the rest (isSeerrQuery), and per server and user, so a switch of
 * either never shows the last one's list.
 */
export const seerrWatchlistQueryKey = (
  seerrApi: SeerrApi | undefined,
  userId: number | undefined,
) => ["seerr", "watchlist", seerrApi?.axios?.defaults.baseURL, userId] as const;

/**
 * Whether the watchlist is offered at all: Seerr is set up and signed in
 * (no client for a kids profile either), and the user has not hidden it.
 */
export const useSeerrWatchlistEnabled = () => {
  const { seerrApi } = useSeerr();
  const { settings } = useSettings();
  return Boolean(seerrApi) && !settings?.hideWatchlistsTab;
};

/** The signed-in user's Seerr watchlist, every page of it. */
export const useSeerrWatchlist = () => {
  const { seerrApi, seerrUser } = useSeerr();
  const enabled = useSeerrWatchlistEnabled();
  return useQuery({
    queryKey: seerrWatchlistQueryKey(seerrApi, seerrUser?.id),
    queryFn: () => fetchSeerrWatchlist(seerrApi!),
    enabled: enabled && Boolean(seerrApi),
    staleTime: SEERR_WATCHLIST_STALE_MS,
  });
};

/**
 * Whether one title is on the watchlist, and the toggle that changes it. The
 * bookmark flips at once and goes back with a toast if Seerr refuses.
 */
export const useSeerrWatchlistToggle = (
  entry: SeerrWatchlistEntry | undefined,
) => {
  const { seerrApi, seerrUser } = useSeerr();
  const queryClient = useQueryClient();
  const { data: entries, isLoading } = useSeerrWatchlist();
  const queryKey = seerrWatchlistQueryKey(seerrApi, seerrUser?.id);

  const key = entry ? watchlistKey(entry) : undefined;
  const onList = useMemo(
    () => Boolean(key && entries?.some((e) => watchlistKey(e) === key)),
    [entries, key],
  );

  const mutation = useMutation({
    mutationFn: async ({
      target,
      add,
    }: {
      target: SeerrWatchlistEntry;
      add: boolean;
    }) => {
      if (!seerrApi) return;
      if (add) await addToSeerrWatchlist(seerrApi, target);
      else await removeFromSeerrWatchlist(seerrApi, target);
    },
    onMutate: async ({ target, add }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous =
        queryClient.getQueryData<SeerrWatchlistEntry[]>(queryKey);
      const targetKey = watchlistKey(target);
      const without = (previous ?? []).filter(
        (e) => watchlistKey(e) !== targetKey,
      );
      queryClient.setQueryData<SeerrWatchlistEntry[]>(
        queryKey,
        add ? [target, ...without] : without,
      );
      return { previous };
    },
    onError: (_error, { add }, context) => {
      queryClient.setQueryData(queryKey, context?.previous);
      toast.error(
        add
          ? t("watchlists.toasts.add_failed")
          : t("watchlists.toasts.remove_failed"),
      );
    },
    onSuccess: (_data, { add }) => {
      toast.success(
        add ? t("watchlists.toasts.added") : t("watchlists.toasts.removed"),
      );
    },
    onSettled: (_data, _error, { target }) => {
      queryClient.invalidateQueries({ queryKey });
      // The title's details carry onUserWatchlist; the Seerr page keys them
      // by the id from its route, a string, and the watchlist page by number.
      queryClient.invalidateQueries({
        predicate: ({ queryKey: k }) =>
          k[0] === "seerr" &&
          k[1] === "detail" &&
          k[2] === target.mediaType &&
          String(k[3]) === String(target.tmdbId),
      });
    },
  });

  const toggle = useCallback(() => {
    if (!entry || mutation.isPending) return;
    mutation.mutate({ target: entry, add: !onList });
  }, [entry, mutation, onList]);

  return {
    onList,
    toggle,
    pending: mutation.isPending,
    // Until the list is in, the bookmark would claim "not on it".
    ready: Boolean(entry) && !isLoading,
  };
};

/** A title's Seerr details, the same query as Seerr's detail pages. */
const detailQuery = (
  seerrApi: SeerrApi | undefined,
  e: SeerrWatchlistEntry,
) => ({
  queryKey: ["seerr", "detail", e.mediaType, e.tmdbId],
  queryFn: async (): Promise<MovieDetails | TvDetails | undefined> =>
    e.mediaType === "movie"
      ? seerrApi?.movieDetails(e.tmdbId)
      : seerrApi?.tvDetails(e.tmdbId),
  enabled: Boolean(seerrApi),
});

// Outside the hook: a combine that keeps its identity is only run again when
// a result changes, so the shelves below are not rebuilt every render.
const detailsOf = (
  results: { data?: MovieDetails | TvDetails | undefined }[],
) => results.map((r) => r.data);

/** A watchlist title with its details, once they are in. */
export interface WatchlistTitle {
  entry: SeerrWatchlistEntry;
  details?: MovieDetails | TvDetails;
}

/**
 * Takes a title off the watchlist from outside its bookmark: the long-press
 * menu, and the clean-up of watched titles. It leaves the list at once; a
 * refusal brings it back, with a toast unless `quiet`.
 */
export const useRemoveFromSeerrWatchlist = () => {
  const { seerrApi, seerrUser } = useSeerr();
  const queryClient = useQueryClient();
  const baseURL = seerrApi?.axios?.defaults.baseURL;
  const userId = seerrUser?.id;

  return useCallback(
    async (entry: SeerrWatchlistEntry, { quiet = false } = {}) => {
      if (!seerrApi) return false;
      const queryKey = seerrWatchlistQueryKey(seerrApi, userId);
      const key = watchlistKey(entry);
      // A read already on its way answers the list from before the removal,
      // and would put the title back over the removal below.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<SeerrWatchlistEntry[]>(queryKey, (old) =>
        old?.filter((e) => watchlistKey(e) !== key),
      );
      try {
        await removeFromSeerrWatchlist(seerrApi, entry);
        if (!quiet) toast.success(t("watchlists.toasts.removed"));
        return true;
      } catch {
        if (!quiet) toast.error(t("watchlists.toasts.remove_failed"));
        return false;
      } finally {
        queryClient.invalidateQueries({ queryKey });
      }
    },
    // baseURL: a client for the same server and user is the same list.
    [seerrApi, baseURL, userId, queryClient],
  );
};

const NO_ENTRIES: SeerrWatchlistEntry[] = [];

/** The Jellyfin item a title on the watchlist has in the library, if any. */
export const jellyfinIdOf = (title: WatchlistTitle): string | undefined =>
  title.details?.mediaInfo?.jellyfinMediaId ?? undefined;

/** The shelf a title on the watchlist goes on: where Seerr says it is. */
const shelfOf = (title: WatchlistTitle): WatchlistShelf =>
  watchlistShelfOf(title.details?.mediaInfo?.status);

/**
 * Which of these Jellyfin items the user has watched: a film played, a
 * series with every episode played (Jellyfin's own Played for a series).
 */
const useWatchedJellyfinIds = (ids: string[]) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const sorted = useMemo(() => [...ids].sort(), [ids]);
  return useQuery({
    queryKey: ["seerr", "watchlist", "watched", user?.Id, sorted],
    queryFn: async () => {
      if (!api || !user?.Id || sorted.length === 0) return [];
      const { data } = await getLibraryApi(api).getItems({
        userId: user.Id,
        ids: sorted,
        enableUserData: true,
      });
      return (data.Items ?? [])
        .filter((item) => item.UserData?.Played && item.Id)
        .map((item) => item.Id!);
    },
    enabled: Boolean(api && user?.Id) && sorted.length > 0,
    staleTime: SEERR_WATCHLIST_STALE_MS,
  });
};

/**
 * The watchlist sorted onto its shelves: what can be played, what was asked
 * for, what is missing. A title whose details are still on their way waits
 * on the missing shelf, where its poster can still be opened.
 *
 * What the user has watched leaves the list by itself: it is hidden at once
 * and taken off in Seerr, quietly. A refusal brings it back on the next read,
 * and it is tried once per title while the page stays open.
 */
export const useSeerrWatchlistShelves = () => {
  const { seerrApi } = useSeerr();
  const watchlist = useSeerrWatchlist();
  const entries = watchlist.data ?? NO_ENTRIES;
  const details = useQueries({
    queries: entries.map((e) => detailQuery(seerrApi, e)),
    combine: detailsOf,
  });

  const titles = useMemo<WatchlistTitle[]>(
    () => entries.map((entry, index) => ({ entry, details: details[index] })),
    [entries, details],
  );

  const libraryIds = useMemo(
    () =>
      titles
        .filter((title) => shelfOf(title) === "available")
        .map(jellyfinIdOf)
        .filter((id): id is string => Boolean(id)),
    [titles],
  );
  const { data: watchedIds } = useWatchedJellyfinIds(libraryIds);

  const watched = useMemo(() => {
    const ids = new Set(watchedIds ?? []);
    return titles.filter((title) => {
      const id = jellyfinIdOf(title);
      return id !== undefined && ids.has(id);
    });
  }, [titles, watchedIds]);

  const remove = useRemoveFromSeerrWatchlist();
  const tried = useRef(new Set<string>());
  useEffect(() => {
    for (const { entry } of watched) {
      const key = watchlistKey(entry);
      if (tried.current.has(key)) continue;
      tried.current.add(key);
      void remove(entry, { quiet: true });
    }
  }, [watched, remove]);

  const shelves = useMemo(() => {
    const gone = new Set(watched.map(({ entry }) => watchlistKey(entry)));
    const byShelf: Record<WatchlistShelf, WatchlistTitle[]> = {
      available: [],
      requested: [],
      missing: [],
    };
    for (const title of titles) {
      if (gone.has(watchlistKey(title.entry))) continue;
      byShelf[shelfOf(title)].push(title);
    }
    return WATCHLIST_SHELVES.map((shelf) => ({
      shelf,
      titles: byShelf[shelf],
    })).filter((s) => s.titles.length > 0);
  }, [titles, watched]);

  const visibleCount = shelves.reduce((n, s) => n + s.titles.length, 0);
  return { ...watchlist, shelves, visibleCount };
};
