import type {
  BaseItemDto,
  BaseItemDtoQueryResult,
  BaseItemKind,
  ImageType,
  ItemFields,
  ItemSortBy,
  SortOrder,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useAtomValue } from "jotai";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  BOOK_CONTINUE_ROW_LIMIT,
  BOOK_LIBRARY_PAGE_SIZE,
  BOOK_LIST_FIELDS,
} from "@/constants/Books";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import {
  deleteBookDownload,
  downloadBook,
  getDownloadedBook,
  getDownloadedBooks,
  isBookDownloading,
  subscribeBookDownloads,
} from "@/utils/books/files";
import { bookExtension, bookReaderKind } from "@/utils/books/format";
import type { BookSort } from "@/utils/books/library";
import {
  bookAccountKey,
  displayShare,
  getBookProgress,
  type LocalBookProgress,
} from "@/utils/books/progress";
import { downloadsSupported } from "@/utils/downloadsSupported";
import { nextStartIndex } from "@/utils/jellyfin/search";

export const bookQueryKeys = {
  kinds: (libraryId: string) => ["books", "kinds", libraryId] as const,
  items: (libraryId: string, sort: BookSort, search: string) =>
    ["books", "items", libraryId, sort, search] as const,
  reading: (libraryId: string) => ["books", "reading", libraryId] as const,
  item: (itemId: string) => ["books", "item", itemId] as const,
};

/** What a `books` library holds: e-books and comics, audiobooks, or both. */
export const useBookLibraryKinds = (libraryId: string | undefined) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  return useQuery({
    queryKey: bookQueryKeys.kinds(libraryId ?? ""),
    enabled: !!api && !!user?.Id && !!libraryId,
    queryFn: async () => {
      const library = getLibraryApi(api!);
      const count = async (type: "Book" | "AudioBook") =>
        (
          await library.getItems({
            userId: user!.Id!,
            parentId: libraryId,
            recursive: true,
            includeItemTypes: [type],
            limit: 0,
            enableTotalRecordCount: true,
            enableImages: false,
            enableUserData: false,
          })
        ).data.TotalRecordCount ?? 0;
      const [books, audiobooks] = await Promise.all([
        count("Book"),
        count("AudioBook"),
      ]);
      return { books, audiobooks };
    },
  });
};

/** The server's order for each of the library's sorts. */
const SORTS: Record<
  BookSort,
  { sortBy: ItemSortBy[]; sortOrder: SortOrder[] }
> = {
  title: { sortBy: ["SortName"], sortOrder: ["Ascending"] },
  added: {
    sortBy: ["DateCreated", "SortName"],
    sortOrder: ["Descending", "Ascending"],
  },
  year: {
    sortBy: ["ProductionYear", "SortName"],
    sortOrder: ["Descending", "Ascending"],
  },
  read: {
    sortBy: ["DatePlayed", "SortName"],
    sortOrder: ["Descending", "Ascending"],
  },
};

const listRequest = (libraryId: string, userId: string) => ({
  userId,
  parentId: libraryId,
  recursive: true,
  includeItemTypes: ["Book"] as BaseItemKind[],
  fields: [...BOOK_LIST_FIELDS] as ItemFields[],
  enableUserData: true,
  imageTypeLimit: 1,
  enableImageTypes: ["Primary"] as ImageType[],
});

/**
 * A library's e-books and comics, page by page as the grid scrolls, in the
 * server's order and searched there: a library can hold tens of thousands.
 */
export const useBookLibraryPages = (
  libraryId: string | undefined,
  sort: BookSort,
  search: string,
) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const query = useInfiniteQuery({
    queryKey: bookQueryKeys.items(libraryId ?? "", sort, search),
    enabled: !!api && !!user?.Id && !!libraryId,
    initialPageParam: 0,
    getNextPageParam: (
      _last: BaseItemDtoQueryResult,
      pages: BaseItemDtoQueryResult[],
    ) => nextStartIndex(pages),
    placeholderData: keepPreviousData,
    queryFn: async ({ pageParam, signal }): Promise<BaseItemDtoQueryResult> =>
      (
        await getLibraryApi(api!).getItems(
          {
            ...listRequest(libraryId!, user!.Id!),
            ...SORTS[sort],
            ...(search ? { searchTerm: search } : {}),
            startIndex: pageParam,
            limit: BOOK_LIBRARY_PAGE_SIZE,
            enableTotalRecordCount: true,
          },
          { signal },
        )
      ).data,
  });
  const items = useMemo(
    () => query.data?.pages.flatMap((page) => page.Items ?? []) ?? [],
    [query.data],
  );
  const total = query.data?.pages[0]?.TotalRecordCount ?? items.length;
  return { ...query, items, total };
};

/** The library's books started and not finished, the latest first. */
export const useBooksBeingRead = (libraryId: string | undefined) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  return useQuery({
    queryKey: bookQueryKeys.reading(libraryId ?? ""),
    enabled: !!api && !!user?.Id && !!libraryId,
    queryFn: async ({ signal }) =>
      (
        await getLibraryApi(api!).getItems(
          {
            ...listRequest(libraryId!, user!.Id!),
            filters: ["IsResumable"],
            sortBy: ["DatePlayed"],
            sortOrder: ["Descending"],
            limit: BOOK_CONTINUE_ROW_LIMIT,
          },
          { signal },
        )
      ).data.Items ?? [],
  });
};

/**
 * One book, from the server, or from its download when there is no server
 * or the server has no answer.
 */
export const useBookItem = (itemId: string | undefined) => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const downloadsRevision = useBookDownloadsRevision();
  const downloaded = useMemo(
    () => (itemId ? (getDownloadedBook(itemId)?.item ?? null) : null),
    [itemId, downloadsRevision],
  );
  const query = useQuery({
    queryKey: bookQueryKeys.item(itemId ?? ""),
    enabled: !!api && !!user?.Id && !!itemId,
    queryFn: async () =>
      (
        await getLibraryApi(api!).getItem({
          itemId: itemId!,
          userId: user!.Id!,
        })
      ).data,
  });
  return {
    item: query.data ?? downloaded,
    isLoading: query.isLoading && !downloaded,
    isOffline: !api,
    refetch: query.refetch,
  };
};

/** Bumps whenever a book is downloaded or deleted, anywhere. */
export const useBookDownloadsRevision = () => {
  const [revision, setRevision] = useState(0);
  useEffect(
    () => subscribeBookDownloads(() => setRevision((value) => value + 1)),
    [],
  );
  return revision;
};

export const useDownloadedBooks = () => {
  const revision = useBookDownloadsRevision();
  return useMemo(() => getDownloadedBooks(), [revision]);
};

export type BookDownloadState = "none" | "downloading" | "done";

export const useBookDownload = (item: BaseItemDto | null | undefined) => {
  const api = useAtomValue(apiAtom);
  const itemId = item?.Id ?? "";
  const subscribe = useCallback(
    (listener: () => void) => subscribeBookDownloads(listener),
    [],
  );
  const [busy, setBusy] = useState(false);
  const done = useSyncExternalStore(subscribe, () =>
    itemId ? getDownloadedBook(itemId) !== null : false,
  );
  const state: BookDownloadState = done
    ? "done"
    : busy || (itemId && isBookDownloading(itemId))
      ? "downloading"
      : "none";

  const download = useCallback(async () => {
    if (!api || !item) return false;
    setBusy(true);
    try {
      await downloadBook(api, item);
      return true;
    } finally {
      setBusy(false);
    }
  }, [api, item]);

  const remove = useCallback(() => {
    if (itemId) deleteBookDownload(itemId);
  }, [itemId]);

  return { state, download, remove, canDownload: downloadsSupported && !!api };
};

/**
 * The device's reading progress of the given books, read again whenever
 * the screen comes back into focus (the reader writes it while open).
 */
export const useBookProgressMap = (items: readonly BaseItemDto[]) => {
  const user = useAtomValue(userAtom);
  const account = bookAccountKey(user);
  const [revision, setRevision] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setRevision((value) => value + 1);
    }, []),
  );
  return useMemo(() => {
    const map = new Map<string, LocalBookProgress>();
    for (const item of items) {
      if (!item.Id) continue;
      const progress = getBookProgress(account, item.Id);
      if (progress) map.set(item.Id, progress);
    }
    return map;
    // revision: read again on focus.
  }, [items, account, revision]);
};

/** The share read to draw on a book's cover, null when not started. */
export const bookCardShare = (
  item: BaseItemDto,
  local: LocalBookProgress | undefined,
) => {
  const kind =
    bookReaderKind(bookExtension(item)) === "epub" ? "epub" : "pages";
  return displayShare(local ?? null, item, kind);
};

/** Refreshes what the server says about a book after reading it. */
export const useInvalidateBook = () => {
  const queryClient = useQueryClient();
  return useCallback(
    (itemId: string) => {
      void queryClient.invalidateQueries({
        queryKey: bookQueryKeys.item(itemId),
      });
      void queryClient.invalidateQueries({ queryKey: ["books", "items"] });
      void queryClient.invalidateQueries({ queryKey: ["books", "reading"] });
    },
    [queryClient],
  );
};
