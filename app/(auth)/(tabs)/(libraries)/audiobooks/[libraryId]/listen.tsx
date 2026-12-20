import { FlashList } from "@shopify/flash-list";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, View } from "react-native";
import { AudiobookCard } from "@/components/audiobooks/AudiobookCard";
import { AudiobookHeroCard } from "@/components/audiobooks/AudiobookHeroCard";
import { useAudiobookLibraryId } from "@/components/audiobooks/AudiobookLibraryContext";
import { HorizontalScroll } from "@/components/common/HorizontalScroll";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { AUDIOBOOK_ROW_LIMIT } from "@/constants/Audiobooks";
import { Colors } from "@/constants/Colors";
import {
  useAudiobookLibrary,
  useAudiobookProgressMap,
} from "@/hooks/useAudiobookLibrary";
import { useDownloadedBooksRevision } from "@/hooks/useDownloadedBooksRevision";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useAudiobookPlayer } from "@/providers/AudiobookPlayerProvider";
import {
  buildListenNow,
  type ListenNowSection,
} from "@/utils/audiobooks/listenNow";
import { getDownloadedBooks } from "@/utils/audiobooks/storage";

const CARD_WIDTH = 130;
// The cover, two lines of title, the author and the time left.
const ROW_HEIGHT = CARD_WIDTH + 88;

/**
 * A books library's first tab: a book on top to go on with or to start, then
 * rows of what is being heard, the newest books, the authors and genres the
 * library has several of, what was heard to the end and what is on this
 * device. Which rows: utils/audiobooks/listenNow.ts.
 */
export default function AudiobookListenNowScreen() {
  const libraryId = useAudiobookLibraryId();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { books, isLoading, isError, refetch, isRefetching, isOffline } =
    useAudiobookLibrary(libraryId);
  const progress = useAudiobookProgressMap(books);
  const { book: loadedBook, isFinished } = useAudiobookPlayer();
  // The loaded book is on top, unless it is finished.
  const currentBookId = isFinished ? null : loadedBook?.id;
  // The Downloaded row is read from the device's list, no React state.
  const downloadsRevision = useDownloadedBooksRevision();

  const { hero, sections } = useMemo(
    () =>
      buildListenNow({
        books,
        progress,
        currentBookId,
        // One read of the device's downloads for the whole library.
        downloadedIds: new Set(
          getDownloadedBooks(null).map((entry) => entry.book.id),
        ),
        isOffline,
        rowLimit: AUDIOBOOK_ROW_LIMIT,
      }),
    [books, progress, currentBookId, isOffline, downloadsRevision],
  );

  const sectionTitle = (section: ListenNowSection) => {
    switch (section.kind) {
      case "listening":
        return t("audiobooks.continue_listening");
      case "added":
        return t("audiobooks.recently_added");
      case "author":
        return t("audiobooks.more_by", { author: section.name });
      case "genre":
        return section.name ?? "";
      case "finished":
        return t("audiobooks.heard_to_the_end");
      case "downloaded":
        return t("audiobooks.downloaded");
    }
  };

  const heroEntry = hero ? progress.get(hero.book.id) : undefined;

  if (isLoading && books.length === 0) {
    return (
      <View className='flex-1 justify-center items-center bg-black'>
        <Loader />
      </View>
    );
  }

  if (!hero && sections.length === 0) {
    return (
      <View className='flex-1 justify-center items-center bg-black px-6'>
        <Text className='text-neutral-500 text-center'>
          {isError
            ? t("audiobooks.failed_to_load_library")
            : isOffline
              ? t("audiobooks.no_downloaded_books")
              : t("audiobooks.no_books")}
        </Text>
      </View>
    );
  }

  return (
    <View className='flex-1 bg-black'>
      <FlashList
        data={sections}
        keyExtractor={(section) => section.key}
        ListHeaderComponent={
          hero ? (
            <View className='mb-8'>
              <AudiobookHeroCard
                book={hero.book}
                kind={hero.kind}
                libraryId={libraryId}
                progress={heroEntry?.fraction}
                secondsLeft={
                  heroEntry
                    ? heroEntry.duration - heroEntry.listened
                    : undefined
                }
                duration={heroEntry?.duration}
              />
            </View>
          ) : null
        }
        contentContainerStyle={{
          paddingTop: 16,
          paddingBottom: insets.bottom + 100,
        }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
            }}
            tintColor={Colors.primary}
          />
        }
        renderItem={({ item: section }) => (
          <View className='mb-6'>
            <Text className='text-lg font-bold px-4 mb-3'>
              {sectionTitle(section)}
            </Text>
            <HorizontalScroll
              data={section.books}
              height={ROW_HEIGHT}
              keyExtractor={(book) => book.id}
              renderItem={(book) => {
                const entry = progress.get(book.id);
                return (
                  <AudiobookCard
                    book={book}
                    width={CARD_WIDTH}
                    libraryId={libraryId}
                    progress={entry?.fraction}
                    finished={entry?.point.finished}
                    secondsLeft={
                      entry ? entry.duration - entry.listened : undefined
                    }
                  />
                );
              }}
            />
          </View>
        )}
      />
    </View>
  );
}
