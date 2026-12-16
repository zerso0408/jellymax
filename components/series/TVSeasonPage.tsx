import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getShowApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useSegments } from "expo-router";
import { useAtomValue } from "jotai";
import React, { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { Badge } from "@/components/Badge";
import { ItemImage } from "@/components/common/ItemImage";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { getItemNavigation } from "@/components/common/TouchableItemRouter";
import { TVSeasonEpisodeRow } from "@/components/series/TVSeasonEpisodeRow";
import { TVButton } from "@/components/tv/TVButton";
import { TVFavoriteButton } from "@/components/tv/TVFavoriteButton";
import { TVPlayedButton } from "@/components/tv/TVPlayedButton";
import { LOGO_HEIGHT } from "@/constants/Images";
import {
  TV_DETAIL_HEADER_MIN_HEIGHT_RATIO,
  TV_DETAIL_OVERVIEW_MAX_WIDTH_RATIO,
  TV_DETAIL_POSTER_WIDTH_RATIO,
} from "@/constants/TVDetailLayout";
import { useScaledTVTypography } from "@/constants/TVTypography";
import useRouter from "@/hooks/useAppRouter";
import { useEpisodeAirLabels } from "@/hooks/useEpisodeAirLabels";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useShuffleQueue } from "@/hooks/useShuffleQueue";
import { useTVItemActionModal } from "@/hooks/useTVItemActionModal";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { scaleSize } from "@/utils/scaleSize";
import { seasonLabel } from "@/utils/seasonLabel";
import { getSeriesPlaybackTarget } from "@/utils/seriesPlaybackTarget";

const HORIZONTAL_PADDING = scaleSize(80);
const TOP_PADDING = scaleSize(140);
// Room for the focused row's scale and ring at the list's edges.
const ROW_INSET = scaleSize(20);
const ACTION_LABEL_MAX_WIDTH = scaleSize(280);

interface TVSeasonPageProps {
  season: BaseItemDto;
}

/**
 * A season's own page on TV, opened from the season covers of its series:
 * its name, year, rating and overview where the server has them, Play for
 * the season's next episode, Watched and Favorite for the season, then its
 * episodes as a list.
 */
export const TVSeasonPage: React.FC<TVSeasonPageProps> = ({ season }) => {
  const { t } = useTranslation();
  const typography = useScaledTVTypography();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const router = useRouter();
  const segments = useSegments();
  const from = (segments as string[])[2] || "(home)";
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { startShuffle } = useShuffleQueue();
  const { showItemActions } = useTVItemActionModal();
  const { availabilityLabel } = useEpisodeAirLabels();

  const episodesQuery = useQuery({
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
    refetchInterval: 60 * 1000,
    enabled: !!api && !!user?.Id && !!season.SeriesId && !!season.Id,
  });
  const episodes = episodesQuery.data ?? [];

  const nextEpisode = useMemo(
    () => getSeriesPlaybackTarget(episodes),
    [episodes],
  );

  const logoUrl = useMemo(
    () =>
      api
        ? getItemImageUrl(api, season, "logo", { height: LOGO_HEIGHT })
        : null,
    [api, season],
  );

  const name = seasonLabel(t, season.Name, season.IndexNumber);
  const year = season.PremiereDate
    ? new Date(season.PremiereDate).getFullYear()
    : season.ProductionYear;
  const episodeCount = episodesQuery.isSuccess
    ? episodes.length
    : season.ChildCount;

  const openItem = useCallback(
    (target: BaseItemDto) => {
      router.push(getItemNavigation(target, from) as any);
    },
    [from, router],
  );

  const playLabel = useMemo(() => {
    if (!nextEpisode) return t("common.play");
    const position = `S${nextEpisode.ParentIndexNumber}:E${nextEpisode.IndexNumber}`;
    const hasProgress = (nextEpisode.UserData?.PlaybackPositionTicks ?? 0) > 0;
    return `${hasProgress ? t("home.continue") : t("common.play")} ${position}`;
  }, [nextEpisode, t]);

  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      {/* The series' backdrop, as on its page, so the season reads as part
          of it. */}
      <View
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      >
        <ItemImage
          kind='backdrop'
          item={season}
          width={windowWidth}
          height={windowHeight}
          style={{ width: "100%", height: "100%" }}
        />
        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.75)", "rgba(0,0,0,0.97)"]}
          locations={[0, 0.45, 1]}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: "80%",
          }}
        />
        <LinearGradient
          colors={["rgba(0,0,0,0.8)", "transparent"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.6, y: 0 }}
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: "60%",
          }}
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: insets.top + TOP_PADDING,
          paddingHorizontal: insets.left + HORIZONTAL_PADDING,
          paddingBottom: insets.bottom + scaleSize(60),
        }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{
            flexDirection: "row",
            minHeight: windowHeight * TV_DETAIL_HEADER_MIN_HEIGHT_RATIO,
          }}
        >
          <View style={{ flex: 1, justifyContent: "center" }}>
            {logoUrl ? (
              <Image
                source={{ uri: logoUrl }}
                style={{
                  height: scaleSize(80),
                  width: "60%",
                  marginBottom: scaleSize(16),
                }}
                contentFit='contain'
                contentPosition='left'
              />
            ) : (
              !!season.SeriesName && (
                <Text
                  style={{
                    fontSize: typography.callout,
                    color: "rgba(255,255,255,0.7)",
                    marginBottom: scaleSize(8),
                  }}
                >
                  {season.SeriesName}
                </Text>
              )
            )}

            <Text
              testID='tv-season-title'
              numberOfLines={2}
              style={{
                fontSize: typography.title,
                fontWeight: "bold",
                color: "#FFFFFF",
                marginBottom: scaleSize(16),
              }}
            >
              {name}
            </Text>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                flexWrap: "wrap",
                gap: scaleSize(12),
                marginBottom: scaleSize(20),
              }}
            >
              {!!year && (
                <Text style={{ color: "white", fontSize: typography.body }}>
                  {year}
                </Text>
              )}
              {!!episodeCount && (
                <Badge
                  text={t("player.episode_count", { count: episodeCount })}
                  variant='gray'
                />
              )}
              {season.OfficialRating && (
                <Badge text={season.OfficialRating} variant='gray' />
              )}
              {season.CommunityRating != null && (
                <Badge
                  testID='tv-season-rating'
                  text={season.CommunityRating.toFixed(1)}
                  variant='gray'
                  iconLeft={<Ionicons name='star' size={16} color='gold' />}
                />
              )}
            </View>

            {!!season.Overview && (
              <BlurView
                intensity={10}
                tint='light'
                style={{
                  borderRadius: scaleSize(8),
                  overflow: "hidden",
                  maxWidth: windowWidth * TV_DETAIL_OVERVIEW_MAX_WIDTH_RATIO,
                  alignSelf: "flex-start",
                }}
              >
                <View
                  style={{
                    padding: scaleSize(16),
                    backgroundColor: "rgba(0,0,0,0.3)",
                  }}
                >
                  <Text
                    testID='tv-season-overview'
                    numberOfLines={4}
                    style={{
                      fontSize: typography.body,
                      color: "#E5E7EB",
                      lineHeight: scaleSize(32),
                    }}
                  >
                    {season.Overview}
                  </Text>
                </View>
              </BlurView>
            )}

            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: scaleSize(16),
                marginTop: scaleSize(32),
              }}
            >
              <TVButton
                onPress={() => nextEpisode && openItem(nextEpisode)}
                disabled={!nextEpisode}
                hasTVPreferredFocus
                variant='primary'
              >
                <Ionicons
                  name='play'
                  size={scaleSize(28)}
                  color='#000000'
                  style={{ marginRight: scaleSize(10) }}
                />
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: typography.callout,
                    fontWeight: "bold",
                    color: "#000000",
                    maxWidth: ACTION_LABEL_MAX_WIDTH,
                  }}
                >
                  {playLabel}
                </Text>
              </TVButton>

              {episodes.length > 1 && (
                <TVButton
                  onPress={() => startShuffle(episodes, { isOffline: false })}
                  variant='primary'
                >
                  <Ionicons
                    name='shuffle'
                    size={scaleSize(28)}
                    color='#000000'
                    style={{ marginRight: scaleSize(10) }}
                  />
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: typography.callout,
                      fontWeight: "bold",
                      color: "#000000",
                      maxWidth: ACTION_LABEL_MAX_WIDTH,
                    }}
                  >
                    {t("player.shuffle")}
                  </Text>
                </TVButton>
              )}

              <TVPlayedButton item={season} />
              <TVFavoriteButton item={season} />
            </View>
          </View>

          <View
            style={{
              width: windowWidth * TV_DETAIL_POSTER_WIDTH_RATIO,
              marginLeft: scaleSize(50),
            }}
          >
            <View
              style={{
                aspectRatio: 2 / 3,
                borderRadius: scaleSize(16),
                overflow: "hidden",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 10 },
                shadowOpacity: 0.5,
                shadowRadius: 20,
              }}
            >
              <ItemImage
                kind='primary'
                item={season}
                width={windowWidth * TV_DETAIL_POSTER_WIDTH_RATIO}
                height={windowWidth * TV_DETAIL_POSTER_WIDTH_RATIO * 1.5}
                style={{ width: "100%", height: "100%" }}
              />
            </View>
          </View>
        </View>

        <Text
          style={{
            fontSize: typography.heading,
            fontWeight: "600",
            color: "#FFFFFF",
            marginTop: scaleSize(48),
            marginBottom: scaleSize(16),
            marginLeft: ROW_INSET,
          }}
        >
          {t("common.episodes")}
        </Text>

        {episodesQuery.isError ? (
          <Text
            style={{
              fontSize: typography.callout,
              color: "rgba(255,255,255,0.6)",
              marginLeft: ROW_INSET,
            }}
          >
            {t("item_card.episodes_load_failed")}
          </Text>
        ) : episodesQuery.isSuccess && episodes.length === 0 ? (
          <Text
            style={{
              fontSize: typography.callout,
              color: "rgba(255,255,255,0.6)",
              marginLeft: ROW_INSET,
            }}
          >
            {t("item_card.no_episodes_for_this_season")}
          </Text>
        ) : (
          <View style={{ gap: scaleSize(16), paddingHorizontal: ROW_INSET }}>
            {episodes.map((episode) => (
              <TVSeasonEpisodeRow
                key={episode.Id}
                episode={episode}
                onPress={openItem}
                onLongPress={showItemActions}
                unavailableLabel={availabilityLabel(episode)}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
};
