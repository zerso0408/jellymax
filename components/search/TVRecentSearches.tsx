import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { Text } from "@/components/common/Text";
import { useScaledTVSizes } from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { TVSearchBadge } from "./TVSearchBadge";

/**
 * The user's last searches under the empty field, one pill each: selecting one searches it again.
 * "Clear" at the end forgets them. The same list as the phone's, kept on the device per user.
 */
export const TVRecentSearches: React.FC<{
  searches: string[];
  onPick: (query: string) => void;
  onClear: () => void;
}> = ({ searches, onPick, onClear }) => {
  const { t } = useTranslation();
  const typography = useScaledTVTypography();
  const sizes = useScaledTVSizes();
  if (searches.length === 0) return null;

  return (
    <View testID='tv-recent-searches' style={{ marginBottom: 24 }}>
      <Text
        style={{
          fontSize: typography.heading,
          fontWeight: "700",
          color: "#FFFFFF",
          marginBottom: 16,
          marginHorizontal: sizes.padding.horizontal,
        }}
      >
        {t("search.recent_searches")}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          gap: 16,
          paddingHorizontal: sizes.padding.horizontal,
          paddingVertical: 12,
        }}
      >
        {searches.map((query) => (
          <TVSearchBadge
            key={query}
            label={query}
            onPress={() => onPick(query)}
          />
        ))}
        <TVSearchBadge label={t("search.clear_recent")} onPress={onClear} />
      </ScrollView>
    </View>
  );
};
