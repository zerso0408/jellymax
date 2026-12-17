import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtomValue } from "jotai";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { BOOK_PROGRESS_SAVE_DEBOUNCE_MS } from "@/constants/Books";
import { useInvalidateBook } from "@/hooks/useBooks";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import {
  type BookPosition,
  bookAccountKey,
  setBookProgress,
} from "@/utils/books/progress";
import { reportBookProgress } from "@/utils/books/report";

/**
 * Keeps the reader's place: on the device at every turn, on the server a
 * moment after the last one, when the app goes to the background, and when
 * the reader closes.
 */
export const useReaderProgress = (item: BaseItemDto | null | undefined) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const invalidate = useInvalidateBook();
  const pending = useRef<{ position: BookPosition; share: number } | null>(
    null,
  );
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sentAny = useRef(false);
  // The latest of everything a flush reads, so the unmount flush sends the
  // last place with the session it had.
  const latest = useRef({ api, user, item });
  latest.current = { api, user, item };

  const flush = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const next = pending.current;
    const {
      api: currentApi,
      user: currentUser,
      item: currentItem,
    } = latest.current;
    if (!next || !currentApi || !currentUser?.Id || !currentItem?.Id) {
      return Promise.resolve(false);
    }
    pending.current = null;
    sentAny.current = true;
    return reportBookProgress({
      api: currentApi,
      userId: currentUser.Id,
      itemId: currentItem.Id,
      position: next.position,
      share: next.share,
    });
  }, []);

  const save = useCallback(
    (position: BookPosition, share: number) => {
      const itemId = latest.current.item?.Id;
      if (!itemId) return;
      setBookProgress(bookAccountKey(latest.current.user), {
        itemId,
        position,
        share,
        updatedAt: Date.now(),
      });
      pending.current = { position, share };
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        void flush();
      }, BOOK_PROGRESS_SAVE_DEBOUNCE_MS);
    },
    [flush],
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") void flush();
    });
    return () => {
      subscription.remove();
      const itemId = latest.current.item?.Id;
      // The page and the lists ask the server again once it has the place.
      void flush().finally(() => {
        if (sentAny.current && itemId) invalidate(itemId);
      });
    };
  }, [flush, invalidate]);

  return save;
};
