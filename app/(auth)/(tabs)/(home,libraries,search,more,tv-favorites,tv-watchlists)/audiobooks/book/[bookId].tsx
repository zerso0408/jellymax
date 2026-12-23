import { Ionicons } from "@expo/vector-icons";
import { FlashList } from "@shopify/flash-list";
import { useLocalSearchParams } from "expo-router";
import { useAtomValue } from "jotai";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Platform,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { toast } from "sonner-native";
import { AudiobookCover } from "@/components/audiobooks/AudiobookCover";
import { HoverRow } from "@/components/common/HoverRow";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { CoverBackdrop } from "@/components/music/CoverBackdrop";
import { Colors } from "@/constants/Colors";
import {
  WEB_AUDIO_MAX_WIDTH,
  WEB_AUDIO_MIN_WINDOW,
  WEB_BACKDROP_IMAGE_SIZE,
  WEB_BOOK_COVER_SIZE,
  WEB_BOOK_TEXT_MAX_WIDTH,
  WEB_NARROW_COVER_MAX,
} from "@/constants/WebAudioPlayers";
import { WEB_SCROLLBAR_WIDTH } from "@/constants/WebHeader";
import useRouter from "@/hooks/useAppRouter";
import { useAudiobookDownload } from "@/hooks/useAudiobookDownload";
import {
  useAudiobook,
  useAudiobookProgressMap,
} from "@/hooks/useAudiobookLibrary";
import { useAudiobookOptions } from "@/hooks/useAudiobookOptions";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import {
  useAudiobookPlayer,
  useAudiobookProgress,
} from "@/providers/AudiobookPlayerProvider";
import { squareArtworkSide } from "@/utils/artworkSize";
import { apiAtom } from "@/utils/atoms/api";
import {
  type AudiobookChapter,
  buildChapters,
  chapterDisplayTitle,
  chapterIndexAt,
} from "@/utils/audiobooks/books";
import { bookDownloadError } from "@/utils/audiobooks/downloads";
import {
  formatBookLength,
  formatClock,
  formatTimeLeft,
} from "@/utils/audiobooks/format";
import { audiobookCoverUrl } from "@/utils/audiobooks/images";

const OVERVIEW_LINES = 4;
// Beside the cover: a text this short fits, and needs no button to open it.
const WIDE_OVERVIEW_LINES = 6;
const WIDE_OVERVIEW_SHORT = 500;

/**
 * A book: cover, who wrote and reads it, how far in, its description, the
 * bookmarks and the chapters. `bookId` is the id of any of its files.
 */
export default function AudiobookScreen() {
  const { bookId, libraryId: libraryParam } = useLocalSearchParams<{
    bookId: string;
    libraryId?: string;
  }>();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const api = useAtomValue(apiAtom);
  const windowSize = useWindowDimensions();
  // The square follows the window's short side, see utils/artworkSize.ts.
  const side = squareArtworkSide(windowSize, { ratio: 0.58 });
  const isWeb = Platform.OS === "web";
  const isWide = isWeb && windowSize.width >= WEB_AUDIO_MIN_WINDOW;
  const coverSize = isWide
    ? WEB_BOOK_COVER_SIZE
    : isWeb
      ? Math.min(side, WEB_NARROW_COVER_MAX)
      : side;
  // Centres the page in a window wider than it.
  const sideInset = isWide
    ? Math.max(
        0,
        (windowSize.width - WEB_SCROLLBAR_WIDTH - WEB_AUDIO_MAX_WIDTH) / 2,
      )
    : 0;

  const {
    book,
    libraryId: libraryFromServer,
    isLoading,
    isOffline,
  } = useAudiobook(bookId);
  const libraryId = libraryParam ?? libraryFromServer ?? undefined;
  const player = useAudiobookPlayer();
  const live = useAudiobookProgress();
  const showOptions = useAudiobookOptions(libraryId);
  const download = useAudiobookDownload(book, libraryId);
  const [overviewOpen, setOverviewOpen] = useState(false);

  const books = useMemo(() => (book ? [book] : []), [book]);
  const entry = useAudiobookProgressMap(books).get(book?.id ?? "");
  const chapters = useMemo(() => (book ? buildChapters(book) : []), [book]);

  const isCurrent = !!book && player.book?.id === book.id;
  const isPlayingThis = isCurrent && player.isPlaying;
  const finished = isCurrent ? player.isFinished : !!entry?.point.finished;
  const position = isCurrent ? live.position : (entry?.listened ?? 0);
  const duration = entry?.duration ?? 0;
  const started = !finished && (isCurrent || (!!entry && entry.listened > 0));
  const currentChapter = started ? chapterIndexAt(chapters, position) : -1;

  const bookmarks = useMemo(
    () => (book ? player.getBookmarks(book.id) : []),
    [book, player.getBookmarks, player.bookmarksRevision],
  );

  const chapterName = useCallback(
    (chapter: AudiobookChapter, index: number) =>
      chapterDisplayTitle(chapter, index, (number) =>
        t("chapters.chapter_number", { number }),
      ),
    [t],
  );

  const onPlay = useCallback(() => {
    if (!book) return;
    if (isCurrent) player.togglePlayPause();
    else player.playBook(book);
  }, [book, isCurrent, player]);

  const onDownload = useCallback(() => {
    if (!book) return;
    if (download.status === "done") {
      Alert.alert(t("audiobooks.delete_download"), book.title, [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: () => download.remove(),
        },
      ]);
      return;
    }
    if (download.status === "downloading") return;
    download.download().then((result) => {
      const error = result && bookDownloadError(result);
      if (error) toast.error(t(error));
    });
  }, [book, download, t]);

  if (!book) {
    return (
      <View className='flex-1 justify-center items-center bg-black px-6'>
        {isLoading ? (
          <Loader />
        ) : (
          <Text className='text-neutral-500 text-center'>
            {isOffline
              ? t("audiobooks.not_downloaded")
              : t("audiobooks.book_not_found")}
          </Text>
        )}
      </View>
    );
  }

  const playLabel = isPlayingThis
    ? t("audiobooks.pause")
    : finished
      ? t("audiobooks.listen_again")
      : started
        ? t("audiobooks.resume")
        : t("audiobooks.play");

  const meta = [
    formatBookLength(duration, t),
    book.year ? String(book.year) : null,
    chapters.length > 1
      ? t("audiobooks.chapter_count", { count: chapters.length })
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const overviewFits =
    isWide && (book.overview?.length ?? 0) <= WIDE_OVERVIEW_SHORT;
  const align = isWide ? "" : "text-center";
  const cover = (
    <View
      style={{
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.5,
        shadowRadius: 18,
        elevation: 12,
      }}
    >
      <AudiobookCover book={book} size={coverSize} />
    </View>
  );
  const titles = (
    <>
      <Text
        className={
          isWide
            ? "text-white text-3xl font-bold"
            : "text-white text-2xl font-bold mt-5 text-center"
        }
      >
        {book.title}
      </Text>
      {book.authors.length > 0 && (
        <TouchableOpacity
          style={isWide ? { alignSelf: "flex-start" } : undefined}
          onPress={() =>
            router.push({
              pathname: "/audiobooks/author/[author]",
              params: {
                author: book.authors[0],
                ...(libraryId ? { libraryId } : {}),
              },
            })
          }
        >
          <Text className={`text-accent-400 text-base mt-1 ${align}`}>
            {book.authors.join(", ")}
          </Text>
        </TouchableOpacity>
      )}
      {book.narrators.length > 0 && (
        <Text className={`text-neutral-400 text-sm mt-1 ${align}`}>
          {t("audiobooks.read_by", { names: book.narrators.join(", ") })}
        </Text>
      )}
      <Text className='text-neutral-500 text-xs mt-1.5'>{meta}</Text>
    </>
  );
  const facts = (
    <>
      {(started || finished) && (
        <View className='mt-5'>
          <View className='h-1.5 rounded-full bg-neutral-800 overflow-hidden'>
            <View
              className='h-full bg-accent-500'
              style={{
                width: `${duration > 0 ? Math.min(position / duration, 1) * 100 : 0}%`,
              }}
            />
          </View>
          <Text className='text-neutral-400 text-xs mt-1.5'>
            {finished
              ? t("audiobooks.finished")
              : formatTimeLeft(
                  Math.max(duration - position, 0) /
                    (isCurrent ? player.rate : 1),
                  t,
                )}
          </Text>
        </View>
      )}

      <View className='flex-row items-center mt-5' style={{ gap: 12 }}>
        <TouchableOpacity
          onPress={onPlay}
          disabled={isCurrent && player.isLoading}
          className={`flex-row items-center justify-center bg-accent-600 rounded-full py-3.5 ${
            isWide ? "px-10" : "flex-1"
          }`}
          // As wide with the spinner as with its words.
          style={isWide ? { minWidth: 190, minHeight: 50 } : undefined}
          accessibilityRole='button'
        >
          {isCurrent && player.isLoading ? (
            <ActivityIndicator color={Colors.onPrimary} />
          ) : (
            <>
              <Ionicons
                name={isPlayingThis ? "pause" : "play"}
                size={20}
                color={Colors.onPrimary}
              />
              <Text className='text-black font-semibold ml-2'>{playLabel}</Text>
            </>
          )}
        </TouchableOpacity>
        {/* Without the server's download permission, only a book already
            on the phone keeps its button, to delete it. */}
        {(download.canDownload ||
          download.status === "done" ||
          download.status === "downloading") && (
          <TouchableOpacity
            onPress={onDownload}
            className='bg-neutral-800 rounded-full items-center justify-center'
            style={{ width: 50, height: 50 }}
            accessibilityRole='button'
            accessibilityLabel={
              download.status === "done"
                ? t("audiobooks.delete_download")
                : t("audiobooks.download")
            }
          >
            {download.status === "downloading" ? (
              <View className='items-center'>
                <ActivityIndicator size='small' color='white' />
                {download.progress > 0 && (
                  <Text className='text-[9px] text-neutral-300'>
                    {Math.round(download.progress * 100)}%
                  </Text>
                )}
              </View>
            ) : (
              <Ionicons
                name={
                  download.status === "done"
                    ? "checkmark-circle"
                    : "arrow-down-circle-outline"
                }
                size={24}
                color={download.status === "done" ? "#22c55e" : "white"}
              />
            )}
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={() => showOptions(book, { finished })}
          className='bg-neutral-800 rounded-full items-center justify-center'
          style={{ width: 50, height: 50 }}
          accessibilityRole='button'
          accessibilityLabel={t("audiobooks.more")}
        >
          <Ionicons name='ellipsis-horizontal' size={22} color='white' />
        </TouchableOpacity>
      </View>

      {!!book.overview && (
        <TouchableOpacity
          className='mt-5'
          activeOpacity={0.8}
          disabled={overviewFits}
          onPress={() => setOverviewOpen((open) => !open)}
        >
          <Text
            className='text-neutral-300 text-sm leading-5'
            numberOfLines={
              overviewOpen || overviewFits
                ? undefined
                : isWide
                  ? WIDE_OVERVIEW_LINES
                  : OVERVIEW_LINES
            }
          >
            {book.overview}
          </Text>
          {!overviewFits && (
            <Text className='text-accent-400 text-xs mt-1'>
              {overviewOpen ? t("audiobooks.less") : t("audiobooks.more")}
            </Text>
          )}
        </TouchableOpacity>
      )}
    </>
  );

  const header = (
    <View
      style={{ paddingTop: insets.top + 56, paddingHorizontal: sideInset + 20 }}
      className='pb-2'
    >
      {isWide ? (
        <>
          <CoverBackdrop
            uri={audiobookCoverUrl(api, book, WEB_BACKDROP_IMAGE_SIZE)}
            fadeTo='#000000'
            height={insets.top + 56 + WEB_BOOK_COVER_SIZE + 120}
          />
          <View className='flex-row mt-4' style={{ gap: 36 }}>
            {cover}
            <View style={{ flex: 1, maxWidth: WEB_BOOK_TEXT_MAX_WIDTH }}>
              {titles}
              {facts}
            </View>
          </View>
        </>
      ) : (
        <>
          <View className='items-center'>
            {cover}
            {titles}
          </View>
          {facts}
        </>
      )}

      {bookmarks.length > 0 && (
        <View className='mt-6'>
          <Text className='text-white text-lg font-bold mb-2'>
            {t("audiobooks.bookmarks")}
          </Text>
          {bookmarks.map((bookmark) => (
            <TouchableOpacity
              key={bookmark.id}
              className='flex-row items-center py-2'
              onPress={() =>
                player.playBook(book, { position: bookmark.position })
              }
            >
              <Ionicons name='bookmark' size={16} color={Colors.primaryLight} />
              <Text className='text-white ml-3'>
                {formatClock(bookmark.position)}
              </Text>
              {!!bookmark.chapterTitle && (
                <Text
                  numberOfLines={1}
                  className='text-neutral-400 ml-2 flex-1'
                >
                  {bookmark.chapterTitle}
                </Text>
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}

      {chapters.length > 1 && (
        <Text className='text-white text-lg font-bold mt-6 mb-1'>
          {t("chapters.title")}
        </Text>
      )}
    </View>
  );

  return (
    <FlashList
      data={chapters.length > 1 ? chapters : []}
      keyExtractor={(chapter) => `${chapter.partIndex}-${chapter.start}`}
      ListHeaderComponent={header}
      contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
      extraData={currentChapter}
      renderItem={({ item: chapter, index }) => {
        const isCurrentChapter = index === currentChapter;
        return (
          <HoverRow
            className='flex-row items-center px-5 py-3'
            style={isWide ? { marginHorizontal: sideInset } : undefined}
            onPress={() => player.playBook(book, { position: chapter.start })}
          >
            <View style={{ width: 30 }}>
              {isCurrentChapter ? (
                <Ionicons
                  name={isPlayingThis ? "volume-high" : "bookmark"}
                  size={15}
                  color={Colors.primaryLight}
                />
              ) : (
                <Text className='text-neutral-500 text-sm'>{index + 1}</Text>
              )}
            </View>
            <View className='flex-1'>
              <Text
                numberOfLines={1}
                className={
                  isCurrentChapter
                    ? "text-accent-300 font-medium"
                    : "text-white"
                }
              >
                {chapterName(chapter, index)}
              </Text>
              <Text className='text-neutral-500 text-xs mt-0.5'>
                {formatClock(chapter.start)}
              </Text>
            </View>
            <Text className='text-neutral-500 text-xs ml-2'>
              {formatBookLength(chapter.end - chapter.start, t)}
            </Text>
          </HoverRow>
        );
      }}
    />
  );
}
