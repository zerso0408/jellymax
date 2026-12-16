import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";
import { Text } from "@/components/common/Text";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { openRemoteTrailer, useItemTrailer } from "@/hooks/useItemTrailer";
import { usePlayMedia } from "@/hooks/usePlayMedia";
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
    <TVButton onPress={onPress} variant='glass'>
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
