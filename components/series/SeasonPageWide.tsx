import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getShowApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { useAtomValue } from "jotai";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { Card } from "@/components/cards/Card";
import type { CardSlots } from "@/components/cards/CardData";
import { useItemCardBehavior } from "@/components/cards/useItemCardBehavior";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { usePaneWidth } from "@/hooks/useSidebarPane";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { seasonLabel } from "@/utils/seasonLabel";

const INSET = 32;
const GAP = 20;
const POSTER_WIDTH = 150;
/**
 * An episode's card is at least this wide: beside the iPad's sidebar three
 * stand in a row, without it four. One at a time filled the page.
 */
const EPISODE_MIN_WIDTH = 140;
const MIN_COLUMNS = 3;
const MAX_COLUMNS = 4;
/** The backdrop's height against the window width. */
const HEADER_RATIO = 0.4;

/**
 * A season's own page in a large window (iPad, Mac), opened from the season
 * covers of a series page: the series' backdrop with the season's poster,
 * name and overview, then its episodes as a grid of stills with their
 * overview under each.
 */
export const SeasonPageWide: React.FC<{ season: BaseItemDto }> = ({
  season,
}) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  // The page's own width: beside the iPad's sidebar it is not the window's.
  const windowWidth = usePaneWidth();

  const { data: episodes } = useQuery({
    queryKey: ["episodes", season.SeriesId, season.Id, false],
    queryFn: async () => {
      if (!api || !user?.Id || !season.SeriesId || !season.Id) return [];
      const res = await getShowApi(api).getEpisodes({
        seriesId: season.SeriesId,
        userId: user.Id,
        seasonId: season.Id,
        enableUserData: true,
        fields: ["MediaSources", "MediaStreams", "Overview", "Trickplay"],
      });
      return res.data.Items || [];
    },
    staleTime: 60 * 1000,
    enabled: !!api && !!user?.Id && !!season.SeriesId && !!season.Id,
  });

  const columns = Math.min(
    MAX_COLUMNS,
    Math.max(
      MIN_COLUMNS,
      Math.floor((windowWidth - INSET * 2 + GAP) / (EPISODE_MIN_WIDTH + GAP)),
    ),
  );
  const cardWidth = Math.floor(
    (windowWidth - INSET * 2 - GAP * (columns - 1)) / columns,
  );
  const headerHeight = Math.round(
    Math.min(windowWidth * HEADER_RATIO, windowHeight * 0.45),
  );

  const { cards, handlePress, handleLongPress, actionSheet } =
    useItemCardBehavior({
      items: episodes,
      kind: "wide",
      cardWidth,
      // Each episode's own still, not the series' artwork.
      useEpisodePoster: true,
      enableActionSheet: true,
    });

  const overviewById = useMemo(
    () =>
      new Map(
        (episodes ?? []).map((episode) => [episode.Id, episode.Overview]),
      ),
    [episodes],
  );
  const slots = useMemo<Pick<CardSlots, "footer">>(
    () => ({
      footer: (card) => {
        const overview = overviewById.get(card.id);
        return overview ? (
          <Text
            numberOfLines={3}
            className='text-neutral-400 mt-1'
            style={{ fontSize: 13, lineHeight: 18 }}
          >
            {overview}
          </Text>
        ) : null;
      },
    }),
    [overviewById],
  );

  const backdropUrl = getItemImageUrl(api, season, "parentBackdrop", {
    width: windowWidth,
  });
  const posterUrl = getItemImageUrl(api, season, "primary", {
    width: POSTER_WIDTH,
  });
  const name = seasonLabel(t, season.Name, season.IndexNumber);
  const year = season.PremiereDate
    ? new Date(season.PremiereDate).getFullYear()
    : season.ProductionYear;
  const count = episodes?.length ?? season.ChildCount;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: "#000000" }}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
    >
      <View style={{ height: headerHeight }}>
        {backdropUrl ? (
          <Image
            source={{ uri: backdropUrl }}
            style={{ position: "absolute", inset: 0 }}
            contentFit='cover'
          />
        ) : null}
        <LinearGradient
          colors={["rgba(0,0,0,0.2)", "rgba(0,0,0,0.6)", "#000000"]}
          style={{ position: "absolute", inset: 0 }}
        />
      </View>
      <View
        style={{
          flexDirection: "row",
          gap: 24,
          paddingHorizontal: INSET,
          marginTop: -POSTER_WIDTH,
          marginBottom: 28,
        }}
      >
        {posterUrl ? (
          <Image
            source={{ uri: posterUrl }}
            style={{
              width: POSTER_WIDTH,
              height: POSTER_WIDTH * 1.5,
              borderRadius: 12,
            }}
            contentFit='cover'
          />
        ) : null}
        <View style={{ flex: 1, justifyContent: "flex-end", gap: 6 }}>
          {season.SeriesName ? (
            <Text className='text-neutral-300' style={{ fontSize: 15 }}>
              {season.SeriesName}
            </Text>
          ) : null}
          <Text style={{ fontSize: 30, fontWeight: "800" }}>{name}</Text>
          <Text className='text-neutral-400'>
            {[year, count ? t("player.episode_count", { count }) : null]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          {season.Overview ? (
            <Text numberOfLines={4} style={{ lineHeight: 21 }}>
              {season.Overview}
            </Text>
          ) : null}
        </View>
      </View>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          paddingHorizontal: INSET,
          columnGap: GAP,
          rowGap: 24,
        }}
      >
        {cards.map((card) => (
          <Card
            key={card.id}
            card={card}
            kind='wide'
            width={cardWidth}
            textPlacement='below'
            slots={slots}
            onPress={handlePress}
            onLongPress={handleLongPress}
          />
        ))}
      </View>
      {actionSheet}
    </ScrollView>
  );
};
