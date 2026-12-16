import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getShowApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { ViewProps } from "react-native";
import { CardRow } from "@/components/cards/CardRow";
import useRouter from "@/hooks/useAppRouter";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";

interface Props extends ViewProps {
  series: BaseItemDto;
}

/**
 * A series' seasons as covers, in a large window (iPad, Mac), as the TV shows
 * them: each opens the season's own page with its episodes, where the phone
 * picks a season and lists its episodes on the series page.
 */
export const SeasonCovers: React.FC<Props> = ({ series, ...props }) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const router = useRouter();
  const { t } = useTranslation();

  const { data: seasons, isLoading } = useQuery({
    queryKey: ["seasons", series.Id, "covers"],
    queryFn: async () => {
      if (!api || !user?.Id || !series.Id) return [];
      const response = await getShowApi(api).getSeasons({
        seriesId: series.Id,
        userId: user.Id,
        enableUserData: true,
        fields: ["ItemCounts", "PrimaryImageAspectRatio"],
      });
      return response.data.Items ?? [];
    },
    staleTime: 60 * 1000,
    enabled: !!api && !!user?.Id && !!series.Id,
  });

  const openSeason = useCallback(
    (season: BaseItemDto) => {
      if (!season.Id) return;
      router.push({
        pathname: "/seasons/[seasonId]",
        params: { seasonId: season.Id },
      } as any);
    },
    [router],
  );

  return (
    <CardRow
      {...props}
      title={t("item_card.seasons")}
      kind='portrait'
      items={seasons}
      loading={isLoading}
      hideIfEmpty
      onPressItem={openSeason}
    />
  );
};
