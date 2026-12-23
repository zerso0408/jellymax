import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import type React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { AddToFavorites } from "@/components/AddToFavorites";
import { AddToWatchlist } from "@/components/AddToWatchlist";
import { DownloadSingleItem } from "@/components/DownloadItem";
import { ItemActionCell } from "@/components/item/ItemActionCell";
import { ItemTrailerButton } from "@/components/item/ItemTrailerButton";
import { PlayedStatus } from "@/components/PlayedStatus";
import { downloadsSupported } from "@/utils/downloadsSupported";
import { hasNoSource } from "@/utils/jellyfin/media/isPlayableItem";

/**
 * What a user does with a film or an episode besides playing it, as a row
 * under the Play button rather than icons crowding the header: the
 * trailer, watchlist, favorite, watched, download.
 */
export const ItemActionRow: React.FC<{
  item: BaseItemDto;
  /** The version the page plays, whose watched state the toggle marks. */
  versionItem?: BaseItemDto | null;
  /** Until the version's own state is in, the toggle would mark the primary one. */
  isVersionPending?: boolean;
  /** The item with its media sources, which a download needs. */
  itemWithSources?: BaseItemDto | null;
  isOffline: boolean;
  /** Takes the place of the item's own download: a series downloads its episodes. */
  download?: React.ReactNode;
}> = ({
  item,
  versionItem,
  isVersionPending,
  itemWithSources,
  isOffline,
  download,
}) => {
  const { t } = useTranslation();

  return (
    <View className='flex flex-row items-start mt-2 mb-2'>
      <ItemTrailerButton item={item} isOffline={isOffline} />
      {/* Seerr's watchlist; the cell hides itself without Seerr, a TMDB id,
          or when the user hid the watchlist. */}
      {!isOffline && (
        <AddToWatchlist item={item} label={t("item_card.actions.watchlist")} />
      )}
      <ItemActionCell label={t("item_card.actions.favorite")}>
        <AddToFavorites item={item} />
      </ItemActionCell>
      <ItemActionCell label={t("item_card.actions.watched")}>
        <PlayedStatus
          items={[versionItem ?? item]}
          size='large'
          pointerEvents={isVersionPending ? "none" : "auto"}
        />
      </ItemActionCell>
      {/* Nothing to fetch for an item with no file, nor on a device that
          keeps nothing. */}
      {!downloadsSupported ? null : download ? (
        <ItemActionCell label={t("item_card.actions.download")}>
          {download}
        </ItemActionCell>
      ) : itemWithSources && !hasNoSource(item) ? (
        <ItemActionCell label={t("item_card.actions.download")}>
          <DownloadSingleItem item={itemWithSources} size='large' />
        </ItemActionCell>
      ) : null}
    </View>
  );
};
