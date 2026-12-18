import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import type React from "react";
import { useCallback } from "react";
import { BookCover } from "@/components/books/BookCover";
import { HoverTouchable } from "@/components/common/HoverTouchable";
import { Text } from "@/components/common/Text";
import useRouter from "@/hooks/useAppRouter";
import { bookAuthors } from "@/utils/books/library";

interface Props {
  item: BaseItemDto;
  width: number;
  progress?: number | null;
  downloaded?: boolean;
}

/** A book or comic in a grid or a row: its cover, title and author. */
export const BookCard: React.FC<Props> = ({
  item,
  width,
  progress,
  downloaded,
}) => {
  const router = useRouter();
  const open = useCallback(() => {
    if (!item.Id) return;
    router.push({
      pathname: "/books/book/[bookId]",
      params: { bookId: item.Id },
    });
  }, [router, item.Id]);

  const finished = !!item.UserData?.Played;
  const authors = bookAuthors(item);

  return (
    <HoverTouchable
      onPress={open}
      style={{ width }}
      accessibilityRole='button'
      accessibilityLabel={item.Name ?? undefined}
    >
      <BookCover
        item={item}
        width={width}
        progress={progress}
        finished={finished}
        downloaded={downloaded}
      />
      <Text numberOfLines={2} className='text-white text-sm font-medium mt-2'>
        {item.Name}
      </Text>
      {authors.length > 0 && (
        <Text numberOfLines={1} className='text-neutral-400 text-xs'>
          {authors.join(", ")}
        </Text>
      )}
    </HoverTouchable>
  );
};
