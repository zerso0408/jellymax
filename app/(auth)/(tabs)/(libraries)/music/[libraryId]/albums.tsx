import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { FlashList } from "@shopify/flash-list";
import { useAtom } from "jotai";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, View } from "react-native";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { MusicAlbumRowCard } from "@/components/music/MusicAlbumRowCard";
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

const ITEMS_PER_PAGE = 40;

export default function AlbumsScreen() {
  const libraryId = useMusicLibraryId();
  const [api] = useAtom(apiAtom);
  const [user] = useAtom(userAtom);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const fetchPage = useCallback(
    async (
      window: ListWindow,
      bounds?: AlphabetJumpParams,
    ): Promise<LetterPage> => {
      const response = await getLibraryApi(api!).getItems({
        userId: user?.Id,
        parentId: libraryId,
        includeItemTypes: ["MusicAlbum"],
        sortBy: ["SortName"],
        sortOrder: ["Ascending"],
        fields: ["SortName"],
        limit: window.limit,
        startIndex: window.start,
        recursive: true,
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
    queryKey: ["music-albums", libraryId, user?.Id],
    fetchPage,
    enabled: !!api && !!user?.Id && !!libraryId,
    pageSize: ITEMS_PER_PAGE,
  });
  const { items: albums, isLoading, isFetchingNextPage, refetch } = pages;

  if (isLoading) {
    return (
      <View className='flex-1 justify-center items-center bg-black'>
        <Loader />
      </View>
    );
  }

  if (albums.length === 0) {
    return (
      <View className='flex-1 justify-center items-center bg-black'>
        <Text className='text-neutral-500'>{t("music.no_albums")}</Text>
      </View>
    );
  }

  return (
    <View className='flex-1 bg-black'>
      <FlashList
        key={pages.listKey}
        data={albums}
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
        renderItem={({ item }) => <MusicAlbumRowCard album={item} />}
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
