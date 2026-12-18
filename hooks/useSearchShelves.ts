import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getGenreApi, getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import {
  SEARCH_GENRES_LIMIT,
  SEARCH_SHELF_STALE_MS,
  SEARCH_SUGGESTIONS_LIMIT,
} from "@/constants/Search";
import { apiAtom, userAtom } from "@/utils/atoms/api";

/** The genres of the user's films and series, from every library. */
export const useSearchGenres = () => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  return useQuery({
    queryKey: ["search", "genres", user?.Id],
    queryFn: async (): Promise<BaseItemDto[]> => {
      if (!api || !user?.Id) return [];
      const response = await getGenreApi(api).getGenres({
        userId: user.Id,
        includeItemTypes: ["Movie", "Series"],
        sortBy: ["SortName"],
        sortOrder: ["Ascending"],
        limit: SEARCH_GENRES_LIMIT,
        enableImageTypes: ["Primary", "Backdrop", "Thumb"],
      });
      return response.data.Items ?? [];
    },
    enabled: !!api && !!user?.Id,
    staleTime: SEARCH_SHELF_STALE_MS,
  });
};

/**
 * A row of the empty search screen, from every library:
 * titles not watched yet, picked at random, or the best rated ones.
 */
export const useSearchShelf = (shelf: "unwatched" | "topRated") => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  return useQuery({
    queryKey: ["search", "shelf", shelf, user?.Id],
    queryFn: async (): Promise<BaseItemDto[]> => {
      if (!api || !user?.Id) return [];
      const response = await getLibraryApi(api).getItems({
        userId: user.Id,
        includeItemTypes: ["Movie", "Series"],
        recursive: true,
        collapseBoxSetItems: false,
        ...(shelf === "unwatched"
          ? { isPlayed: false, sortBy: ["Random"] }
          : { sortBy: ["CommunityRating"], sortOrder: ["Descending"] }),
        limit: SEARCH_SUGGESTIONS_LIMIT,
        enableImageTypes: ["Primary"],
        imageTypeLimit: 1,
      });
      return response.data.Items ?? [];
    },
    enabled: !!api && !!user?.Id,
    // A random pick must not change under the user.
    staleTime: Number.POSITIVE_INFINITY,
  });
};
