import { getArtistApi } from "@jellyfin/sdk/lib/utils/api";
import { FlashList } from "@shopify/flash-list";
import { useAtom } from "jotai";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, View } from "react-native";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { MusicArtistCard } from "@/components/music/MusicArtistCard";
import {
  letterListProps,
  MUSIC_RAIL_GUTTER,
  MusicLetterRail,
} from "@/components/music/MusicLetterRail";
import { useMusicLibraryId } from "@/components/music/MusicLibraryContext";
import { Colors } from "@/constants/Colors";
import {
  type LetterPage,
  useLetterJumpPages,
} from "@/hooks/useLetterJumpPages";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import type {
  AlphabetJumpParams,
  ListWindow,
} from "@/utils/jellyfin/alphabetJump";

// Web uses Limit=100
const ITEMS_PER_PAGE = 100;

export default function ArtistsScreen() {
  const libraryId = useMusicLibraryId();
  const [api] = useAtom(apiAtom);
  const [user] = useAtom(userAtom);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const isReady = Boolean(api && user?.Id && libraryId);

  const fetchPage = useCallback(
    async (
      window: ListWindow,
      bounds?: AlphabetJumpParams,
    ): Promise<LetterPage> => {
      const response = await getArtistApi(api!).getArtists({
        userId: user?.Id,
        parentId: libraryId,
        sortBy: ["SortName"],
        sortOrder: ["Ascending"],
        fields: ["PrimaryImageAspectRatio", "SortName"],
        imageTypeLimit: 1,
        enableImageTypes: ["Primary", "Backdrop", "Banner", "Thumb"],
        limit: window.limit,
        startIndex: window.start,
        ...bounds,
      });
      return {
        items: response.data.Items || [],
        total: response.data.TotalRecordCount || 0,
      };
    },
    [api, user?.Id, libraryId],
  );
  const pages = useLetterJumpPages({
    queryKey: ["music-artists", libraryId, user?.Id],
    fetchPage,
    enabled: isReady,
    pageSize: ITEMS_PER_PAGE,
  });
  const {
    items: artists,
    isLoading,
    isError,
    error,
    isFetchingNextPage,
    refetch,
  } = pages;

  if (!api || !user?.Id) {
    return (
      <View className='flex-1 justify-center items-center bg-black'>
        <Loader />
      </View>
    );
  }

  if (!libraryId) {
    return (
      <View className='flex-1 justify-center items-center bg-black px-6'>
        <Text className='text-neutral-500 text-center'>
          {t("music.missing_library_id")}
        </Text>
      </View>
    );
  }

  // Only show loading if we have no cached data to display
  if (isLoading && artists.length === 0) {
    return (
      <View className='flex-1 justify-center items-center bg-black'>
        <Loader />
      </View>
    );
  }

  // Only show error if we have no cached data to display
  // This allows offline access to previously cached artists
  if (isError && artists.length === 0) {
    return (
      <View className='flex-1 justify-center items-center bg-black px-6'>
        <Text className='text-neutral-500 text-center'>
          Failed to load artists: {(error as Error)?.message || "Unknown error"}
        </Text>
      </View>
    );
  }

  if (artists.length === 0) {
    return (
      <View className='flex-1 justify-center items-center bg-black'>
        <Text className='text-neutral-500'>{t("music.no_artists")}</Text>
      </View>
    );
  }

  return (
    <View className='flex-1 bg-black'>
      <FlashList
        key={pages.listKey}
        data={artists}
        contentContainerStyle={{
          paddingBottom: insets.bottom + 100,
          paddingTop: 8,
          paddingLeft: 16,
          // The letter rail stands in this gutter.
          paddingRight: pages.canJump ? MUSIC_RAIL_GUTTER : 16,
        }}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={() => {
              refetch();
            }}
            tintColor={Colors.primary}
          />
        }
        {...letterListProps(pages)}
        renderItem={({ item }) => <MusicArtistCard artist={item} />}
        keyExtractor={(item) => item.Id!}
        ListFooterComponent={
          isFetchingNextPage ? (
            <View className='py-4'>
              <Loader />
            </View>
          ) : null
        }
      />
      {pages.canJump && (
        <MusicLetterRail active={pages.activeLetter} onSelect={pages.jumpTo} />
      )}
    </View>
  );
}
