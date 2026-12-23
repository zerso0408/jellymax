import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import type React from "react";
import { View } from "react-native";
import { Text } from "@/components/common/Text";

/** Enough genres to say what it is; more wrap under the logo. */
const HERO_GENRE_COUNT = 3;

/**
 * "Action • Drama • Krimi" and the age rating under the logo on an item's
 * poster, centred, as Apple's TV app writes them.
 */
export const ItemHeroGenres: React.FC<{ item: BaseItemDto }> = ({ item }) => {
  const genres = (item.Genres ?? []).slice(0, HERO_GENRE_COUNT);
  if (genres.length === 0 && !item.OfficialRating) return null;

  return (
    <View
      testID='item-hero-genres'
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
      }}
    >
      {genres.length > 0 && (
        <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: "500" }}>
          {genres.join(" • ")}
        </Text>
      )}
      {item.OfficialRating ? (
        <View
          style={{
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.6)",
            borderRadius: 4,
            paddingHorizontal: 4,
          }}
        >
          <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.85)" }}>
            {item.OfficialRating}
          </Text>
        </View>
      ) : null}
    </View>
  );
};
