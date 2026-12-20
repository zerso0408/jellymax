import { FlashList } from "@shopify/flash-list";
import type React from "react";
import type { ReactElement } from "react";
import { useWindowDimensions, View } from "react-native";
import { AudiobookCard } from "@/components/audiobooks/AudiobookCard";
import type { useAudiobookProgressMap } from "@/hooks/useAudiobookLibrary";
import type { Audiobook } from "@/utils/audiobooks/books";

const MIN_CARD_WIDTH = 110;
const GRID_PADDING = 16;
const GRID_GAP = 14;

interface Props {
  books: Audiobook[];
  progress: ReturnType<typeof useAudiobookProgressMap>;
  libraryId?: string;
  bottomInset: number;
  refreshControl?: ReactElement;
  emptyComponent?: ReactElement;
}

/** Audiobooks in as many columns as the window has room for. */
export const AudiobookGrid: React.FC<Props> = ({
  books,
  progress,
  libraryId,
  bottomInset,
  refreshControl,
  emptyComponent,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const columns = Math.max(
    2,
    Math.floor(
      (windowWidth - GRID_PADDING * 2 + GRID_GAP) / (MIN_CARD_WIDTH + GRID_GAP),
    ),
  );
  const cardWidth =
    (windowWidth - GRID_PADDING * 2 - GRID_GAP * (columns - 1)) / columns;

  return (
    <FlashList
      data={books}
      numColumns={columns}
      key={columns}
      keyExtractor={(book) => book.id}
      keyboardDismissMode='on-drag'
      contentContainerStyle={{
        paddingHorizontal: GRID_PADDING - GRID_GAP / 2,
        paddingBottom: bottomInset,
      }}
      refreshControl={refreshControl}
      ListEmptyComponent={emptyComponent}
      renderItem={({ item: book }) => {
        const entry = progress.get(book.id);
        return (
          <View style={{ paddingHorizontal: GRID_GAP / 2, marginBottom: 18 }}>
            <AudiobookCard
              book={book}
              width={cardWidth}
              libraryId={libraryId}
              progress={entry?.fraction}
              finished={entry?.point.finished}
              secondsLeft={entry ? entry.duration - entry.listened : undefined}
            />
          </View>
        );
      }}
    />
  );
};
