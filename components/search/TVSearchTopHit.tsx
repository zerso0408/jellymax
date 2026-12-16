import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { LinearGradient } from "expo-linear-gradient";
import { useAtomValue } from "jotai";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { TVButton } from "@/components/tv/TVButton";
import { useScaledTVSizes } from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { useItemQuery } from "@/hooks/useItemQuery";
import { usePlayMedia } from "@/hooks/usePlayMedia";
import { apiAtom } from "@/utils/atoms/api";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { scaleSize } from "@/utils/scaleSize";
import { topHitDetail } from "@/utils/searchResults";

const HEIGHT = scaleSize(440);
const LOGO_HEIGHT = scaleSize(120);
const INSET = scaleSize(40);
const PORTRAIT_SIZE = scaleSize(180);

/** What Play can start on its own: one file, not a series or a box. */
const isDirectlyPlayable = (item: BaseItemDto) =>
  item.Type === "Movie" || item.Type === "Episode" || item.Type === "Video";

/**
 * The best match above the result rows, as the iPad shows it: its backdrop
 * with the logo, kind and year and the overview on the left, Play for a film
 * or an episode, and Details, which opens it as its card in a row would.
 */
export const TVSearchTopHit: React.FC<{
  item: BaseItemDto;
  onPress: (item: BaseItemDto) => void;
  onLongPress?: (item: BaseItemDto) => void;
}> = ({ item, onPress }) => {
  const { t } = useTranslation();
  const typography = useScaledTVTypography();
  const sizes = useScaledTVSizes();
  const api = useAtomValue(apiAtom);
  const playMedia = usePlayMedia();
  const detail = topHitDetail(item, t);
  // Search answers without overviews; only the top hit shows one.
  const { data: full } = useItemQuery(item.Id ?? undefined, false, [
    "Overview",
  ]);
  const overview = full?.Overview ?? item.Overview;

  const backdropUrl = useMemo(
    () =>
      getItemImageUrl(
        api,
        item,
        item.Type === "Episode" ? "parentBackdrop" : "backdrop",
        { width: 1920 },
      ) ?? getItemImageUrl(api, item, "primary", { width: 1920 }),
    [api, item],
  );
  const logoUrl = useMemo(
    () => getItemImageUrl(api, item, "logo", { height: LOGO_HEIGHT }),
    [api, item],
  );
  const isPerson = item.Type === "Person";
  const portraitUrl = useMemo(
    () =>
      isPerson
        ? getItemImageUrl(api, item, "primary", {
            width: PORTRAIT_SIZE,
            height: PORTRAIT_SIZE,
          })
        : null,
    [api, item, isPerson],
  );

  const buttonText = {
    fontSize: typography.callout,
    fontWeight: "bold" as const,
  };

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
      <View
        style={{
          // Everything in it is laid over it, so it takes no width from them.
          width: "100%",
          height: HEIGHT,
          borderRadius: scaleSize(24),
          overflow: "hidden",
          backgroundColor: "#171717",
        }}
      >
        {backdropUrl && !isPerson ? (
          <Image
            source={{ uri: backdropUrl }}
            style={{ position: "absolute", inset: 0 }}
            contentFit='cover'
          />
        ) : null}
        <LinearGradient
          colors={["rgba(0,0,0,0.9)", "rgba(0,0,0,0.45)", "transparent"]}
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
            gap: scaleSize(12),
          }}
        >
          {portraitUrl ? (
            <Image
              source={{ uri: portraitUrl }}
              style={{
                width: PORTRAIT_SIZE,
                height: PORTRAIT_SIZE,
                borderRadius: PORTRAIT_SIZE / 2,
              }}
              contentFit='cover'
            />
          ) : null}
          {logoUrl && !isPerson ? (
            <Image
              source={{ uri: logoUrl }}
              style={{ width: "80%", height: LOGO_HEIGHT }}
              contentFit='contain'
              contentPosition='left'
              accessibilityLabel={item.Name ?? undefined}
            />
          ) : (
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
          )}
          {detail ? (
            <Text
              style={{
                fontSize: typography.body,
                color: "rgba(255,255,255,0.7)",
              }}
            >
              {detail}
            </Text>
          ) : null}
          {overview ? (
            <Text
              numberOfLines={3}
              style={{
                fontSize: typography.callout,
                color: "rgba(255,255,255,0.8)",
              }}
            >
              {overview}
            </Text>
          ) : null}
          <View
            style={{
              flexDirection: "row",
              gap: scaleSize(16),
              marginTop: scaleSize(8),
            }}
          >
            {isDirectlyPlayable(item) && item.Id ? (
              <TVButton
                variant='primary'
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
              >
                <Ionicons
                  name='play'
                  size={scaleSize(26)}
                  color='#000000'
                  style={{ marginRight: scaleSize(10) }}
                />
                <Text style={{ ...buttonText, color: "#000000" }}>
                  {t("common.play")}
                </Text>
              </TVButton>
            ) : null}
            <TVButton variant='glass' onPress={() => onPress(item)}>
              <Ionicons
                name='information-circle-outline'
                size={scaleSize(26)}
                color='#FFFFFF'
                style={{ marginRight: scaleSize(10) }}
              />
              <Text style={{ ...buttonText, color: "#FFFFFF" }}>
                {t("search.top_hit_details")}
              </Text>
            </TVButton>
          </View>
        </View>
      </View>
    </View>
  );
};
