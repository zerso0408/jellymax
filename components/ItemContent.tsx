import type {
  BaseItemDto,
  MediaSourceInfo,
} from "@jellyfin/sdk/lib/generated-client/models";
import { useQueryClient } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation } from "expo-router";
import { useAtom } from "jotai";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Platform, useWindowDimensions, View } from "react-native";
import { type Bitrate } from "@/components/BitrateSelector";
import { OutputButton } from "@/components/cast/OutputButton";
import { hasLiquidGlass } from "@/components/common/GlassSurface";
import { HeaderButtonGroup } from "@/components/common/HeaderButton";
import { ItemImage } from "@/components/common/ItemImage";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { ItemCollections } from "@/components/ItemCollections";
import { ItemActionRow } from "@/components/item/ItemActionRow";
import { ItemCredits } from "@/components/item/ItemCredits";
import { ItemFacts } from "@/components/item/ItemFacts";
import { ItemPeopleSections } from "@/components/item/ItemPeopleSections";
import { UnplayableNotice } from "@/components/item/UnplayableNotice";
import { MediaSourceButton } from "@/components/MediaSourceButton";
import { OverviewText } from "@/components/OverviewText";
import { ParallaxScrollView } from "@/components/ParallaxPage";
import { PlayButton } from "@/components/PlayButton";
import { SimilarItems } from "@/components/SimilarItems";
import { SeasonEpisodesCarousel } from "@/components/series/SeasonEpisodesCarousel";
import { SyncPlayButton } from "@/components/syncplay/SyncPlayButton";
import { SyncPlayQueueButton } from "@/components/syncplay/SyncPlayQueueButton";
import { Colors } from "@/constants/Colors";
import {
  LARGE_ITEM_HERO_RATIO,
  LARGE_ITEM_HERO_SHARE,
  LARGE_ITEM_PLAY_WIDTH,
  LARGE_WINDOW_ACTION_ROW_MAX_WIDTH,
  LARGE_WINDOW_ACTION_ROW_MIN_WIDTH,
  LARGE_WINDOW_OVERVIEW_CHARACTER_LIMIT,
  LARGE_WINDOW_PLAY_ROW_GAP,
} from "@/constants/HomeLayout";
import { LOGO_HEIGHT } from "@/constants/Images";
import { WEB_HEADER_INSET } from "@/constants/WebHeader";
import { useEndsAt } from "@/hooks/useEndsAt";
import { useItemQueryOptions } from "@/hooks/useItemQuery";
import { useKidsMode } from "@/hooks/useKidsMode";
import { useLargeWindow } from "@/hooks/useLargeWindow";
import { useOrientation } from "@/hooks/useOrientation";
import { usePlayOptions } from "@/hooks/usePlayOptions";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { usePaneWidth } from "@/hooks/useSidebarPane";
import { useVersionItemState } from "@/hooks/useVersionItem";
import * as ScreenOrientation from "@/packages/expo-screen-orientation";
import { useDownload } from "@/providers/DownloadProvider";
import { apiAtom } from "@/providers/JellyfinProvider";
import { useOfflineMode } from "@/providers/OfflineModeProvider";
import { useSettings } from "@/utils/atoms/settings";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import {
  canPlayInRemoteSession,
  isPlayableItem,
} from "@/utils/jellyfin/media/isPlayableItem";
import { getPlayingRunTimeTicks } from "@/utils/jellyfin/mediaSourceVersion";
import { mediaFormatBadges } from "@/utils/mediaFormatBadges";
import { ItemHeader } from "./ItemHeader";
import { ItemHeroGenres } from "./item/ItemHeroGenres";
import { PlayInRemoteSessionButton } from "./PlayInRemoteSession";
import { Ratings } from "./Ratings";
import { EpisodeTitleHeader } from "./series/EpisodeTitleHeader";

const ItemContentTV = Platform.isTV
  ? require("./ItemContent.tv").ItemContentTV
  : null;

// Header heights, in layout points.
const HEADER_HEIGHT = 350;
const MOVIE_HEADER_HEIGHT = 500;
const LANDSCAPE_HEADER_HEIGHT = 230;

// In the browser and the desktop app the text starts where the rows and the
// header's back button do.
const WIDE_CONTENT_INSET = Platform.OS === "web" ? WEB_HEADER_INSET : 32;
/** Between the genres under the logo and Play. */
const WIDE_LOGO_GAP = 20;

export type SelectedOptions = {
  bitrate: Bitrate;
  mediaSource: MediaSourceInfo | undefined;
  audioIndex: number | undefined;
  subtitleIndex: number;
};

interface ItemContentProps {
  item?: BaseItemDto | null;
  itemWithSources?: BaseItemDto | null;
  isLoading?: boolean;
}

// Mobile-specific implementation
const ItemContentMobile: React.FC<ItemContentProps> = ({
  item,
  itemWithSources,
}) => {
  const [api] = useAtom(apiAtom);
  const isOffline = useOfflineMode();
  const { getDownloadedItemById } = useDownload();
  // A download pins the tracks it was pulled with, and only the record knows
  // them: resolving against the server media source hands back an index for a
  // stream the local file may not contain.
  const downloadedTracks =
    isOffline && item?.Id
      ? getDownloadedItemById(item.Id)?.userData
      : undefined;
  const { settings } = useSettings();
  const { orientation } = useOrientation();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const kidsMode = useKidsMode();

  // Play and its neighbours look the same on every item, whatever its
  // artwork's colors: on Liquid Glass (iOS 26) white on the system's glass,
  // elsewhere a white pill with black on it.
  const actionColors = useMemo(
    () => ({
      primary: Colors.primary,
      text: hasLiquidGlass ? "#FFFFFF" : Colors.onPrimary,
    }),
    [],
  );

  const [loadingLogo, setLoadingLogo] = useState(true);
  const [headerHeight, setHeaderHeight] = useState(HEADER_HEIGHT);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { isLarge } = useLargeWindow();
  // The large layout goes by the whole window; beside the sidebar the page
  // has less, and the poster and Play are sized by what it has.
  const contentWidth = usePaneWidth() - WIDE_CONTENT_INSET * 2;
  const actionsBesidePlay =
    contentWidth >=
    LARGE_ITEM_PLAY_WIDTH +
      LARGE_WINDOW_PLAY_ROW_GAP +
      LARGE_WINDOW_ACTION_ROW_MIN_WIDTH;

  // The header image is requested for the portrait header in either
  // orientation. The orientation settles a render after mount, so a request
  // sized by the live header would be sent twice, and the portrait header is
  // the taller one: an image that covers it covers the landscape one too.
  const headerImageHeight =
    item?.Type === "Movie" ? MOVIE_HEADER_HEIGHT : HEADER_HEIGHT;

  const {
    selectedOptions,
    pickOptions,
    isVersionPending: isChoicePending,
    choosesVersion,
  } = usePlayOptions({
    item,
    itemWithSources,
    settings,
    offline: isOffline,
    downloadedTracks,
  });

  // On Jellyfin 12 each version keeps its own resume point and played state.
  // A downloaded item keeps the page as it was: Play can open the download,
  // whose position is the item's, not the selected version's.
  const isDownloaded = !!item?.Id && !!getDownloadedItemById(item.Id);
  const { versionItem, isPending: isVersionPending } = useVersionItemState(
    item,
    itemWithSources?.MediaSources,
    isDownloaded ? undefined : selectedOptions?.mediaSource?.Id,
  );
  // The page's full query carries what the player reads (MediaSources, MediaStreams,
  // Chapters, Trickplay), so Play hands the player that item instead of having it
  // fetched a second time. A version's resume point is against its own runtime.
  const withVersion = useCallback(
    (base: BaseItemDto): BaseItemDto =>
      versionItem && versionItem !== item
        ? {
            ...base,
            RunTimeTicks: getPlayingRunTimeTicks(base, versionItem),
            UserData: versionItem.UserData,
          }
        : base,
    [item, versionItem],
  );
  const playBaseItem = itemWithSources ?? item;
  // Resolution, dynamic range and sound as badges beside the ratings, as on
  // TV, in place of a section of the file's technical details.
  const mediaFormats = useMemo(
    () =>
      mediaFormatBadges(
        selectedOptions?.mediaSource?.MediaStreams,
        selectedOptions?.audioIndex,
      ),
    [selectedOptions?.mediaSource?.MediaStreams, selectedOptions?.audioIndex],
  );

  const playButtonItem = useMemo(
    () => (playBaseItem ? withVersion(playBaseItem) : playBaseItem),
    [playBaseItem, withVersion],
  );
  const endsAt = useEndsAt(
    playButtonItem?.RunTimeTicks,
    playButtonItem?.UserData?.PlaybackPositionTicks,
  );

  // Play before the full query answered waits for that same request: the key and
  // function are the page's own, so a request in flight is shared, not repeated.
  const queryClient = useQueryClient();
  const fullItemQuery = useItemQueryOptions(
    item?.Id,
    isOffline,
    undefined,
    [],
    {
      gcTime: 0,
    },
  );
  const loadCompleteItem = useCallback(async () => {
    const full = await queryClient.fetchQuery(fullItemQuery);
    return full ? withVersion(full) : null;
  }, [queryClient, fullItemQuery, withVersion]);

  const logoUrl = useMemo(
    () =>
      getItemImageUrl(api, item, "logo", {
        height: LOGO_HEIGHT,
      }),
    [api, item],
  );

  const onLogoLoad = React.useCallback(() => {
    setLoadingLogo(false);
  }, []);

  const loading = useMemo(() => {
    return Boolean(logoUrl && loadingLogo);
  }, [loadingLogo, logoUrl]);

  useEffect(() => {
    if (!Platform.isTV && itemWithSources) {
      navigation.setOptions({
        headerRight: () =>
          item && (
            <HeaderButtonGroup>
              <OutputButton offline={isOffline} />
              {/* A group plays from the server: a downloaded copy has
                  nothing to start one with. */}
              {item.Type !== "Program" && !isOffline && (
                <SyncPlayButton items={[item]} title={item.Name} />
              )}
              {/* Playing it elsewhere stays up here, where it is out of
                  the way; what the user does with the item itself is the
                  action row under Play. */}
              {item.Type !== "Program" &&
                canPlayInRemoteSession(item) &&
                !kidsMode &&
                !settings.hideRemoteSessionButton && (
                  <PlayInRemoteSessionButton item={item} size='large' />
                )}
            </HeaderButtonGroup>
          ),
      });
    }
  }, [
    item,
    navigation,
    kidsMode,
    itemWithSources,
    isOffline,
    settings.hideRemoteSessionButton,
  ]);

  useEffect(() => {
    if (item) {
      if (orientation !== ScreenOrientation.OrientationLock.PORTRAIT_UP)
        setHeaderHeight(LANDSCAPE_HEADER_HEIGHT);
      else if (item.Type === "Movie") setHeaderHeight(MOVIE_HEADER_HEIGHT);
      else setHeaderHeight(HEADER_HEIGHT);
    }
  }, [item, orientation]);

  if (!item || !selectedOptions) return null;

  // In a large window (iPad, Mac) the page is laid out as Apple's TV app
  // lays it: the poster over most of the page, the logo and the genres
  // centred on its lower part, Play and the actions under them, then the
  // overview, the ratings and the credits.
  const wideHeaderHeight = Math.round(
    Math.min(
      (contentWidth + WIDE_CONTENT_INSET * 2) * LARGE_ITEM_HERO_RATIO,
      windowHeight * LARGE_ITEM_HERO_SHARE,
    ),
  );

  const header = (
    <ItemHeader
      item={item}
      formats={isOffline ? undefined : mediaFormats}
      endsAt={endsAt}
      className='mb-2'
    />
  );

  // A Book, a Season or a folder can land on this page (home rows, the
  // libraries tab, a deep link) but has no stream: say so rather than offer
  // a Play button that cannot work.
  const playRow = isPlayableItem(item) ? (
    <View className='flex flex-row px-0 mb-2 justify-between space-x-2'>
      <PlayButton
        selectedOptions={selectedOptions}
        item={playButtonItem ?? item}
        itemIsComplete={!!itemWithSources}
        loadCompleteItem={loadCompleteItem}
        colors={actionColors}
        solid
        // The resume point shown is still the primary version's.
        disabled={isVersionPending || isChoicePending}
      />
      <View className='w-1' />
      <SyncPlayQueueButton
        items={[item]}
        color={actionColors.primary}
        iconColor={actionColors.text}
        // Its own gap to the next button, the one Play has: it is only
        // there in a group, so a spacer in the row would be there always.
        trailingGap={12}
      />
      {!isOffline && (
        <MediaSourceButton
          selectedOptions={selectedOptions}
          setSelectedOptions={pickOptions}
          keepsVersion={choosesVersion}
          item={itemWithSources}
          colors={actionColors}
        />
      )}
    </View>
  ) : (
    <UnplayableNotice item={item} className='mb-2' />
  );

  const actionRow = item.Type !== "Program" && (
    <ItemActionRow
      item={item}
      versionItem={versionItem}
      isVersionPending={isVersionPending}
      itemWithSources={itemWithSources}
      isOffline={isOffline}
    />
  );

  const belowColumns = (
    <>
      {item.Type !== "Program" && (
        <>
          <ItemPeopleSections item={item} />

          {!isOffline && <ItemCollections itemId={item.Id} />}

          {!isOffline && <SimilarItems item={item} />}
        </>
      )}
    </>
  );

  const logo = logoUrl ? (
    <Image
      source={{
        uri: logoUrl,
      }}
      style={{
        height: LOGO_HEIGHT,
        width: "100%",
      }}
      contentFit='contain'
      contentPosition='center'
      onLoad={onLogoLoad}
      onError={onLogoLoad}
    />
  ) : (
    <View />
  );

  return (
    <View
      className='flex-1 relative'
      style={{
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <ParallaxScrollView
        className='flex-1'
        headerHeight={isLarge ? wideHeaderHeight : headerHeight}
        headerImage={
          <View style={[{ flex: 1 }]}>
            <ItemImage
              kind={
                isLarge || (item.Type === "Movie" && logoUrl)
                  ? "backdrop"
                  : "primary"
              }
              item={item}
              width={windowWidth}
              height={isLarge ? wideHeaderHeight : headerImageHeight}
              style={{
                width: "100%",
                height: "100%",
              }}
            />
            {isLarge && (
              <>
                {/* Dark from the middle down: the logo, the genres and Play
                    read over any poster, and it runs into the page. */}
                <LinearGradient
                  colors={["transparent", "rgba(0,0,0,0.45)", "#000000"]}
                  locations={[0.35, 0.72, 1]}
                  style={{ position: "absolute", inset: 0 }}
                />
              </>
            )}
          </View>
        }
        logo={isLarge ? undefined : logo}
      >
        {isLarge ? (
          <View className='flex flex-col bg-transparent shrink'>
            <View
              style={{
                paddingHorizontal: WIDE_CONTENT_INSET,
                marginBottom: 16,
              }}
            >
              {/* The logo and the genres stand on the poster's lower part,
                  over the page's own fade into black: drawn in the header,
                  that fade dimmed them. A row of no height holds them just
                  above Play. */}
              <View style={{ height: 0 }}>
                <View
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: WIDE_LOGO_GAP,
                    alignItems: "center",
                    gap: 14,
                  }}
                >
                  {logoUrl ? (
                    <View style={{ width: "60%", maxWidth: 560 }}>{logo}</View>
                  ) : (
                    <Text
                      numberOfLines={2}
                      style={{
                        fontSize: 40,
                        fontWeight: "800",
                        textAlign: "center",
                      }}
                    >
                      {item.Type === "Episode"
                        ? (item.SeriesName ?? item.Name)
                        : item.Name}
                    </Text>
                  )}
                  <ItemHeroGenres item={item} />
                </View>
              </View>
              {/* Play with the gear beside it and what one does with the
                  item on one line, where the page has the width; beside the
                  sidebar they were pressed into one another, so there the
                  actions go under Play. */}
              <View
                style={
                  actionsBesidePlay
                    ? {
                        flexDirection: "row",
                        alignItems: "center",
                        gap: LARGE_WINDOW_PLAY_ROW_GAP,
                      }
                    : { gap: 14 }
                }
              >
                <View
                  style={{
                    width: Math.min(LARGE_ITEM_PLAY_WIDTH, contentWidth),
                  }}
                >
                  {playRow}
                  {/* When it ends, small under Play, where one decides to
                      start it. */}
                  {endsAt && item.Type !== "Episode" ? (
                    <Text
                      style={{
                        fontSize: 12,
                        color: "#a3a3a3",
                        textAlign: "center",
                      }}
                    >
                      {endsAt}
                    </Text>
                  ) : null}
                </View>
                <View
                  style={
                    actionsBesidePlay
                      ? { flex: 1, maxWidth: LARGE_WINDOW_ACTION_ROW_MAX_WIDTH }
                      : {
                          width: Math.min(
                            LARGE_WINDOW_ACTION_ROW_MAX_WIDTH,
                            contentWidth,
                          ),
                        }
                  }
                >
                  {actionRow}
                </View>
              </View>
              {item.Type === "Episode" && (
                <EpisodeTitleHeader
                  item={item}
                  endsAt={endsAt}
                  className='mt-4'
                />
              )}
              <OverviewText
                text={item.Overview}
                characterLimit={LARGE_WINDOW_OVERVIEW_CHARACTER_LIMIT}
                className='mt-4 mb-2'
              />
              {/* The year, the end and the ratings in one line under the
                  overview, as Apple's TV app has them. */}
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  columnGap: 12,
                  rowGap: 4,
                }}
              >
                {item.Type !== "Episode" && item.ProductionYear ? (
                  <Text style={{ fontSize: 14, color: "#d4d4d4" }}>
                    {item.ProductionYear}
                  </Text>
                ) : null}
                {/* The quality is one of the facts below, the end under
                    Play: on this line they made it too full. */}
                {/* The age rating stands beside the genres on the poster. */}
                <Ratings item={item} plain hideOfficialRating />
              </View>
            </View>
            {/* The season's other episodes before the credits: what one
                watches next matters more than who directed this one. The
                row brings its own inset. */}
            {item.Type === "Episode" && (
              <SeasonEpisodesCarousel item={item} loading={loading} />
            )}
            <View
              style={{
                paddingHorizontal: WIDE_CONTENT_INSET,
                marginTop: 12,
                marginBottom: 16,
              }}
            >
              <ItemFacts
                item={item}
                formats={isOffline ? undefined : mediaFormats}
              />
            </View>
            {belowColumns}
          </View>
        ) : (
          <View className='flex flex-col bg-transparent shrink'>
            <View className='flex flex-col px-4 w-full pt-2 mb-2 shrink'>
              {header}
              {playRow}
              {actionRow}
            </View>
            {item.Type === "Episode" && (
              <SeasonEpisodesCarousel item={item} loading={loading} />
            )}

            <OverviewText text={item.Overview} className='px-4 mb-4' />

            <ItemCredits people={item.People} className='px-4 mb-4' />

            {item.Type !== "Program" && (
              <>
                <ItemPeopleSections item={item} />

                {!isOffline && <ItemCollections itemId={item.Id} />}

                {!isOffline && <SimilarItems item={item} />}
              </>
            )}
          </View>
        )}
      </ParallaxScrollView>
    </View>
  );
};

// Memoize the mobile component
const MemoizedItemContentMobile = React.memo(ItemContentMobile);

// Exported component that renders TV or mobile version based on platform
export const ItemContent: React.FC<ItemContentProps> = (props) => {
  if (Platform.isTV && ItemContentTV) {
    return <ItemContentTV {...props} />;
  }
  return <MemoizedItemContentMobile {...props} />;
};
