import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useCallback, useMemo } from "react";
import { Platform } from "react-native";
import { STUDIO_PAGE_SIZE, STUDIO_TV_PAGE_SIZE } from "@/constants/Search";
import { useTitleFilters } from "@/hooks/useTitleFilters";
import { useTitleSource } from "@/hooks/useTitleSource";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { SortByOption, sortOptionsFor } from "@/utils/atoms/filters";
import {
  nextStartIndex,
  STUDIO_ITEM_TYPES,
  studioItemsRequest,
} from "@/utils/jellyfin/search";
import { fetchSuggestions, fetchTitles } from "@/utils/library/localFilters";

const STUDIO_STALE_TIME_MS = 60 * 1000;

// The studio's own name order, with the sorts any list has.
const STUDIO_SORTS = sortOptionsFor(undefined).filter(
  ({ key }) => key !== SortByOption.Default,
);

/**
 * A studio, or a genre, and its movies and series, a page at a time. Shared by
 * the phone's and the TV's studio page, which only differ in how they lay the
 * posters out.
 */
export const useStudioItems = (
  studioId: string,
  by: "studio" | "genre" = "studio",
) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const enabled = !!api && !!user?.Id && !!studioId;

  // The page's own subject is left out: it is what the list is of. Studios
  // are not offered either, they would be those of the whole server.
  const filters = useTitleFilters({
    id: studioId,
    kinds: STUDIO_ITEM_TYPES,
    offers:
      by === "genre"
        ? ["kind", "years", "officialRatings", "filterBy"]
        : ["kind", "genres", "years", "officialRatings", "filterBy"],
    sortOptions: STUDIO_SORTS,
    defaultSortBy: SortByOption.SortName,
  });
  const [sortBy] = filters.sort.sortBy;

  const source = useTitleSource();
  const request = studioItemsRequest({
    userId: user?.Id,
    ...(by === "genre" ? { genreId: studioId } : { studioId }),
    filter: {
      ...filters.request,
      sortBy: [...new Set([sortBy, SortByOption.SortName])],
      sortOrder: filters.sort.sortOrder,
    },
  });

  const { data: studio } = useQuery({
    // Both are asked as the user, so both are cached as theirs.
    queryKey: ["studio", studioId, user?.Id],
    queryFn: async ({ signal }) => {
      if (!api) return null;
      const response = await getLibraryApi(api).getItem(
        { itemId: studioId, userId: user?.Id },
        { signal },
      );
      return response.data;
    },
    enabled,
    staleTime: STUDIO_STALE_TIME_MS,
  });

  const { data, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteQuery({
      queryKey: ["studio-items", studioId, user?.Id, filters.key],
      queryFn: ({ pageParam, signal }) => {
        if (!source) return null;
        return fetchTitles(
          source,
          {
            request: {
              ...request,
              startIndex: pageParam,
              limit: Platform.isTV ? STUDIO_TV_PAGE_SIZE : STUDIO_PAGE_SIZE,
            },
            details: filters.details,
          },
          signal,
        );
      },
      initialPageParam: 0,
      getNextPageParam: (_lastPage, pages) => nextStartIndex(pages),
      enabled,
    });

  const items = useMemo(
    () =>
      (data?.pages.flatMap((page) => page?.Items ?? []) ?? []) as BaseItemDto[],
    [data],
  );

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return {
    studio,
    items,
    count: data?.pages[0]?.TotalRecordCount ?? null,
    isLoading,
    loadMore,
    filters,
    fetchSuggestions: source
      ? () => fetchSuggestions(source, { request, details: filters.details })
      : undefined,
  };
};
