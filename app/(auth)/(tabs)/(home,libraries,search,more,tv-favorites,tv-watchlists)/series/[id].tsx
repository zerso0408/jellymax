import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { useAtom } from "jotai";
import type React from "react";
import { useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Platform, useWindowDimensions, View } from "react-native";
import { OutputButton } from "@/components/cast/OutputButton";
import {
  SingleItemDownloadedIcon,
  SingleItemDownloadIcon,
} from "@/components/common/DownloadIcons";
import {
  HeaderButton,
  HeaderButtonGroup,
} from "@/components/common/HeaderButton";
import { HeaderIcon } from "@/components/common/HeaderIcon";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { DownloadItems } from "@/components/DownloadItem";
import { ItemActionRow } from "@/components/item/ItemActionRow";
import { ItemFacts } from "@/components/item/ItemFacts";
import { ItemHeroGenres } from "@/components/item/ItemHeroGenres";
import { ItemPeopleSections } from "@/components/item/ItemPeopleSections";
import { ParallaxScrollView } from "@/components/ParallaxPage";
import { SimilarItems } from "@/components/SimilarItems";
import { NextUp } from "@/components/series/NextUp";
import { SeasonCovers } from "@/components/series/SeasonCovers";
import {
  SeasonPicker,
  seasonIndexAtom,
} from "@/components/series/SeasonPicker";
import { SeriesHeader } from "@/components/series/SeriesHeader";
import { SeriesPlayButton } from "@/components/series/SeriesPlayButton";
import { TVSeriesPage } from "@/components/series/TVSeriesPage";
import { useSeriesQueries } from "@/components/series/useSeriesQueries";
import { SyncPlayButton } from "@/components/syncplay/SyncPlayButton";
import {
  LARGE_ITEM_HERO_RATIO,
  LARGE_ITEM_HERO_SHARE,
  LARGE_ITEM_PLAY_WIDTH,
  LARGE_WINDOW_ACTION_ROW_MAX_WIDTH,
  LARGE_WINDOW_ACTION_ROW_MIN_WIDTH,
  LARGE_WINDOW_PLAY_ROW_GAP,
} from "@/constants/HomeLayout";
import { LOGO_HEIGHT } from "@/constants/Images";
import { useLargeWindow } from "@/hooks/useLargeWindow";
import { useLeaveWhenGone } from "@/hooks/useLeaveWhenGone";
import { playableQueueItems, useShuffleQueue } from "@/hooks/useShuffleQueue";
import { usePaneWidth } from "@/hooks/useSidebarPane";
import { apiAtom } from "@/providers/JellyfinProvider";
import { OfflineModeProvider } from "@/providers/OfflineModeProvider";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { storage } from "@/utils/mmkv";
import { getSeriesPlaybackTarget } from "@/utils/seriesPlaybackTarget";

// Height of the backdrop header, in layout points.
const HEADER_HEIGHT = 400;
/** The page's inset in a large window: SeriesHeader's px-4. */
const WIDE_INSET = 16;
/** Between the genres under the logo and Play. */
const WIDE_LOGO_GAP = 20;

const page: React.FC = () => {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const params = useLocalSearchParams();
  const {
    id: seriesId,
    seasonIndex,
    offline: offlineParam,
  } = params as {
    id: string;
    seasonIndex?: string;
    offline?: string;
  };

  const isOffline = offlineParam === "true";
  const [, setSeasonIndexState] = useAtom(seasonIndexAtom);
  const processedSeasonRequest = useRef<string | null>(null);
  const requestedSeasonIndex = useMemo(() => {
    if (seasonIndex === undefined) return undefined;
    const requested = Number(seasonIndex);
    return Number.isFinite(requested) ? requested : undefined;
  }, [seasonIndex]);

  const [api] = useAtom(apiAtom);
  const { isLarge } = useLargeWindow();
  // As on a film's page: the poster over most of the page, Play and the
  // actions on one line where the page beside the sidebar has the room.
  const paneWidth = usePaneWidth();
  const contentWidth = paneWidth - WIDE_INSET * 2;
  const actionsBesidePlay =
    contentWidth >=
    LARGE_ITEM_PLAY_WIDTH +
      LARGE_WINDOW_PLAY_ROW_GAP +
      LARGE_WINDOW_ACTION_ROW_MIN_WIDTH;
  const heroHeight = isLarge
    ? Math.round(
        Math.min(
          paneWidth * LARGE_ITEM_HERO_RATIO,
          windowHeight * LARGE_ITEM_HERO_SHARE,
        ),
      )
    : HEADER_HEIGHT;
  const { startShuffle } = useShuffleQueue();

  // The series and its episodes, from the server or, offline, from the
  // downloads. Covered by components/series/useSeriesQueries.test.tsx.
  const { item, allEpisodes, isLoading } = useSeriesQueries(
    seriesId,
    isOffline,
  );

  // Offline, the series is nothing but its downloaded episodes, so the series
  // query answers null once the last one is deleted. There is nothing left to
  // show here: go back to the downloads instead of leaving an empty screen.
  useLeaveWhenGone(isOffline && item === null);

  // For offline mode, use stored base64 image
  const base64Image = useMemo(() => {
    if (isOffline) {
      return storage.getString(seriesId);
    }
    return null;
  }, [isOffline, seriesId]);

  const backdropUrl = useMemo(() => {
    if (isOffline && base64Image) {
      return `data:image/jpeg;base64,${base64Image}`;
    }
    return getItemImageUrl(api, item, "backdrop", {
      width: windowWidth,
      height: HEADER_HEIGHT,
    });
  }, [isOffline, base64Image, api, item, windowWidth]);

  const logoUrl = useMemo(() => {
    if (isOffline) {
      return null; // No logo in offline mode
    }
    return getItemImageUrl(api, item, "logo", {
      height: LOGO_HEIGHT,
    });
  }, [isOffline, api, item]);

  useEffect(() => {
    if (requestedSeasonIndex === undefined) {
      processedSeasonRequest.current = null;
      return;
    }
    if (allEpisodes === undefined) return;

    const requestKey = `${seriesId}:${requestedSeasonIndex}`;
    if (processedSeasonRequest.current === requestKey) return;
    processedSeasonRequest.current = requestKey;

    const seasonExists = allEpisodes.some(
      (episode) => episode.ParentIndexNumber === requestedSeasonIndex,
    );
    if (!seasonExists) return;

    setSeasonIndexState((state) => {
      if (state[seriesId] === requestedSeasonIndex) return state;
      return { ...state, [seriesId]: requestedSeasonIndex };
    });
  }, [allEpisodes, requestedSeasonIndex, seriesId, setSeasonIndexState]);

  const initialSeasonIndex = useMemo(() => {
    if (requestedSeasonIndex !== undefined) return requestedSeasonIndex;
    return (
      getSeriesPlaybackTarget(allEpisodes ?? [])?.ParentIndexNumber ?? undefined
    );
  }, [allEpisodes, requestedSeasonIndex]);

  useEffect(() => {
    // The TV page has its own Shuffle button, with a choice of season.
    // startShuffle is covered by hooks/useLibraryPlayQueue.test.tsx.
    // Counted the way the queue is built: a series of placeholders for
    // missing episodes has nothing to shuffle, and one episode is no shuffle.
    const shuffleButton =
      !Platform.isTV &&
      allEpisodes &&
      playableQueueItems(allEpisodes).length > 1 ? (
        <HeaderButton
          onPress={() => startShuffle(allEpisodes, { isOffline })}
          accessibilityRole='button'
          accessibilityLabel={t("player.shuffle")}
        >
          <HeaderIcon name='shuffle' />
        </HeaderButton>
      ) : null;

    // The other header buttons need the server; shuffling downloads does not.
    if (isOffline) {
      navigation.setOptions({
        headerRight: () => shuffleButton,
      });
      return;
    }

    navigation.setOptions({
      headerRight: () =>
        !isLoading && item && allEpisodes && allEpisodes.length > 0 ? (
          <HeaderButtonGroup>
            {!Platform.isTV && <OutputButton offline={isOffline} />}
            {shuffleButton}
            {!Platform.isTV && !isOffline && (
              <SyncPlayButton items={allEpisodes} title={item.Name} />
            )}
          </HeaderButtonGroup>
        ) : null,
    });
  }, [allEpisodes, isLoading, item, isOffline, startShuffle]);

  if (!item) return null;

  // TV version
  if (Platform.isTV) {
    return (
      <OfflineModeProvider isOffline={isOffline}>
        <TVSeriesPage
          item={item}
          allEpisodes={allEpisodes}
          isLoading={isLoading}
        />
      </OfflineModeProvider>
    );
  }

  return (
    <OfflineModeProvider isOffline={isOffline}>
      <ParallaxScrollView
        headerHeight={heroHeight}
        headerImage={
          backdropUrl ? (
            <View style={{ flex: 1 }}>
              <Image
                source={{
                  uri: backdropUrl,
                }}
                style={{
                  width: "100%",
                  height: "100%",
                }}
              />
              {isLarge && (
                <LinearGradient
                  colors={["transparent", "rgba(0,0,0,0.45)", "#000000"]}
                  locations={[0.35, 0.72, 1]}
                  style={{ position: "absolute", inset: 0 }}
                />
              )}
            </View>
          ) : (
            <View
              style={{
                width: "100%",
                height: "100%",
                backgroundColor: "#1a1a1a",
              }}
            />
          )
        }
        logo={
          logoUrl && !isLarge ? (
            <Image
              source={{
                uri: logoUrl,
              }}
              style={{
                height: LOGO_HEIGHT,
                width: "100%",
              }}
              contentFit='contain'
            />
          ) : undefined
        }
      >
        <View className='flex flex-col pt-4'>
          {isLarge && (
            // The logo and the genres on the poster's lower part, over the
            // page's fade, held just above Play by a row of no height.
            <View style={{ height: 0 }}>
              <View
                style={{
                  position: "absolute",
                  left: WIDE_INSET,
                  right: WIDE_INSET,
                  bottom: WIDE_LOGO_GAP,
                  alignItems: "center",
                  gap: 14,
                }}
              >
                {logoUrl ? (
                  <Image
                    source={{ uri: logoUrl }}
                    style={{
                      height: LOGO_HEIGHT,
                      width: "60%",
                      maxWidth: 560,
                    }}
                    contentFit='contain'
                  />
                ) : (
                  <Text
                    numberOfLines={2}
                    style={{
                      fontSize: 40,
                      fontWeight: "800",
                      textAlign: "center",
                    }}
                  >
                    {item.Name}
                  </Text>
                )}
                <ItemHeroGenres item={item} />
              </View>
            </View>
          )}
          <SeriesHeader
            item={item}
            wide={isLarge}
            actions={
              allEpisodes && allEpisodes.length > 0 ? (
                // Play and what a user does with the series, as on a film's
                // page: the header keeps Cast, Shuffle and SyncPlay.
                <View
                  className='mb-4'
                  style={
                    // A large window has room for both on one line, as on a
                    // film's page; beside the sidebar they were pressed into
                    // one another, so there the actions go under Play.
                    isLarge
                      ? actionsBesidePlay
                        ? {
                            flexDirection: "row",
                            alignItems: "center",
                            gap: LARGE_WINDOW_PLAY_ROW_GAP,
                          }
                        : { gap: 14 }
                      : undefined
                  }
                >
                  <View
                    style={
                      isLarge
                        ? {
                            width: Math.min(
                              LARGE_ITEM_PLAY_WIDTH,
                              contentWidth,
                            ),
                          }
                        : undefined
                    }
                  >
                    <SeriesPlayButton
                      episodes={allEpisodes}
                      isOffline={isOffline}
                    />
                  </View>
                  <View
                    style={
                      isLarge
                        ? actionsBesidePlay
                          ? {
                              flex: 1,
                              maxWidth: LARGE_WINDOW_ACTION_ROW_MAX_WIDTH,
                            }
                          : {
                              width: Math.min(
                                LARGE_WINDOW_ACTION_ROW_MAX_WIDTH,
                                contentWidth,
                              ),
                            }
                        : undefined
                    }
                  >
                    <ItemActionRow
                      item={item}
                      isOffline={isOffline}
                      download={
                        isOffline ? undefined : (
                          <DownloadItems
                            size='large'
                            title={t("item_card.download.download_series")}
                            items={allEpisodes}
                            MissingDownloadIconComponent={
                              SingleItemDownloadIcon
                            }
                            DownloadedIconComponent={SingleItemDownloadedIcon}
                          />
                        )
                      }
                    />
                  </View>
                </View>
              ) : undefined
            }
          />
          {!isOffline && (
            <View className='mb-4'>
              <NextUp seriesId={seriesId} />
            </View>
          )}
          {/* The seasons as covers, each opening its own page, as on TV;
              offline there is no season page to open, so the phone's picker
              lists the downloaded episodes here. */}
          {!isOffline ? (
            <>
              <SeasonCovers series={item} className='mb-4' />
              <ItemFacts item={item} className='px-4 mb-4' />
              <ItemPeopleSections item={item} />
            </>
          ) : (
            allEpisodes !== undefined && (
              <SeasonPicker
                item={item}
                initialSeasonIndex={initialSeasonIndex}
              />
            )
          )}
          {!isOffline && <SimilarItems item={item} className='mt-4' />}
        </View>
      </ParallaxScrollView>
    </OfflineModeProvider>
  );
};

export default page;
