import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { FlashList } from "@shopify/flash-list";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useAtomValue } from "jotai";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  Platform,
  RefreshControl,
  TextInput,
  View,
} from "react-native";
import { BookCard } from "@/components/books/BookCard";
import { HeaderButton } from "@/components/common/HeaderButton";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { LibrarySidebarFrame } from "@/components/library/LibrarySidebar";
import { PlatformDropdown } from "@/components/PlatformDropdown";
import { BOOK_CONTINUE_ROW_LIMIT } from "@/constants/Books";
import { Colors } from "@/constants/Colors";
import useRouter from "@/hooks/useAppRouter";
import {
  bookCardShare,
  useBookLibraryKinds,
  useBookLibraryPages,
  useBookProgressMap,
  useBooksBeingRead,
  useDownloadedBooks,
} from "@/hooks/useBooks";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useSidebarPane } from "@/hooks/useSidebarPane";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import {
  type BookSort,
  continueReading,
  opensOnAudiobooks,
} from "@/utils/books/library";

const MIN_CARD_WIDTH = 110;
const GRID_PADDING = 16;
const GRID_GAP = 14;
const ROW_CARD_WIDTH = 116;
const SEARCH_DEBOUNCE_MS = 350;

/**
 * The audiobook screens of the library, by their full path as the item
 * router opens them: the route is a tab layout with no page of its own.
 */
const audiobooksHref = (libraryId: string) =>
  `/(auth)/(tabs)/(libraries)/audiobooks/${libraryId}` as never;

/**
 * A `books` library: its e-books and comics, page by page, with what is
 * being read on top. A library of mostly audiobooks goes on to the audiobook
 * screens (see opensOnAudiobooks), which opened every `books` library before
 * e-books could be read. The logic of
 * the lists is covered by utils/books/library.test.ts.
 */
export default function BookLibraryPage() {
  const { libraryId } = useLocalSearchParams<{ libraryId: string }>();
  return (
    <LibrarySidebarFrame selectedId={libraryId}>
      <BookLibraryScreen libraryId={libraryId} />
    </LibrarySidebarFrame>
  );
}

const BookLibraryScreen: React.FC<{ libraryId: string }> = ({ libraryId }) => {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { listWidth } = useSidebarPane();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);

  const kinds = useBookLibraryKinds(libraryId);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<BookSort>("title");
  // The server is asked once typing pauses, not at every letter.
  const [searchTerm, setSearchTerm] = useState("");
  useEffect(() => {
    const timer = setTimeout(
      () => setSearchTerm(search.trim()),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [search]);

  const {
    items,
    total,
    isLoading,
    isError,
    refetch,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useBookLibraryPages(libraryId, sort, searchTerm);
  const beingRead = useBooksBeingRead(libraryId);
  const progressItems = useMemo(
    () => [...items, ...(beingRead.data ?? [])],
    [items, beingRead.data],
  );
  const progress = useBookProgressMap(progressItems);
  const downloads = useDownloadedBooks();
  const downloadedIds = useMemo(
    () => new Set(downloads.map((entry) => entry.item.Id)),
    [downloads],
  );

  const library = useQuery({
    queryKey: ["books", "library", libraryId],
    enabled: !!api && !!user?.Id && !!libraryId,
    queryFn: async () =>
      (
        await getLibraryApi(api!).getItem({
          itemId: libraryId,
          userId: user!.Id!,
        })
      ).data,
  });

  const audiobookCount = kinds.data?.audiobooks ?? 0;
  const showAudiobooks = opensOnAudiobooks(kinds.data);

  useEffect(() => {
    if (showAudiobooks) {
      router.replace(audiobooksHref(libraryId));
    }
  }, [showAudiobooks, router, libraryId]);

  const sortGroups = useMemo(
    () => [
      {
        title: t("books.sort.title"),
        options: (
          [
            ["title", t("books.sort.by_title")],
            ["added", t("books.sort.by_added")],
            ["year", t("books.sort.by_year")],
            ["read", t("books.sort.by_read")],
          ] as [BookSort, string][]
        ).map(([value, label]) => ({
          type: "radio" as const,
          label,
          value,
          selected: sort === value,
          onPress: () => setSort(value),
        })),
      },
    ],
    [sort, t],
  );

  useEffect(() => {
    navigation.setOptions({
      title: library.data?.Name ?? t("books.title"),
      headerRight: () => (
        <View className='flex-row items-center' style={{ gap: 4 }}>
          {audiobookCount > 0 && (
            <HeaderButton
              variant='text'
              onPress={() => router.push(audiobooksHref(libraryId))}
            >
              <Text>{t("books.audiobooks")}</Text>
            </HeaderButton>
          )}
          <PlatformDropdown
            title={t("books.sort.title")}
            groups={sortGroups}
            trigger={
              <View className='p-1.5'>
                <Ionicons name='swap-vertical' size={22} color='white' />
              </View>
            }
          />
        </View>
      ),
    });
  }, [
    navigation,
    library.data?.Name,
    audiobookCount,
    router,
    libraryId,
    sortGroups,
    t,
  ]);

  const columns = Math.max(
    2,
    Math.floor(
      (listWidth - GRID_PADDING * 2 + GRID_GAP) / (MIN_CARD_WIDTH + GRID_GAP),
    ),
  );
  const cardWidth =
    (listWidth - GRID_PADDING * 2 - GRID_GAP * (columns - 1)) / columns;

  const reading = useMemo(
    () =>
      continueReading(beingRead.data ?? [], progress, BOOK_CONTINUE_ROW_LIMIT),
    [beingRead.data, progress],
  );

  if ((isLoading && items.length === 0) || showAudiobooks) {
    return (
      <View className='flex-1 justify-center items-center bg-black'>
        <Loader />
      </View>
    );
  }

  const header = (
    <View
      style={{
        paddingTop: Platform.OS === "ios" ? headerHeight + 8 : 8,
        // The list pads its grid; the rows up here run edge to edge.
        marginHorizontal: -(GRID_PADDING - GRID_GAP / 2),
      }}
    >
      <View
        className='flex-row items-center bg-neutral-900 rounded-xl px-3'
        style={{ marginHorizontal: GRID_PADDING }}
      >
        <Ionicons name='search' size={16} color='#737373' />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t("books.search_placeholder")}
          placeholderTextColor='#737373'
          autoCorrect={false}
          clearButtonMode='while-editing'
          returnKeyType='search'
          style={{ flex: 1, color: "white", paddingVertical: 9, marginLeft: 8 }}
        />
      </View>

      {reading.length > 0 && !search && (
        <View className='mt-5'>
          <Text
            className='text-white text-lg font-bold mb-3'
            style={{ marginHorizontal: GRID_PADDING }}
          >
            {t("books.continue_reading")}
          </Text>
          <FlatList
            horizontal
            data={reading}
            keyExtractor={(item) => item.Id ?? ""}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: GRID_PADDING,
              gap: GRID_GAP,
            }}
            renderItem={({ item }) => (
              <BookCard
                item={item}
                width={ROW_CARD_WIDTH}
                progress={bookCardShare(item, progress.get(item.Id ?? ""))}
                downloaded={downloadedIds.has(item.Id)}
              />
            )}
          />
        </View>
      )}

      <Text
        className='text-white text-lg font-bold mt-6 mb-3'
        style={{ marginHorizontal: GRID_PADDING }}
      >
        {t("books.all_titles", { count: total })}
      </Text>
    </View>
  );

  return (
    <View className='flex-1 bg-black'>
      <FlashList<BaseItemDto>
        data={items}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
        }}
        onEndReachedThreshold={1.5}
        ListFooterComponent={
          isFetchingNextPage ? (
            <View className='py-6'>
              <Loader />
            </View>
          ) : null
        }
        numColumns={columns}
        key={columns}
        keyExtractor={(item) => item.Id ?? ""}
        keyboardDismissMode='on-drag'
        contentInsetAdjustmentBehavior='never'
        ListHeaderComponent={header}
        contentContainerStyle={{
          paddingHorizontal: GRID_PADDING - GRID_GAP / 2,
          paddingBottom: insets.bottom + 100,
        }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
              kinds.refetch();
              beingRead.refetch();
            }}
            tintColor={Colors.primary}
            progressViewOffset={Platform.OS === "ios" ? headerHeight : 0}
          />
        }
        ListEmptyComponent={
          <Text className='text-neutral-500 text-center mt-10 px-6'>
            {isError
              ? t("books.failed_to_load_library")
              : searchTerm
                ? t("common.no_results")
                : t("books.no_books")}
          </Text>
        }
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: GRID_GAP / 2, marginBottom: 18 }}>
            <BookCard
              item={item}
              width={cardWidth}
              progress={bookCardShare(item, progress.get(item.Id ?? ""))}
              downloaded={downloadedIds.has(item.Id)}
            />
          </View>
        )}
      />
    </View>
  );
};
