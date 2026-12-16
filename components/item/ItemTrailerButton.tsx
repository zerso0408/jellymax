import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import type React from "react";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";
import { HeaderIcon } from "@/components/common/HeaderIcon";
import { ItemActionCell } from "@/components/item/ItemActionCell";
import { RoundButton } from "@/components/RoundButton";
import { openRemoteTrailer, useItemTrailer } from "@/hooks/useItemTrailer";
import { usePlayMedia } from "@/hooks/usePlayMedia";

/**
 * The trailer, as one of the actions under Play: its file plays in the app's
 * player, a web trailer opens its link. Not there when it has neither.
 */
export const ItemTrailerButton: React.FC<{
  item: BaseItemDto;
  isOffline: boolean;
}> = ({ item, isOffline }) => {
  const { t } = useTranslation();
  const trailer = useItemTrailer(item, { offline: isOffline });
  const playMedia = usePlayMedia();

  if (!trailer) return null;

  const onPress = async () => {
    if (trailer.kind === "local") {
      void playMedia(
        { itemId: trailer.item.Id!, offline: false, playbackPositionTicks: 0 },
        { item: trailer.item },
      );
      return;
    }
    try {
      await openRemoteTrailer(trailer.url);
    } catch {
      Alert.alert(t("common.no_trailer_available"));
    }
  };

  return (
    <ItemActionCell label={t("item_card.actions.trailer")}>
      <RoundButton size='large' onPress={onPress}>
        <HeaderIcon name='trailer' />
      </RoundButton>
    </ItemActionCell>
  );
};
