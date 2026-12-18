import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client";
import { useTranslation } from "react-i18next";
import { Text } from "@/components/common/Text";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { useItemTrailer } from "@/hooks/useItemTrailer";
import { useOpenTrailer } from "@/hooks/useOpenTrailer";
import { scaleSize } from "@/utils/scaleSize";
import { TVButton } from "./TVButton";

export interface TVTrailerButtonProps {
  item: BaseItemDto;
  isOffline?: boolean;
}

/**
 * Beside Play on an item's page: its trailer file plays in the app's player,
 * a web trailer opens in the YouTube app. Not there when it has neither.
 */
export const TVTrailerButton: React.FC<TVTrailerButtonProps> = ({
  item,
  isOffline,
}) => {
  const { t } = useTranslation();
  const typography = useScaledTVTypography();
  const trailer = useItemTrailer(item, { offline: isOffline });
  const openTrailer = useOpenTrailer();

  if (!trailer) return null;

  return (
    <TVButton onPress={() => openTrailer(trailer)} variant='glass'>
      <Ionicons
        name='film-outline'
        size={scaleSize(28)}
        color='#FFFFFF'
        style={{ marginRight: scaleSize(10) }}
      />
      <Text
        style={{
          fontSize: typography.callout,
          fontWeight: "bold",
          color: "#FFFFFF",
        }}
      >
        {t("item_card.actions.trailer")}
      </Text>
    </TVButton>
  );
};
