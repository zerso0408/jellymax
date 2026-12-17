import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, PixelRatio, StyleSheet, View } from "react-native";
import { Text } from "@/components/common/Text";
import {
  COMIC_PAGES_PRELOAD_AHEAD,
  COMIC_PAGES_PRELOAD_BEHIND,
  PDF_PAGE_MAX_RENDER_WIDTH,
} from "@/constants/Books";
import type { ComicReadingDirection } from "@/utils/atoms/settings";
import type { PageSource } from "@/utils/books/pageSources";
import { pageTurnFor, swipeTurnFor } from "@/utils/books/pageTurns";
import { ZoomablePage } from "./ZoomablePage";

interface Props {
  source: PageSource;
  page: number;
  direction: ComicReadingDirection;
  width: number;
  height: number;
  onPageChange: (page: number) => void;
  /** A tap in the middle, which shows or hides the bars. */
  onToggleChrome: () => void;
  errorText: string;
}

/**
 * A comic's or a PDF's pages, one at a time. The page shown and a few
 * either side are prepared ahead, so a turn shows the next page at once.
 */
export const PageReader: React.FC<Props> = ({
  source,
  page,
  direction,
  width,
  height,
  onPageChange,
  onToggleChrome,
  errorText,
}) => {
  const [uris, setUris] = useState<Record<number, string>>({});
  const [failed, setFailed] = useState<Record<number, boolean>>({});
  const renderWidth = Math.min(
    PDF_PAGE_MAX_RENDER_WIDTH,
    Math.ceil(width * PixelRatio.get()),
  );

  useEffect(() => {
    let cancelled = false;
    const wanted = [page];
    for (let i = 1; i <= COMIC_PAGES_PRELOAD_AHEAD; i++) wanted.push(page + i);
    for (let i = 1; i <= COMIC_PAGES_PRELOAD_BEHIND; i++) wanted.push(page - i);
    // One after another, the page shown first.
    (async () => {
      for (const index of wanted) {
        if (cancelled) return;
        if (index < 0 || index >= source.pageCount) continue;
        try {
          const image = await source.getPage(index, renderWidth);
          if (cancelled) return;
          setUris((current) =>
            current[index] === image.uri
              ? current
              : { ...current, [index]: image.uri },
          );
        } catch {
          if (!cancelled && index === page) {
            setFailed((current) => ({ ...current, [index]: true }));
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [page, source, renderWidth]);

  const turn = useCallback(
    (delta: number) => {
      const next = Math.max(0, Math.min(page + delta, source.pageCount - 1));
      if (next !== page) onPageChange(next);
    },
    [page, source.pageCount, onPageChange],
  );

  const onTap = useCallback(
    (x: number) => {
      const delta = pageTurnFor(x, direction);
      if (delta === 0) onToggleChrome();
      else turn(delta);
    },
    [direction, onToggleChrome, turn],
  );

  const onSwipe = useCallback(
    (swipe: "left" | "right") => turn(swipeTurnFor(swipe, direction)),
    [direction, turn],
  );

  const uri = uris[page] ?? null;

  return (
    <View style={{ width, height }}>
      <ZoomablePage
        key={page}
        uri={uri}
        width={width}
        height={height}
        background='black'
        onSwipe={onSwipe}
        onTap={onTap}
      />
      {!uri && (
        <View style={styles.overlay} pointerEvents='none'>
          {failed[page] ? (
            <Text className='text-neutral-400 text-center px-8'>
              {errorText}
            </Text>
          ) : (
            <ActivityIndicator color='white' />
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
});
