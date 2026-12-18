import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import { FlatList, View } from "react-native";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { TVFocusablePoster } from "@/components/tv/TVFocusablePoster";
import {
  SEERR_CARD_BACKDROP_SIZE,
  SEERR_TV_HERO_GAP,
  SEERR_TV_HERO_HEIGHT,
} from "@/constants/Seerr";
import {
  TV_BACKDROP_CROSSFADE_MS,
  TV_BACKDROP_DEBOUNCE_MS,
  useScaledTVSizes,
} from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import type { useDiscoverHeroTitles } from "@/hooks/useDiscoverHeroTitles";
import { useSeerr } from "@/hooks/useSeerr";
import { useSeerrQuickRequest } from "@/hooks/useSeerrQuickRequest";
import { scaleSize } from "@/utils/scaleSize";

/**
 * Discover's lead on the TV: today's trending titles as a row of cards, the
 * focused one large above them, as the home's hero does it. It turns with the
 * remote only: slides that move by themselves would take the picture away from
 * the card in focus. Select opens the title's page, where it is requested.
 */
export const TVDiscoverHero: React.FC<
  Pick<ReturnType<typeof useDiscoverHeroTitles>, "titles" | "items">
> = ({ titles, items }) => {
  const typography = useScaledTVTypography();
  const sizes = useScaledTVSizes();
  const { seerrApi } = useSeerr();
  const { openPage } = useSeerrQuickRequest();
  const [activeId, setActiveId] = useState(items[0]?.id);
  const active = items.find((item) => item.id === activeId) ?? items[0];

  // Moving along the row must not load every backdrop on the way.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (id: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setActiveId(id), TV_BACKDROP_DEBOUNCE_MS);
  };

  if (!active) return null;
  const cardHeight = (sizes.posters.episode * 9) / 16;
  const meta = { fontSize: typography.callout, color: "rgba(255,255,255,0.8)" };

  return (
    <View
      testID='tv-discover-hero'
      style={{
        height: scaleSize(SEERR_TV_HERO_HEIGHT),
        marginBottom: scaleSize(SEERR_TV_HERO_GAP),
      }}
    >
      <Image
        source={active.backdropUrl ? { uri: active.backdropUrl } : null}
        style={{ position: "absolute", inset: 0 }}
        contentFit='cover'
        contentPosition='top'
        transition={TV_BACKDROP_CROSSFADE_MS}
        cachePolicy='disk'
      />
      {/* Into the page's black above and below, and dark behind the text. */}
      <LinearGradient
        colors={["#000000", "transparent", "transparent", "#000000"]}
        locations={[0, 0.15, 0.4, 1]}
        style={{ position: "absolute", inset: 0 }}
      />
      <LinearGradient
        colors={["rgba(0,0,0,0.85)", "rgba(0,0,0,0.5)", "transparent"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 0.75, y: 0.5 }}
        style={{ position: "absolute", inset: 0 }}
      />
      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          gap: scaleSize(12),
          paddingHorizontal: sizes.padding.horizontal,
          paddingBottom: scaleSize(SEERR_TV_HERO_GAP),
        }}
      >
        <Text style={{ ...meta, fontWeight: "700" }}>{active.label}</Text>
        <Text
          numberOfLines={1}
          style={{ fontSize: typography.display, fontWeight: "bold" }}
        >
          {active.title}
        </Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: scaleSize(16),
          }}
        >
          {active.communityRating ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: scaleSize(6),
              }}
            >
              <Ionicons name='star' size={scaleSize(22)} color='gold' />
              <Text style={meta}>{active.communityRating.toFixed(1)}</Text>
            </View>
          ) : null}
          {active.badges.map((badge) => (
            <Text key={badge} style={meta}>
              {badge}
            </Text>
          ))}
        </View>
        {active.overview ? (
          <Text
            numberOfLines={2}
            style={{
              fontSize: typography.body,
              lineHeight: typography.body * 1.4,
              color: "rgba(255,255,255,0.8)",
              maxWidth: "55%",
            }}
          >
            {active.overview}
          </Text>
        ) : null}
      </View>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        removeClippedSubviews={false}
        style={{ overflow: "visible", flexGrow: 0 }}
        contentContainerStyle={{
          gap: sizes.gaps.item,
          paddingHorizontal: sizes.padding.horizontal,
          paddingVertical: sizes.gaps.small,
        }}
        renderItem={({ item, index }) => {
          const title = titles.get(item.id);
          return (
            <TVFocusablePoster
              // The user chose Discover in the page: they have left the tab bar.
              hasTVPreferredFocus={index === 0}
              onFocus={() => show(item.id)}
              onPress={() => title && openPage(title)}
            >
              <View
                accessible
                accessibilityLabel={item.title}
                style={{
                  width: sizes.posters.episode,
                  height: cardHeight,
                  borderRadius: scaleSize(24),
                  overflow: "hidden",
                  backgroundColor: "#1a1a1a",
                }}
              >
                <Image
                  source={{
                    uri: seerrApi?.imageProxy(
                      title?.item.backdropPath,
                      SEERR_CARD_BACKDROP_SIZE,
                    ),
                  }}
                  contentFit='cover'
                  cachePolicy='memory-disk'
                  style={{ width: "100%", height: "100%" }}
                />
              </View>
            </TVFocusablePoster>
          );
        }}
      />
    </View>
  );
};
