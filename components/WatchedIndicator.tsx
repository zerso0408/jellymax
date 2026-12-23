import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import React from "react";
import { Platform, View, type ViewStyle } from "react-native";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import { scaleSize } from "@/utils/scaleSize";

const isAggregateType = (item: BaseItemDto) =>
  item.Type === "Series" || item.Type === "BoxSet" || item.Type === "Season";

// TV sizes are scaled relative to a 1920×1080 reference (see scaleSize).
const tvBadgeBase: ViewStyle = {
  position: "absolute",
  top: scaleSize(8),
  right: scaleSize(8),
  height: scaleSize(28),
  borderRadius: scaleSize(14),
  backgroundColor: "rgba(255,255,255,0.92)",
  alignItems: "center",
  justifyContent: "center",
};

// Mobile uses raw dp — no scaling.
const mobileBadgeBase: ViewStyle = {
  position: "absolute",
  top: 4,
  right: 4,
  height: 20,
  borderRadius: 10,
  backgroundColor: Colors.primary,
  alignItems: "center",
  justifyContent: "center",
};

/**
 * Renders the unplayed-episode count badge for Series/BoxSet items that still
 * have episodes left to watch. Returns null for non-aggregate types, fully
 * watched items, or items with no unplayed count, so it is safe to mount
 * unconditionally as an overlay.
 */
export const UnplayedCountBadge: React.FC<{ item: BaseItemDto }> = React.memo(
  ({ item }) => {
    if (!isAggregateType(item)) return null;
    if (item.UserData?.Played) return null;
    const unplayed = item.UserData?.UnplayedItemCount ?? 0;
    if (unplayed <= 0) return null;
    // Cap at 1k+ to keep the badge compact (jellyfin-web caps at 99+).
    const label = unplayed >= 1000 ? "1k+" : String(unplayed);

    if (Platform.isTV) {
      return (
        <View
          style={[
            tvBadgeBase,
            { minWidth: scaleSize(28), paddingHorizontal: scaleSize(7) },
          ]}
        >
          <Text
            style={{
              fontSize: scaleSize(15),
              fontWeight: "700",
              color: "black",
            }}
          >
            {label}
          </Text>
        </View>
      );
    }

    return (
      <View style={[mobileBadgeBase, { minWidth: 20, paddingHorizontal: 5 }]}>
        <Text style={{ fontSize: 12, fontWeight: "700", color: "white" }}>
          {label}
        </Text>
      </View>
    );
  },
);

export const WatchedIndicator: React.FC<{ item: BaseItemDto }> = ({ item }) => {
  const isMovieOrEpisode = item.Type === "Movie" || item.Type === "Episode";
  const isAggregate = isAggregateType(item);
  const isPlayed = item.UserData?.Played === true;

  if (Platform.isTV) {
    // Fully watched → the phone's green check, top right, in the softer TV
    // green.
    if (isPlayed && (isMovieOrEpisode || isAggregate)) {
      return (
        <View
          testID='tv-watched-check'
          style={[
            tvBadgeBase,
            {
              width: scaleSize(30),
              height: scaleSize(30),
              borderRadius: scaleSize(15),
              backgroundColor: Colors.watchedSoft,
              shadowColor: "#000",
              shadowOpacity: 0.35,
              shadowRadius: scaleSize(4),
              shadowOffset: { width: 0, height: 1 },
            },
          ]}
        >
          <Ionicons name='checkmark' size={scaleSize(20)} color='#FFFFFF' />
        </View>
      );
    }
    // Series/BoxSet with remaining episodes → count badge
    return <UnplayedCountBadge item={item} />;
  }

  // Mobile: accent corner ribbon for unwatched Movie/Episode (existing behavior)
  return (
    <>
      {/* Strict === false: items without UserData (unknown state) get no ribbon */}
      {isMovieOrEpisode && item.UserData?.Played === false && (
        <View className='bg-accent-600 w-8 h-8 absolute -top-4 -right-4 rotate-45' />
      )}

      {/* Fully watched Series/BoxSet → small accent checkmark */}
      {isAggregate && isPlayed && (
        <View style={[mobileBadgeBase, { width: 20 }]}>
          <Ionicons name='checkmark' size={13} color={Colors.onPrimary} />
        </View>
      )}

      {/* Series/BoxSet with remaining episodes → count badge */}
      <UnplayedCountBadge item={item} />
    </>
  );
};
