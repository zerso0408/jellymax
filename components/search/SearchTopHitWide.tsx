import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { LinearGradient } from "expo-linear-gradient";
import { useAtomValue } from "jotai";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { GlassChip } from "@/components/common/GlassChip";
import { hasLiquidGlass } from "@/components/common/GlassSurface";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { TouchableItemRouter } from "@/components/common/TouchableItemRouter";
import { Colors } from "@/constants/Colors";
import { useItemQuery } from "@/hooks/useItemQuery";
import { usePlayMedia } from "@/hooks/usePlayMedia";
import { apiAtom } from "@/utils/atoms/api";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { topHitDetail } from "@/utils/searchResults";

const HEIGHT = 300;
const LOGO_HEIGHT = 80;
const INSET = 24;

/** What the button can start on its own: one file, not a series or a box. */
const isDirectlyPlayable = (item: BaseItemDto) =>
  item.Type === "Movie" || item.Type === "Episode" || item.Type === "Video";

/**
 * The best match in a large window (iPad, Mac): its backdrop across the
 * results' width with the logo, kind and year and the overview on the left,
 * and Play for a film or an episode. A tap anywhere else opens it, as the
 * phone's card does.
 */
export const SearchTopHitWide: React.FC<{ item: BaseItemDto }> = ({ item }) => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const playMedia = usePlayMedia();

  const backdropUrl = useMemo(
    () =>
      getItemImageUrl(
        api,
        item,
        item.Type === "Episode" ? "parentBackdrop" : "backdrop",
        { width: 1400 },
      ) ?? getItemImageUrl(api, item, "primary", { width: 1400 }),
    [api, item],
  );
  const logoUrl = useMemo(
    () => getItemImageUrl(api, item, "logo", { height: LOGO_HEIGHT }),
    [api, item],
  );
  const detail = topHitDetail(item, t);
  // Search answers without overviews; only the top hit shows one.
  const { data: full } = useItemQuery(item.Id ?? undefined, false, [
    "Overview",
  ]);
  const overview = full?.Overview ?? item.Overview;

  return (
    <View className='px-4 mb-6'>
      <Text className='text-lg font-bold mb-2'>{t("search.top_hit")}</Text>
      {/* The frame is a view of its own: the router's press target does not
          take a style. */}
      <View
        style={{
          // Everything in it is laid over it, so it takes no width from them.
          width: "100%",
          height: HEIGHT,
          borderRadius: 20,
          overflow: "hidden",
          backgroundColor: "#171717",
        }}
      >
        <TouchableItemRouter
          item={item}
          testID='search-top-hit'
          style={{ flex: 1 }}
        >
          {backdropUrl ? (
            <Image
              source={{ uri: backdropUrl }}
              style={{ position: "absolute", inset: 0 }}
              contentFit='cover'
            />
          ) : null}
          <LinearGradient
            colors={["rgba(0,0,0,0.85)", "rgba(0,0,0,0.4)", "transparent"]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 0.8, y: 0.5 }}
            style={{ position: "absolute", inset: 0 }}
          />
          <View
            style={{
              position: "absolute",
              left: INSET,
              bottom: INSET,
              width: "55%",
              gap: 8,
            }}
          >
            {logoUrl ? (
              <Image
                source={{ uri: logoUrl }}
                style={{ width: "80%", height: LOGO_HEIGHT }}
                contentFit='contain'
                contentPosition='left'
                accessibilityLabel={item.Name ?? undefined}
              />
            ) : (
              <Text numberOfLines={2} className='text-3xl font-bold'>
                {item.Name}
              </Text>
            )}
            {detail ? <Text className='text-neutral-300'>{detail}</Text> : null}
            {overview ? (
              <Text
                numberOfLines={3}
                className='text-neutral-300'
                style={{ lineHeight: 20 }}
              >
                {overview}
              </Text>
            ) : null}
            {isDirectlyPlayable(item) && item.Id ? (
              <Pressable
                accessibilityRole='button'
                accessibilityLabel={t("common.play")}
                testID='search-top-hit-play'
                onPress={() =>
                  void playMedia(
                    {
                      itemId: item.Id!,
                      offline: false,
                      playbackPositionTicks:
                        item.UserData?.PlaybackPositionTicks ?? 0,
                    },
                    { item },
                  )
                }
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  alignSelf: "flex-start",
                  marginTop: 4,
                  borderRadius: 999,
                }}
              >
                {/* Play as on the item page: the system's glass on iOS 26,
                    white elsewhere. */}
                <GlassChip
                  fallbackColor={Colors.primary}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    paddingHorizontal: 20,
                    paddingVertical: 10,
                  }}
                >
                  <Ionicons
                    name='play'
                    size={16}
                    color={hasLiquidGlass ? "#FFFFFF" : Colors.onPrimary}
                  />
                  <Text
                    className={`font-bold ${hasLiquidGlass ? "" : "text-black"}`}
                  >
                    {t("common.play")}
                  </Text>
                </GlassChip>
              </Pressable>
            ) : null}
          </View>
        </TouchableItemRouter>
      </View>
    </View>
  );
};
