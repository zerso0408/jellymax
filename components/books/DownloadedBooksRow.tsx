import type React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { BookCard } from "@/components/books/BookCard";
import { BOOK_COVER_RATIO } from "@/components/books/BookCover";
import { HorizontalScroll } from "@/components/common/HorizontalScroll";
import { Text } from "@/components/common/Text";
import { bookCardShare, useBookProgressMap } from "@/hooks/useBooks";
import type { DownloadedBook } from "@/utils/books/files";

const CARD_WIDTH = 110;
/** Room under a cover for two lines of title and one of author. */
const CARD_TEXT_HEIGHT = 64;

/**
 * The e-books and comics kept for offline reading, on the downloads screen:
 * the way to them without a server.
 */
export const DownloadedBooksRow: React.FC<{ books: DownloadedBook[] }> = ({
  books,
}) => {
  const { t } = useTranslation();
  const items = books.map((entry) => entry.item);
  const progress = useBookProgressMap(items);
  if (items.length === 0) return null;
  return (
    <View className='mb-4'>
      <Text className='text-lg font-bold px-4 mb-2'>{t("books.title")}</Text>
      <HorizontalScroll
        data={items}
        height={Math.round(CARD_WIDTH * BOOK_COVER_RATIO) + CARD_TEXT_HEIGHT}
        keyExtractor={(item) => item.Id ?? ""}
        renderItem={(item) => (
          <BookCard
            item={item}
            width={CARD_WIDTH}
            progress={bookCardShare(item, progress.get(item.Id ?? ""))}
          />
        )}
      />
    </View>
  );
};
