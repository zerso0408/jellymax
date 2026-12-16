import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { TVFocusablePoster } from "@/components/tv/TVFocusablePoster";
import { useScaledTVPosterSizes, useScaledTVSizes } from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { scaleSize } from "@/utils/scaleSize";

interface Props {
  season: BaseItemDto;
  direction: "previous" | "next";
  onSelect: (season: BaseItemDto) => void;
  onFocus?: () => void;
  onBlur?: () => void;
}

/**
 * The card at either end of a season's episodes on TV that steps to the
 * season before or after it: at the last episode the next season is one press
 * to the right, at the first the previous one is one press to the left.
 */
export const TVSeasonStepCard: React.FC<Props> = ({
  season,
  direction,
  onSelect,
  onFocus,
  onBlur,
}) => {
  const { t } = useTranslation();
  const posterSizes = useScaledTVPosterSizes();
  const sizes = useScaledTVSizes();
  const typography = useScaledTVTypography();
  const isNext = direction === "next";
  const label = isNext
    ? t("item_card.next_season")
    : t("item_card.previous_season");
  const width = posterSizes.episode * 0.75;

  return (
    <View
      style={
        isNext
          ? { marginLeft: sizes.gaps.item }
          : { marginRight: sizes.gaps.item }
      }
    >
      <TVFocusablePoster
        onPress={() => onSelect(season)}
        onFocus={onFocus}
        onBlur={onBlur}
      >
        <View
          testID={`tv-season-step-${direction}`}
          accessible
          accessibilityRole='button'
          accessibilityLabel={`${label}: ${season.Name ?? ""}`}
          style={{
            width,
            height: (posterSizes.episode * 9) / 16,
            borderRadius: scaleSize(24),
            backgroundColor: "rgba(255,255,255,0.08)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.14)",
            alignItems: "center",
            justifyContent: "center",
            padding: scaleSize(16),
          }}
        >
          <Ionicons
            name={isNext ? "arrow-forward-circle" : "arrow-back-circle"}
            size={scaleSize(64)}
            color='#FFFFFF'
          />
          <Text
            numberOfLines={1}
            style={{
              marginTop: scaleSize(12),
              fontSize: typography.callout,
              color: "#A3A3A3",
            }}
          >
            {label}
          </Text>
          <Text
            numberOfLines={1}
            style={{
              fontSize: typography.callout,
              fontWeight: "600",
              color: "#FFFFFF",
            }}
          >
            {season.Name}
          </Text>
        </View>
      </TVFocusablePoster>
    </View>
  );
};
