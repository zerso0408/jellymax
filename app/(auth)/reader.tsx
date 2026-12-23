import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { Slider } from "react-native-awesome-slider";
import { useSharedValue } from "react-native-reanimated";
import {
  EpubReader,
  type EpubReaderHandle,
} from "@/components/books/reader/EpubReader";
import { PageReader } from "@/components/books/reader/PageReader";
import {
  ReaderContentsSheet,
  ReaderSettingsSheet,
} from "@/components/books/reader/ReaderSheets";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { READER_CHROME_AUTO_HIDE_MS } from "@/constants/Books";
import { Colors } from "@/constants/Colors";
import useRouter from "@/hooks/useAppRouter";
import { useBookActions } from "@/hooks/useBookActions";
import { useBookItem } from "@/hooks/useBooks";
import { useOpenBook } from "@/hooks/useOpenBook";
import { useReaderProgress } from "@/hooks/useReaderProgress";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useWindowChromeInsets } from "@/hooks/useWindowChromeInsets";
import { useSettings } from "@/utils/atoms/settings";
import { READER_THEME_COLORS } from "@/utils/books/epubReaderScript";
import { bookExtension, bookFormatLabel } from "@/utils/books/format";
import {
  epubPositionFromShare,
  epubShare,
  pagesShare,
} from "@/utils/books/progress";

/** Room the bars leave the EPUB's text, in CSS pixels. */
const EPUB_MARGIN_X = 22;
const EPUB_MARGIN_Y = 28;
const BAR_HEIGHT = 52;

/**
 * The reader: a comic or a PDF page by page, an EPUB in pages per chapter.
 * A tap in the middle shows the bars: closing, the table of contents, the
 * reading settings and a slider across the book. The opening and the place
 * kept are in hooks/useOpenBook.ts and hooks/useReaderProgress.ts, covered
 * with the utils they use (utils/books/*.test.ts).
 */
export default function ReaderScreen() {
  const { itemId } = useLocalSearchParams<{ itemId: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const windowChrome = useWindowChromeInsets();
  const { width, height } = useWindowDimensions();
  const { settings, updateSettings } = useSettings();
  const { item } = useBookItem(itemId);
  const [attempt, setAttempt] = useState(0);
  const opened = useOpenBook(item, attempt);
  const save = useReaderProgress(item);
  const actions = useBookActions(item);

  const [chrome, setChrome] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [contentsOpen, setContentsOpen] = useState(false);
  const [sliding, setSliding] = useState(false);
  // Bars called up with a tap stay until the next tap or turn; only the
  // opening's bars leave by themselves.
  const [autoHide, setAutoHide] = useState(true);
  const toggleChrome = useCallback(() => {
    setAutoHide(false);
    setChrome((shown) => !shown);
  }, []);
  // A turn made with the slider keeps the bars, which it is part of; a turn
  // made on the page hands the page the whole screen.
  const turnedBySlider = useRef(false);
  const onPageTurned = useCallback(() => {
    if (turnedBySlider.current) {
      turnedBySlider.current = false;
      return;
    }
    setChrome(false);
  }, []);

  // ------------------------------------------------------------ pages
  const [page, setPage] = useState(0);
  useEffect(() => {
    if (opened.status === "pages") setPage(opened.initialPage);
  }, [opened]);
  const pageCount = opened.status === "pages" ? opened.source.pageCount : 0;

  const onPageChange = useCallback(
    (next: number) => {
      setPage(next);
      if (pageCount > 0) {
        save(
          { kind: "pages", page: next, pageCount },
          pagesShare(next, pageCount),
        );
      }
    },
    [pageCount, save],
  );

  // The first page shown counts as read: a book opened on page 1 is begun.
  const savedOpening = useRef(false);
  useEffect(() => {
    if (opened.status !== "pages" || savedOpening.current) return;
    savedOpening.current = true;
    save(
      { kind: "pages", page: opened.initialPage, pageCount },
      pagesShare(opened.initialPage, pageCount),
    );
  }, [opened, pageCount, save]);

  // ------------------------------------------------------------ epub
  const epubRef = useRef<EpubReaderHandle>(null);
  const [epubAt, setEpubAt] = useState({ chapter: 0, page: 0, pages: 1 });
  const epubOpened = useRef(false);
  const weights = opened.status === "epub" ? opened.weights : null;
  const onEpubPosition = useCallback(
    (chapter: number, inPage: number, pages: number) => {
      setEpubAt({ chapter, page: inPage, pages });
      // The first position is the opening, which shows the bars a moment.
      if (epubOpened.current) onPageTurned();
      epubOpened.current = true;
      if (!weights) return;
      const chapterShare = pages > 0 ? inPage / pages : 0;
      // The last page of the last chapter is the end of the book.
      const atEnd = chapter === weights.length - 1 && inPage >= pages - 1;
      save(
        { kind: "epub", chapter, chapterShare },
        atEnd ? 1 : epubShare(chapter, chapterShare, weights),
      );
    },
    [save, weights, onPageTurned],
  );

  const epubStyle = useMemo(
    () => ({
      theme: settings.readerTheme,
      fontScale: settings.readerFontScale,
      marginX: EPUB_MARGIN_X,
      marginTop: insets.top + EPUB_MARGIN_Y,
      marginBottom: insets.bottom + EPUB_MARGIN_Y,
    }),
    [settings.readerTheme, settings.readerFontScale, insets.top, insets.bottom],
  );

  // ------------------------------------------------------------ slider
  const sliderMin = useSharedValue(0);
  const sliderMax = useSharedValue(1);
  const sliderValue = useSharedValue(0);
  const bookShare =
    opened.status === "epub" && weights
      ? epubShare(
          epubAt.chapter,
          epubAt.pages > 0 ? epubAt.page / epubAt.pages : 0,
          weights,
        )
      : 0;

  useEffect(() => {
    if (opened.status === "pages") {
      sliderMax.value = Math.max(pageCount - 1, 1);
      sliderValue.value = page;
    } else if (opened.status === "epub") {
      sliderMax.value = 1;
      sliderValue.value = bookShare;
    }
  }, [opened.status, page, pageCount, bookShare, sliderMax, sliderValue]);

  const onSlide = useCallback(
    (value: number) => {
      turnedBySlider.current = true;
      if (opened.status === "pages") {
        onPageChange(Math.round(value));
      } else if (opened.status === "epub" && weights) {
        const target = epubPositionFromShare(value, weights);
        epubRef.current?.goTo(target.chapter, target.chapterShare);
      }
    },
    [opened.status, onPageChange, weights],
  );

  // Reading mode: the bars leave by themselves a moment after the book
  // opens, unless one of their sheets or the slider is in use.
  const bookReady = opened.status === "pages" || opened.status === "epub";
  useEffect(() => {
    if (
      !autoHide ||
      !bookReady ||
      !chrome ||
      settingsOpen ||
      contentsOpen ||
      sliding
    ) {
      return;
    }
    const timer = setTimeout(
      () => setChrome(false),
      READER_CHROME_AUTO_HIDE_MS,
    );
    return () => clearTimeout(timer);
  }, [autoHide, bookReady, chrome, settingsOpen, contentsOpen, sliding]);

  // On iOS the screen, not the StatusBar component, owns the status bar
  // (view controller based appearance): reading mode hides it there.
  const navigation = useNavigation();
  const statusBarHidden = bookReady && !chrome;
  useEffect(() => {
    navigation.setOptions({ statusBarHidden });
  }, [navigation, statusBarHidden]);

  // With nothing under it (a reload, a link that opened the reader) there
  // is no screen to go back to, and the close button must still close.
  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/(auth)/(tabs)/(home)");
  }, [router]);

  const isEpub = opened.status === "epub";
  const background = isEpub
    ? READER_THEME_COLORS[settings.readerTheme].background
    : "#000";
  const barText = isEpub && settings.readerTheme !== "dark" ? "#111" : "#fff";
  const barBackground =
    isEpub && settings.readerTheme !== "dark"
      ? "rgba(255,255,255,0.94)"
      : "rgba(18,18,18,0.94)";

  const positionLabel =
    opened.status === "pages"
      ? t("books.reader.page_of", { current: page + 1, total: pageCount })
      : opened.status === "epub"
        ? t("books.reader.chapter_progress", {
            current: epubAt.chapter + 1,
            total: opened.book.chapterUris.length,
            percent: Math.round(bookShare * 100),
          })
        : "";

  let body: React.ReactNode;
  if (opened.status === "loading" || !item) {
    body = (
      <View className='flex-1 items-center justify-center'>
        <Loader />
        <Text className='text-neutral-400 mt-4'>
          {t("books.reader.loading")}
        </Text>
      </View>
    );
  } else if (opened.status === "error") {
    body = (
      <View className='flex-1 items-center justify-center px-8'>
        <Ionicons name='alert-circle-outline' size={42} color='#a3a3a3' />
        <Text className='text-white text-center mt-4'>
          {t(opened.error, {
            format: bookFormatLabel(bookExtension(item)) ?? "?",
          })}
        </Text>
        <View className='flex-row mt-6' style={{ gap: 12 }}>
          {opened.error === "books.reader.failed" && (
            <TouchableOpacity
              onPress={() => setAttempt((value) => value + 1)}
              className='bg-neutral-800 rounded-full px-5 py-3'
              accessibilityRole='button'
            >
              <Text className='text-white'>{t("books.reader.retry")}</Text>
            </TouchableOpacity>
          )}
          {opened.error !== "books.not_downloaded" && (
            <TouchableOpacity
              onPress={() => void actions.share()}
              className='bg-accent-600 rounded-full px-5 py-3'
              accessibilityRole='button'
            >
              <Text className='text-white'>{t("books.open_in")}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  } else if (opened.status === "pages") {
    body = (
      <PageReader
        source={opened.source}
        page={page}
        direction={settings.comicReadingDirection}
        width={width}
        height={height}
        onPageChange={(next) => {
          onPageChange(next);
          onPageTurned();
        }}
        onToggleChrome={toggleChrome}
        errorText={t("books.reader.page_failed")}
      />
    );
  } else {
    body = (
      <EpubReader
        ref={epubRef}
        book={opened.book}
        initialChapter={opened.initialChapter}
        initialShare={opened.initialShare}
        style={epubStyle}
        onPosition={onEpubPosition}
        onToggleChrome={toggleChrome}
      />
    );
  }

  const ready = opened.status === "pages" || opened.status === "epub";
  const showBars = chrome || !ready;

  return (
    <View style={[styles.fill, { backgroundColor: background }]}>
      <StatusBar
        hidden={!showBars}
        barStyle={barText === "#fff" ? "light-content" : "dark-content"}
        animated
      />
      {body}

      {showBars && (
        <View
          style={[
            styles.topBar,
            {
              paddingTop: insets.top,
              paddingLeft: insets.left + 8,
              paddingRight: insets.right + windowChrome.right + 8,
              backgroundColor: ready ? barBackground : "transparent",
            },
          ]}
        >
          <TouchableOpacity
            onPress={close}
            hitSlop={10}
            className='p-2'
            accessibilityRole='button'
            accessibilityLabel={t("books.reader.close")}
          >
            <Ionicons name='close' size={26} color={barText} />
          </TouchableOpacity>
          <Text
            numberOfLines={1}
            className='flex-1 text-center font-semibold'
            style={{ color: barText }}
          >
            {item?.Name ?? ""}
          </Text>
          {isEpub && (
            <TouchableOpacity
              onPress={() => setContentsOpen(true)}
              hitSlop={10}
              className='p-2'
              accessibilityRole='button'
              accessibilityLabel={t("books.reader.contents")}
            >
              <Ionicons name='list' size={24} color={barText} />
            </TouchableOpacity>
          )}
          {ready && (
            <TouchableOpacity
              onPress={() => setSettingsOpen(true)}
              hitSlop={10}
              className='p-2'
              accessibilityRole='button'
              accessibilityLabel={t("books.reader.settings")}
            >
              <Ionicons name='text' size={22} color={barText} />
            </TouchableOpacity>
          )}
        </View>
      )}

      {showBars && ready && (
        <View
          style={[
            styles.bottomBar,
            {
              paddingBottom: insets.bottom + 10,
              paddingLeft: insets.left + 20,
              paddingRight: insets.right + 20,
              backgroundColor: barBackground,
            },
          ]}
        >
          {(opened.status === "epub" || pageCount > 1) && (
            <Slider
              progress={sliderValue}
              minimumValue={sliderMin}
              maximumValue={sliderMax}
              onSlidingStart={() => setSliding(true)}
              onSlidingComplete={(value) => {
                setSliding(false);
                onSlide(value);
              }}
              steps={
                opened.status === "pages"
                  ? Math.max(pageCount - 1, 1)
                  : undefined
              }
              forceSnapToStep={opened.status === "pages"}
              renderBubble={() => null}
              renderMark={() => null}
              thumbWidth={16}
              sliderHeight={4}
              isRTL={
                opened.status === "pages" &&
                settings.comicReadingDirection === "rtl"
              }
              theme={{
                minimumTrackTintColor: Colors.primary,
                maximumTrackTintColor:
                  barText === "#fff"
                    ? "rgba(255,255,255,0.25)"
                    : "rgba(0,0,0,0.2)",
              }}
            />
          )}
          <Text
            className='text-xs text-center mt-2'
            style={{ color: barText, opacity: 0.75 }}
          >
            {positionLabel}
          </Text>
        </View>
      )}

      {ready && (
        <ReaderSettingsSheet
          visible={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          kind={isEpub ? "epub" : "pages"}
          theme={settings.readerTheme}
          fontScale={settings.readerFontScale}
          direction={settings.comicReadingDirection}
          onTheme={(readerTheme) => updateSettings({ readerTheme })}
          onFontScale={(readerFontScale) => updateSettings({ readerFontScale })}
          onDirection={(comicReadingDirection) =>
            updateSettings({ comicReadingDirection })
          }
        />
      )}
      {opened.status === "epub" && (
        <ReaderContentsSheet
          visible={contentsOpen}
          onClose={() => setContentsOpen(false)}
          toc={opened.book.structure.toc}
          chapterCount={opened.book.chapterUris.length}
          currentChapter={epubAt.chapter}
          onPick={(chapter) => {
            setContentsOpen(false);
            epubRef.current?.goTo(chapter, 0);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    minHeight: BAR_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 14,
  },
});
