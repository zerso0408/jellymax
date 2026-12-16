import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { SEARCH_SUGGESTIONS_LIMIT } from "@/constants/Search";
import { apiAtom, userAtom } from "@/utils/atoms/api";

/**
 * Films and series from the user's own library, picked at random, for the empty search screen
 * on phone and TV: there is always something real to open.
 */
export const useSearchSuggestions = () => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  return useQuery({
    queryKey: ["search", "suggestions", user?.Id],
    queryFn: async (): Promise<BaseItemDto[]> => {
      if (!api || !user?.Id) return [];
      const response = await getLibraryApi(api).getItems({
        userId: user.Id,
        includeItemTypes: ["Movie", "Series"],
        recursive: true,
        sortBy: ["Random"],
        limit: SEARCH_SUGGESTIONS_LIMIT,
        enableImageTypes: ["Primary"],
        imageTypeLimit: 1,
      });
      return response.data.Items ?? [];
    },
    enabled: !!api && !!user?.Id,
    // The same pick while the app keeps it, so going back to the empty
    // screen does not reshuffle it under the user.
    staleTime: Number.POSITIVE_INFINITY,
  });
};
