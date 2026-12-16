import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { CardRow } from "@/components/cards/CardRow";
import { SEARCH_SUGGESTIONS_LIMIT } from "@/constants/Search";
import { apiAtom, userAtom } from "@/utils/atoms/api";

/**
 * Titles from the user's own library on the empty search screen: films and
 * series picked at random, so there is always something real to open.
 */
export const SearchSuggestions: React.FC = () => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { data, isLoading } = useQuery({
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
  return (
    <CardRow
      enableActionSheet
      title={t("search.suggestions")}
      items={data ?? []}
      kind='portrait'
      loading={isLoading}
      hideIfEmpty
    />
  );
};
