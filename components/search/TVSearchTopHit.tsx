import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { TVPosterCard } from "@/components/tv/TVPosterCard";
import { useScaledTVSizes } from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { topHitDetail } from "@/utils/searchResults";

/**
 * The best match above the result rows, as the phone shows it: the poster, larger than in a row,
 * beside the name, its kind and year. Selecting it opens it as its card in a row would.
 */
export const TVSearchTopHit: React.FC<{
  item: BaseItemDto;
  onPress: (item: BaseItemDto) => void;
  onLongPress?: (item: BaseItemDto) => void;
}> = ({ item, onPress, onLongPress }) => {
  const { t } = useTranslation();
  const typography = useScaledTVTypography();
  const sizes = useScaledTVSizes();
  const detail = topHitDetail(item, t);

  return (
    <View
      testID='tv-search-top-hit'
      style={{ paddingHorizontal: sizes.padding.horizontal, marginBottom: 24 }}
    >
      <Text
        style={{
          fontSize: typography.heading,
          fontWeight: "700",
          color: "#FFFFFF",
          marginBottom: 16,
        }}
      >
        {t("search.top_hit")}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 40 }}>
        <TVPosterCard
          item={item}
          width={Math.round(sizes.posters.poster * 1.3)}
          showText={false}
          onPress={onPress}
          onLongPress={onLongPress}
        />
        <View style={{ flex: 1 }}>
          <Text
            numberOfLines={2}
            style={{
              fontSize: typography.title,
              fontWeight: "700",
              color: "#FFFFFF",
            }}
          >
            {item.Name}
          </Text>
          {detail ? (
            <Text
              style={{
                fontSize: typography.body,
                color: "rgba(255,255,255,0.6)",
                marginTop: 8,
              }}
            >
              {detail}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
};
