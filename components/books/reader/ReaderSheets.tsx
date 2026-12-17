import { Ionicons } from "@expo/vector-icons";
import type React from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  Modal,
  Pressable,
  TouchableOpacity,
  View,
} from "react-native";
import { Text } from "@/components/common/Text";
import { EPUB_FONT_SCALES } from "@/constants/Books";
import { Colors } from "@/constants/Colors";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import type {
  ComicReadingDirection,
  ReaderTheme,
} from "@/utils/atoms/settings";
import type { EpubTocEntry } from "@/utils/books/epub";
import { READER_THEME_COLORS } from "@/utils/books/epubReaderScript";

const SheetFrame: React.FC<{
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  tall?: boolean;
}> = ({ visible, onClose, title, children, tall }) => {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  return (
    <Modal
      visible={visible}
      transparent
      animationType='slide'
      onRequestClose={onClose}
      supportedOrientations={["portrait", "landscape"]}
    >
      <Pressable
        className='flex-1 bg-black/50'
        onPress={onClose}
        accessibilityLabel={t("common.close")}
      />
      <View
        className='bg-neutral-900 rounded-t-2xl'
        style={{
          paddingBottom: insets.bottom + 12,
          paddingLeft: insets.left,
          paddingRight: insets.right,
          maxHeight: tall ? "75%" : undefined,
        }}
      >
        <View className='flex-row items-center justify-between px-5 pt-4 pb-2'>
          <Text className='text-white text-lg font-bold'>{title}</Text>
          <TouchableOpacity
            onPress={onClose}
            accessibilityRole='button'
            accessibilityLabel={t("common.close")}
            hitSlop={12}
          >
            <Ionicons name='close' size={24} color='white' />
          </TouchableOpacity>
        </View>
        {children}
      </View>
    </Modal>
  );
};

/** Text size, colours and page direction, whichever fit the book. */
export const ReaderSettingsSheet: React.FC<{
  visible: boolean;
  onClose: () => void;
  kind: "epub" | "pages";
  theme: ReaderTheme;
  fontScale: number;
  direction: ComicReadingDirection;
  onTheme: (theme: ReaderTheme) => void;
  onFontScale: (scale: number) => void;
  onDirection: (direction: ComicReadingDirection) => void;
}> = ({
  visible,
  onClose,
  kind,
  theme,
  fontScale,
  direction,
  onTheme,
  onFontScale,
  onDirection,
}) => {
  const { t } = useTranslation();
  const scaleIndex = Math.max(
    0,
    EPUB_FONT_SCALES.findIndex((scale) => scale >= fontScale),
  );

  return (
    <SheetFrame
      visible={visible}
      onClose={onClose}
      title={t("books.reader.settings")}
    >
      {kind === "epub" ? (
        <View className='px-5 pt-2'>
          <Text className='text-neutral-400 text-xs uppercase mb-2'>
            {t("books.reader.text_size")}
          </Text>
          <View className='flex-row items-center' style={{ gap: 12 }}>
            <TouchableOpacity
              onPress={() =>
                onFontScale(EPUB_FONT_SCALES[Math.max(scaleIndex - 1, 0)])
              }
              disabled={scaleIndex === 0}
              className='flex-1 items-center bg-neutral-800 rounded-xl py-3'
              accessibilityRole='button'
              accessibilityLabel={t("books.reader.smaller_text")}
            >
              <Text className='text-white text-base'>A</Text>
            </TouchableOpacity>
            <Text className='text-white w-14 text-center'>{fontScale}%</Text>
            <TouchableOpacity
              onPress={() =>
                onFontScale(
                  EPUB_FONT_SCALES[
                    Math.min(scaleIndex + 1, EPUB_FONT_SCALES.length - 1)
                  ],
                )
              }
              disabled={scaleIndex === EPUB_FONT_SCALES.length - 1}
              className='flex-1 items-center bg-neutral-800 rounded-xl py-3'
              accessibilityRole='button'
              accessibilityLabel={t("books.reader.larger_text")}
            >
              <Text className='text-white text-xl font-bold'>A</Text>
            </TouchableOpacity>
          </View>

          <Text className='text-neutral-400 text-xs uppercase mt-5 mb-2'>
            {t("books.reader.theme")}
          </Text>
          <View className='flex-row' style={{ gap: 12 }}>
            {(["light", "sepia", "dark"] as ReaderTheme[]).map((value) => (
              <TouchableOpacity
                key={value}
                onPress={() => onTheme(value)}
                className='flex-1 items-center rounded-xl py-3'
                style={{
                  backgroundColor: READER_THEME_COLORS[value].background,
                  borderWidth: 2,
                  borderColor: theme === value ? Colors.primary : "#404040",
                }}
                accessibilityRole='button'
                accessibilityState={{ selected: theme === value }}
              >
                <Text style={{ color: READER_THEME_COLORS[value].text }}>
                  {t(`books.reader.theme_${value}`)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : (
        <View className='px-5 pt-2'>
          <Text className='text-neutral-400 text-xs uppercase mb-2'>
            {t("books.reader.direction")}
          </Text>
          {(["ltr", "rtl"] as ComicReadingDirection[]).map((value) => (
            <TouchableOpacity
              key={value}
              onPress={() => onDirection(value)}
              className='flex-row items-center justify-between bg-neutral-800 rounded-xl px-4 py-3 mb-2'
              accessibilityRole='button'
              accessibilityState={{ selected: direction === value }}
            >
              <Text className='text-white'>
                {t(`books.reader.direction_${value}`)}
              </Text>
              {direction === value && (
                <Ionicons name='checkmark' size={20} color={Colors.primary} />
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </SheetFrame>
  );
};

/** An EPUB's table of contents; picking an entry opens its chapter. */
export const ReaderContentsSheet: React.FC<{
  visible: boolean;
  onClose: () => void;
  toc: EpubTocEntry[];
  chapterCount: number;
  currentChapter: number;
  onPick: (chapter: number) => void;
}> = ({ visible, onClose, toc, chapterCount, currentChapter, onPick }) => {
  const { t } = useTranslation();
  // A book without a table of contents still lists its chapters by number.
  const entries: EpubTocEntry[] =
    toc.length > 0
      ? toc
      : Array.from({ length: chapterCount }, (_, chapter) => ({
          title: t("books.reader.chapter_number", { number: chapter + 1 }),
          chapter,
          depth: 0,
        }));

  return (
    <SheetFrame
      visible={visible}
      onClose={onClose}
      title={t("books.reader.contents")}
      tall
    >
      <FlatList
        data={entries}
        keyExtractor={(entry, index) => `${entry.chapter}-${index}`}
        renderItem={({ item: entry }) => (
          <TouchableOpacity
            onPress={() => onPick(entry.chapter)}
            className='py-3 pr-5'
            style={{ paddingLeft: 20 + entry.depth * 16 }}
            accessibilityRole='button'
          >
            <Text
              numberOfLines={2}
              className={
                entry.chapter === currentChapter
                  ? "text-accent-400 font-semibold"
                  : "text-white"
              }
            >
              {entry.title}
            </Text>
          </TouchableOpacity>
        )}
      />
    </SheetFrame>
  );
};
