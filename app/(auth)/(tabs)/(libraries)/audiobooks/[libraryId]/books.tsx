import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, View } from "react-native";
import { AudiobookGrid } from "@/components/audiobooks/AudiobookGrid";
import { useAudiobookLibraryId } from "@/components/audiobooks/AudiobookLibraryContext";
import { AudiobookSearchBar } from "@/components/audiobooks/AudiobookSearchBar";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { Colors } from "@/constants/Colors";
import {
  useAudiobookLibrary,
  useAudiobookProgressMap,
} from "@/hooks/useAudiobookLibrary";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import {
  type AudiobookFilter,
  type AudiobookSort,
  filterAndSortBooks,
} from "@/utils/audiobooks/listing";

/** Every book in the library, in a grid, with a search, a sort and a filter. */
export default function AudiobookBooksScreen() {
  const libraryId = useAudiobookLibraryId();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { books, isLoading, isError, refetch, isRefetching, isOffline } =
    useAudiobookLibrary(libraryId);
  const progress = useAudiobookProgressMap(books);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<AudiobookSort>("title");
  const [filter, setFilter] = useState<AudiobookFilter>("all");

  const shown = useMemo(
    () => filterAndSortBooks(books, progress, { search, sort, filter }),
    [books, progress, search, sort, filter],
  );

  if (isLoading && books.length === 0) {
    return (
      <View className='flex-1 justify-center items-center bg-black'>
        <Loader />
      </View>
    );
  }

  return (
    <View className='flex-1 bg-black'>
      <AudiobookSearchBar
        search={search}
        onSearch={setSearch}
        sort={sort}
        onSort={setSort}
        filter={filter}
        onFilter={setFilter}
      />
      <AudiobookGrid
        books={shown}
        progress={progress}
        libraryId={libraryId}
        bottomInset={insets.bottom + 100}
        refreshControl={
          isOffline ? undefined : (
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                refetch();
              }}
              tintColor={Colors.primary}
            />
          )
        }
        emptyComponent={
          <Text className='text-neutral-500 text-center mt-10'>
            {books.length === 0
              ? isError
                ? t("audiobooks.failed_to_load_library")
                : isOffline
                  ? t("audiobooks.no_downloaded_books")
                  : t("audiobooks.no_books")
              : t("common.no_results")}
          </Text>
        }
      />
    </View>
  );
}
