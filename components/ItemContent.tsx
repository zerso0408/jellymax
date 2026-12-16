import type {
  BaseItemDto,
  MediaSourceInfo,
} from "@jellyfin/sdk/lib/generated-client/models";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigation } from "expo-router";
import { useAtom } from "jotai";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Platform, useWindowDimensions, View } from "react-native";
import { type Bitrate } from "@/components/BitrateSelector";
import { OutputButton } from "@/components/cast/OutputButton";
import { HeaderButtonGroup } from "@/components/common/HeaderButton";
import { ItemImage } from "@/components/common/ItemImage";
import { Image } from "@/components/common/ServerImage";
import { ItemCollections } from "@/components/ItemCollections";
import { ItemActionRow } from "@/components/item/ItemActionRow";
import { ItemCredits } from "@/components/item/ItemCredits";
import { ItemPeopleSections } from "@/components/item/ItemPeopleSections";
import { UnplayableNotice } from "@/components/item/UnplayableNotice";
import { MediaSourceButton } from "@/components/MediaSourceButton";
import { OverviewText } from "@/components/OverviewText";
import { ParallaxScrollView } from "@/components/ParallaxPage";
import { PlayButton } from "@/components/PlayButton";
import { SimilarItems } from "@/components/SimilarItems";
import { CurrentSeries } from "@/components/series/CurrentSeries";
import { SeasonEpisodesCarousel } from "@/components/series/SeasonEpisodesCarousel";
import { SyncPlayButton } from "@/components/syncplay/SyncPlayButton";
import { SyncPlayQueueButton } from "@/components/syncplay/SyncPlayQueueButton";
import { Colors } from "@/constants/Colors";
import { LOGO_HEIGHT } from "@/constants/Images";
import useDefaultPlaySettings from "@/hooks/useDefaultPlaySettings";
import { useItemQueryOptions } from "@/hooks/useItemQuery";
import { useOrientation } from "@/hooks/useOrientation";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useVersionItemState } from "@/hooks/useVersionItem";
import * as ScreenOrientation from "@/packages/expo-screen-orientation";
import { useDownload } from "@/providers/DownloadProvider";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { useOfflineMode } from "@/providers/OfflineModeProvider";
import { useSettings } from "@/utils/atoms/settings";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import {
  canPlayInRemoteSession,
  isPlayableItem,
} from "@/utils/jellyfin/media/isPlayableItem";
import { getPlayingRunTimeTicks } from "@/utils/jellyfin/mediaSourceVersion";
import { ItemHeader } from "./ItemHeader";
import { ItemTechnicalDetails } from "./ItemTechnicalDetails";
import { PlayInRemoteSessionButton } from "./PlayInRemoteSession";

const ItemContentTV = Platform.isTV
  ? require("./ItemContent.tv").ItemContentTV
  : null;

// Header heights, in layout points.
const HEADER_HEIGHT = 350;
const MOVIE_HEADER_HEIGHT = 500;
const LANDSCAPE_HEADER_HEIGHT = 230;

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
  const [user] = useAtom(userAtom);

  // Play and its neighbours wear the app's accent, so the page's main action
  // stands out the same on every item, whatever its artwork's colors.
  const actionColors = useMemo(
    () => ({ primary: Colors.primary, text: "#FFFFFF" }),
    [],
  );

  const [loadingLogo, setLoadingLogo] = useState(true);
  const [headerHeight, setHeaderHeight] = useState(HEADER_HEIGHT);
  const { width: windowWidth } = useWindowDimensions();

  // The header image is requested for the portrait header in either
  // orientation. The orientation settles a render after mount, so a request
  // sized by the live header would be sent twice, and the portrait header is
  // the taller one: an image that covers it covers the landscape one too.
  const headerImageHeight =
    item?.Type === "Movie" ? MOVIE_HEADER_HEIGHT : HEADER_HEIGHT;

  const [selectedOptions, setSelectedOptions] = useState<
    SelectedOptions | undefined
  >(undefined);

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
  const playButtonItem = useMemo(
    () => (playBaseItem ? withVersion(playBaseItem) : playBaseItem),
    [playBaseItem, withVersion],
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

  // Use itemWithSources for play settings since it has MediaSources data
  const {
    defaultAudioIndex,
    defaultBitrate,
    defaultMediaSource,
    defaultSubtitleIndex,
  } = useDefaultPlaySettings(itemWithSources ?? item, settings);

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

  // Needs to automatically change the selected to the default values for default indexes.
  useEffect(() => {
    setSelectedOptions(() => ({
      bitrate: defaultBitrate,
      mediaSource: defaultMediaSource ?? undefined,
      subtitleIndex:
        downloadedTracks?.subtitleStreamIndex ?? defaultSubtitleIndex ?? -1,
      audioIndex: downloadedTracks?.audioStreamIndex ?? defaultAudioIndex,
    }));
  }, [
    defaultAudioIndex,
    defaultBitrate,
    defaultSubtitleIndex,
    defaultMediaSource,
    downloadedTracks,
  ]);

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
                user?.Policy?.IsAdministrator &&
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
    user,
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
        headerHeight={headerHeight}
        headerImage={
          <View style={[{ flex: 1 }]}>
            <ItemImage
              kind={item.Type === "Movie" && logoUrl ? "backdrop" : "primary"}
              item={item}
              width={windowWidth}
              height={headerImageHeight}
              style={{
                width: "100%",
                height: "100%",
              }}
            />
          </View>
        }
        logo={
          logoUrl ? (
            <Image
              source={{
                uri: logoUrl,
              }}
              style={{
                height: LOGO_HEIGHT,
                width: "100%",
              }}
              contentFit='contain'
              onLoad={onLogoLoad}
              onError={onLogoLoad}
            />
          ) : (
            <View />
          )
        }
      >
        <View className='flex flex-col bg-transparent shrink'>
          <View className='flex flex-col px-4 w-full pt-2 mb-2 shrink'>
            <ItemHeader item={item} className='mb-2' />

            {/* A Book, a Season or a folder can land on this page (home
                rows, the libraries tab, a deep link) but has no stream:
                say so rather than offer a Play button that cannot work. */}
            {isPlayableItem(item) ? (
              <View className='flex flex-row px-0 mb-2 justify-between space-x-2'>
                <PlayButton
                  selectedOptions={selectedOptions}
                  item={playButtonItem ?? item}
                  itemIsComplete={!!itemWithSources}
                  loadCompleteItem={loadCompleteItem}
                  colors={actionColors}
                  solid
                  // The resume point shown is still the primary version's.
                  disabled={isVersionPending}
                />
                <View className='w-1' />
                <SyncPlayQueueButton
                  items={[item]}
                  color={actionColors.primary}
                  iconColor={actionColors.text}
                  // Its own gap to the next button, the one Play has: it is
                  // only there in a group, so a spacer in the row would be
                  // there always.
                  trailingGap={12}
                />
                {!isOffline && (
                  <MediaSourceButton
                    selectedOptions={selectedOptions}
                    setSelectedOptions={setSelectedOptions}
                    item={itemWithSources}
                    colors={actionColors}
                  />
                )}
              </View>
            ) : (
              <UnplayableNotice item={item} className='mb-2' />
            )}
            {item.Type !== "Program" && (
              <ItemActionRow
                item={item}
                versionItem={versionItem}
                isVersionPending={isVersionPending}
                itemWithSources={itemWithSources}
                isOffline={isOffline}
              />
            )}
          </View>
          {item.Type === "Episode" && (
            <SeasonEpisodesCarousel item={item} loading={loading} />
          )}

          <OverviewText text={item.Overview} className='px-4 mb-4' />

          {/* The file's details are for the curious: after what the item is
              about, not between Play and it. */}
          {!isOffline &&
            selectedOptions.mediaSource?.MediaStreams &&
            selectedOptions.mediaSource.MediaStreams.length > 0 && (
              <ItemTechnicalDetails source={selectedOptions.mediaSource} />
            )}

          <ItemCredits people={item.People} className='px-4 mb-4' />

          {item.Type !== "Program" && (
            <>
              {item.Type === "Episode" && !isOffline && (
                <CurrentSeries item={item} className='mb-2' />
              )}

              <ItemPeopleSections item={item} />

              {!isOffline && <ItemCollections itemId={item.Id} />}

              {!isOffline && <SimilarItems item={item} />}
            </>
          )}
        </View>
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
