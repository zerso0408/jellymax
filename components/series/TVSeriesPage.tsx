import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getShowApi } from "@jellyfin/sdk/lib/utils/api";
import { useQuery } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { useSegments } from "expo-router";
import { useAtom } from "jotai";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  ScrollView,
  type ScrollViewInstance,
  TVFocusGuideView,
  useWindowDimensions,
  View,
  type ViewInstance,
} from "react-native";
import { ItemImage } from "@/components/common/ItemImage";
import { Text } from "@/components/common/Text";
import { getItemNavigation } from "@/components/common/TouchableItemRouter";
import { SeerrRequestIcon } from "@/components/seerr/SeerrRequestIcon";
import { episodeRowState } from "@/components/series/episodeRowState";
import { TVEpisodeList } from "@/components/series/TVEpisodeList";
import { TVSeasonRow } from "@/components/series/TVSeasonRow";
import { TVSeriesHeader } from "@/components/series/TVSeriesHeader";
import { TVSimilarItems } from "@/components/TVSimilarItems";
import { TVButton } from "@/components/tv/TVButton";
import { TVCastCrewText } from "@/components/tv/TVCastCrewText";
import { TVFavoriteButton } from "@/components/tv/TVFavoriteButton";
import { TVPlayedButton } from "@/components/tv/TVPlayedButton";
import { TVSeerrWatchlistButton } from "@/components/tv/TVSeerrWatchlistButton";
import {
  TV_DETAIL_HEADER_MIN_HEIGHT_RATIO,
  TV_DETAIL_POSTER_WIDTH_RATIO,
} from "@/constants/TVDetailLayout";
import { useScaledTVTypography } from "@/constants/TVTypography";
import useRouter from "@/hooks/useAppRouter";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useSeerrSeriesRequest } from "@/hooks/useSeerrSeriesRequest";
import { useShuffleQueue } from "@/hooks/useShuffleQueue";
import { useTVItemActionModal } from "@/hooks/useTVItemActionModal";
import { useTVThemeMusic } from "@/hooks/useTVThemeMusic";
import { useDownload } from "@/providers/DownloadProvider";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { useOfflineMode } from "@/providers/OfflineModeProvider";
import {
  buildOfflineSeasons,
  downloadsKeyPart,
  getDownloadedEpisodesForSeason,
} from "@/utils/downloads/offline-series";
import { scaleSize } from "@/utils/scaleSize";
import { seasonLabel } from "@/utils/seasonLabel";
import { watchlistEntryOfItem } from "@/utils/seerr/watchlist";
import { getSeriesPlaybackTarget } from "@/utils/seriesPlaybackTarget";

const HORIZONTAL_PADDING = scaleSize(80);
const TOP_PADDING = scaleSize(140);
const SCALE_PADDING = scaleSize(20);
// The row holds up to five buttons; an unbounded play or season label would
// push the trailing controls out of the column and over the poster.
const ACTION_LABEL_MAX_WIDTH = scaleSize(280);

interface TVSeriesPageProps {
  item: BaseItemDto;
  allEpisodes?: BaseItemDto[];
  isLoading?: boolean;
}

export const TVSeriesPage: React.FC<TVSeriesPageProps> = ({
  item,
  allEpisodes = [],
  isLoading: _isLoading,
}) => {
  const typography = useScaledTVTypography();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const router = useRouter();
  const segments = useSegments();
  const from = (segments as string[])[2] || "(home)";
  const isOffline = useOfflineMode();
  const [api] = useAtom(apiAtom);
  const [user] = useAtom(userAtom);
  const { getDownloadedItems, refreshKey } = useDownload();
  const { showItemActions } = useTVItemActionModal();
  const { startShuffle } = useShuffleQueue();
  const requestMore = useSeerrSeriesRequest(item);

  // Auto-play theme music (handles fade in/out and cleanup)
  useTVThemeMusic(item.Id);

  // Focus guide refs (using useState to trigger re-renders when refs are set)
  const [playButtonRef, setPlayButtonRef] = useState<ViewInstance | null>(null);
  const [firstEpisodeRef, setFirstEpisodeRef] = useState<ViewInstance | null>(
    null,
  );

  // ScrollView ref for page scrolling
  const mainScrollRef = useRef<ScrollViewInstance>(null);
  // ScrollView ref for scrolling back
  const episodeListRef = useRef<ScrollViewInstance>(null);
  const [focusedCount, setFocusedCount] = useState(0);
  const prevFocusedCount = useRef(0);

  // Track focus count for episode list
  useEffect(() => {
    prevFocusedCount.current = focusedCount;
  }, [focusedCount]);

  const handleEpisodeFocus = useCallback(() => {
    setFocusedCount((c) => c + 1);
  }, []);

  const handleEpisodeBlur = useCallback(() => {
    setFocusedCount((c) => Math.max(0, c - 1));
  }, []);

  // Fetch seasons
  const seasonsQuery = useQuery({
    queryKey: [
      "seasons",
      item.Id,
      isOffline,
      downloadsKeyPart(isOffline, refreshKey),
    ],
    queryFn: async () => {
      if (isOffline) {
        return buildOfflineSeasons(getDownloadedItems(), item.Id!);
      }
      if (!api || !user?.Id || !item.Id) return [];

      const response = await getShowApi(api).getSeasons({
        seriesId: item.Id,
        userId: user.Id,
        fields: ["ItemCounts", "PrimaryImageAspectRatio"],
      });
      return response.data.Items || [];
    },
    staleTime: isOffline ? Infinity : 60 * 1000,
    refetchInterval: !isOffline ? 60 * 1000 : undefined,
    enabled: isOffline || (!!api && !!user?.Id && !!item.Id),
  });
  const { data: seasons = [] } = seasonsQuery;

  // A series of one season shows its episodes right here; with more, each
  // season is a cover that opens its own page.
  const onlySeason = seasons.length === 1 ? seasons[0] : null;
  const onlySeasonKey = isOffline ? onlySeason?.IndexNumber : onlySeason?.Id;

  const episodesQuery = useQuery({
    queryKey: [
      "episodes",
      item.Id,
      onlySeasonKey ?? null,
      isOffline,
      downloadsKeyPart(isOffline, refreshKey),
    ],
    queryFn: async () => {
      if (!onlySeason) return [];
      if (isOffline) {
        return getDownloadedEpisodesForSeason(
          getDownloadedItems(),
          item.Id!,
          onlySeason.IndexNumber!,
        );
      }
      if (!api || !user?.Id || !item.Id || !onlySeason.Id) return [];

      const res = await getShowApi(api).getEpisodes({
        seriesId: item.Id,
        userId: user.Id,
        seasonId: onlySeason.Id,
        enableUserData: true,
        fields: ["MediaSources", "MediaStreams", "Overview", "Trickplay"],
      });
      return res.data.Items || [];
    },
    staleTime: isOffline ? Infinity : 60 * 1000,
    refetchInterval: !isOffline ? 60 * 1000 : undefined,
    enabled: !!item.Id && onlySeasonKey != null && (isOffline || !!api),
  });
  const episodesForSeason = episodesQuery.data ?? [];
  const episodeRow = episodeRowState(seasonsQuery, episodesQuery);

  // Find next unwatched episode
  const nextUnwatchedEpisode = useMemo(
    () => getSeriesPlaybackTarget(allEpisodes),
    [allEpisodes],
  );

  const onlySeasonName = onlySeason
    ? seasonLabel(t, onlySeason.Name, onlySeason.IndexNumber ?? undefined)
    : null;

  const handlePersonPress = useCallback(
    (personId: string) => {
      // The id comes from the server: encoded, it stays one path segment
      // whatever it contains.
      router.push(`/(auth)/persons/${encodeURIComponent(personId)}`);
    },
    [router],
  );

  // An episode, a season or the next episode: each opens its own page.
  const openItem = useCallback(
    (target: BaseItemDto) => {
      const navigation = getItemNavigation(target, from);
      router.push(navigation as any);
    },
    [from, router],
  );

  const handlePlayNextEpisode = useCallback(() => {
    if (nextUnwatchedEpisode) openItem(nextUnwatchedEpisode);
  }, [nextUnwatchedEpisode, openItem]);

  // A season's own page has its episodes to shuffle; here it is the series.
  const handleShuffle = useCallback(() => {
    if (!item.Id || allEpisodes.length === 0) return;
    startShuffle(allEpisodes, { isOffline });
  }, [item.Id, allEpisodes, isOffline, startShuffle]);

  // Get play button text
  const playButtonText = useMemo(() => {
    if (!nextUnwatchedEpisode) return t("common.play");

    const season = nextUnwatchedEpisode.ParentIndexNumber;
    const episode = nextUnwatchedEpisode.IndexNumber;
    const hasProgress =
      (nextUnwatchedEpisode.UserData?.PlaybackPositionTicks ?? 0) > 0;

    if (hasProgress) {
      return `${t("home.continue")} S${season}:E${episode}`;
    }
    return `${t("common.play")} S${season}:E${episode}`;
  }, [nextUnwatchedEpisode, t]);

  if (!item) return null;

  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      {/* Full-screen backdrop */}
      <View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
        }}
      >
        <ItemImage
          kind='backdrop'
          item={item}
          width={windowWidth}
          height={windowHeight}
          style={{ width: "100%", height: "100%" }}
        />
        {/* Gradient overlays for readability */}
        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.7)", "rgba(0,0,0,0.95)"]}
          locations={[0, 0.5, 1]}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: "70%",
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

      {/* Main content */}
      <ScrollView
        ref={mainScrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: insets.top + TOP_PADDING,
          paddingHorizontal: insets.left + HORIZONTAL_PADDING,
          paddingBottom: insets.bottom + scaleSize(60),
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Top section - Content + Poster */}
        <View
          style={{
            flexDirection: "row",
            minHeight: windowHeight * TV_DETAIL_HEADER_MIN_HEIGHT_RATIO,
          }}
        >
          {/* Left side - Content */}
          <View style={{ flex: 1, justifyContent: "center" }}>
            <TVSeriesHeader item={item} />

            {/* Action buttons */}
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: scaleSize(16),
                marginTop: scaleSize(32),
              }}
            >
              <TVButton
                onPress={handlePlayNextEpisode}
                hasTVPreferredFocus
                variant='primary'
                refSetter={setPlayButtonRef}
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
                  {playButtonText}
                </Text>
              </TVButton>

              {allEpisodes.length > 1 && (
                <TVButton onPress={handleShuffle} variant='primary'>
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

              {requestMore && (
                <TVButton onPress={requestMore} variant='primary'>
                  <SeerrRequestIcon size={scaleSize(28)} color='#000000' />
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: typography.callout,
                      fontWeight: "bold",
                      color: "#000000",
                      marginLeft: scaleSize(10),
                      maxWidth: ACTION_LABEL_MAX_WIDTH,
                    }}
                  >
                    {t("seerr.request_more")}
                  </Text>
                </TVButton>
              )}

              <TVPlayedButton item={item} />
              <TVFavoriteButton item={item} />
              {!isOffline && (
                <TVSeerrWatchlistButton entry={watchlistEntryOfItem(item)} />
              )}
            </View>
          </View>

          {/* Right side - Poster */}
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
                item={item}
                width={windowWidth * TV_DETAIL_POSTER_WIDTH_RATIO}
                height={windowWidth * TV_DETAIL_POSTER_WIDTH_RATIO * 1.5}
                style={{ width: "100%", height: "100%" }}
              />
            </View>
          </View>
        </View>

        {/* Seasons: a cover each, or the episodes of the only one */}
        <View style={{ marginTop: scaleSize(40), overflow: "visible" }}>
          <Text
            style={{
              fontSize: typography.heading,
              fontWeight: "600",
              color: "#FFFFFF",
              marginBottom: scaleSize(24),
              marginLeft: SCALE_PADDING,
            }}
          >
            {/* A blank line while the seasons are unknown, so the row
                does not move when the name arrives. */}
            {seasonsQuery.isPending
              ? "\u00a0"
              : (onlySeasonName ?? t("item_card.seasons"))}
          </Text>

          {/* Bidirectional focus guides - stacked together above the list */}
          {/* Downward: Play button → first card */}
          {firstEpisodeRef && (
            <TVFocusGuideView
              destinations={[firstEpisodeRef]}
              style={{ height: 1, width: "100%" }}
            />
          )}
          {/* Upward: cards → Play button */}
          {playButtonRef && (
            <TVFocusGuideView
              destinations={[playButtonRef]}
              style={{ height: 1, width: "100%" }}
            />
          )}

          {seasons.length > 1 ? (
            <TVSeasonRow
              seasons={seasons}
              onSeasonPress={openItem}
              firstSeasonRefSetter={setFirstEpisodeRef}
              horizontalPadding={HORIZONTAL_PADDING}
            />
          ) : (
            <TVEpisodeList
              episodes={episodesForSeason}
              onEpisodePress={openItem}
              onEpisodeLongPress={showItemActions}
              onFocus={handleEpisodeFocus}
              onBlur={handleEpisodeBlur}
              scrollViewRef={episodeListRef}
              firstEpisodeRefSetter={setFirstEpisodeRef}
              emptyText={
                episodeRow === "failed"
                  ? t("item_card.episodes_load_failed")
                  : t("item_card.no_episodes_for_this_season")
              }
              isLoading={episodeRow === "loading"}
              horizontalPadding={HORIZONTAL_PADDING}
            />
          )}
        </View>

        {/* Credits lines - creators, directors, writers */}
        <TVCastCrewText
          people={item.People}
          onPersonPress={isOffline ? undefined : handlePersonPress}
          style={{ marginTop: scaleSize(40), marginLeft: SCALE_PADDING }}
        />

        {!isOffline && (
          <TVSimilarItems
            item={item}
            horizontalPadding={HORIZONTAL_PADDING}
            titleInset={SCALE_PADDING}
            style={{ marginTop: scaleSize(40), overflow: "visible" }}
          />
        )}
      </ScrollView>
    </View>
  );
};
