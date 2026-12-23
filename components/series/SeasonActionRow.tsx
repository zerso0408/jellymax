import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import type React from "react";
import { useTranslation } from "react-i18next";
import { View, type ViewProps } from "react-native";
import {
  SingleItemDownloadedIcon,
  SingleItemDownloadIcon,
} from "@/components/common/DownloadIcons";
import { DownloadItems } from "@/components/DownloadItem";
import { ItemActionCell } from "@/components/item/ItemActionCell";
import { PlayedStatus } from "@/components/PlayedStatus";
import { SeerrActionCell } from "@/components/seerr/SeerrHeroActions";
import { useItemQuery } from "@/hooks/useItemQuery";
import { useSeerrSeriesRequest } from "@/hooks/useSeerrSeriesRequest";
import { downloadsSupported } from "@/utils/downloadsSupported";

/** The row's widest, so the cells stay together on an iPad. */
const SEASON_ACTION_ROW_MAX_WIDTH = 420;

/**
 * What a season's page does with all its episodes, as the series page did
 * over its list of them: download them, mark them watched, and ask Seerr for
 * the seasons the library is missing.
 */
export const SeasonActionRow: React.FC<
  { season: BaseItemDto; episodes?: BaseItemDto[] } & ViewProps
> = ({ season, episodes, style, ...props }) => {
  const { t } = useTranslation();
  // The season carries no TMDB id: Seerr knows the series by its own, which
  // GET /Items lists only when asked for.
  const { data: series } = useItemQuery(season.SeriesId ?? undefined, false, [
    "ProviderIds",
  ]);
  const requestMore = useSeerrSeriesRequest(series ?? {});

  if (!episodes?.length && !requestMore) return null;
  return (
    <View
      {...props}
      testID='season-action-row'
      style={[
        {
          flexDirection: "row",
          alignItems: "flex-start",
          maxWidth: SEASON_ACTION_ROW_MAX_WIDTH,
        },
        style,
      ]}
    >
      {episodes?.length ? (
        <>
          {downloadsSupported && (
            <ItemActionCell label={t("item_card.actions.download")}>
              <DownloadItems
                size='large'
                title={t("item_card.download.download_season")}
                items={episodes}
                MissingDownloadIconComponent={SingleItemDownloadIcon}
                DownloadedIconComponent={SingleItemDownloadedIcon}
              />
            </ItemActionCell>
          )}
          <ItemActionCell label={t("item_card.actions.watched")}>
            <PlayedStatus items={episodes} size='large' />
          </ItemActionCell>
        </>
      ) : null}
      {requestMore && (
        <SeerrActionCell
          label={t("seerr.request_more")}
          icon='request'
          onPress={requestMore}
        />
      )}
    </View>
  );
};
