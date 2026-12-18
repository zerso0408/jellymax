import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import type React from "react";
import { useTranslation } from "react-i18next";
import { HeaderIcon } from "@/components/common/HeaderIcon";
import { ItemActionCell } from "@/components/item/ItemActionCell";
import { RoundButton } from "@/components/RoundButton";
import { useItemTrailer } from "@/hooks/useItemTrailer";
import { useOpenTrailer } from "@/hooks/useOpenTrailer";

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
  const openTrailer = useOpenTrailer();

  if (!trailer) return null;

  return (
    <ItemActionCell label={t("item_card.actions.trailer")}>
      <RoundButton size='large' onPress={() => openTrailer(trailer)}>
        <HeaderIcon name='trailer' />
      </RoundButton>
    </ItemActionCell>
  );
};
