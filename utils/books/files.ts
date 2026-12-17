import type { Api } from "@jellyfin/sdk";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { Directory, File, Paths } from "expo-file-system";
import {
  BOOK_CACHE_DIR,
  BOOK_DOWNLOADS_DIR,
  BOOK_DOWNLOADS_KEY,
} from "@/constants/Books";
import { bookExtension } from "@/utils/books/format";
import {
  getJellyfinHeadersForUrl,
  optionsWithOptionalHeaders,
} from "@/utils/customHeaders";
import { getAuthHeaders } from "@/utils/jellyfin/jellyfin";
import { storage } from "@/utils/mmkv";

/**
 * A book's file on the device. A kept download lives in Documents/books and
 * is listed in MMKV, so the app can list and open it without a server. A
 * book opened without being kept is fetched into the cache, which the
 * system may clear; the reader fetches it again then.
 */

export interface DownloadedBook {
  item: BaseItemDto;
  extension: string;
  size: number;
  downloadedAt: number;
}

const fileName = (itemId: string, extension: string | null) =>
  `${itemId}.${extension ?? "bin"}`;

const downloadsDir = () => new Directory(Paths.document, BOOK_DOWNLOADS_DIR);
const cacheFilesDir = () => new Directory(Paths.cache, BOOK_CACHE_DIR, "files");

/** The folder a book's extracted pages or chapters are cached in. */
export const bookWorkDir = (itemId: string) =>
  new Directory(Paths.cache, BOOK_CACHE_DIR, "open", itemId);

const ensureDir = (dir: Directory) => {
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
};

/**
 * The file's URL with no token in it: the token goes in the Authorization
 * header, so it never reaches a native download log.
 */
export const bookDownloadUrl = (api: Api, itemId: string) =>
  `${api.basePath.replace(/\/+$/, "")}/Items/${itemId}/Download`;

/** What the server and a gateway in front of it need to hand the file out. */
export const bookRequestHeaders = (api: Api, url: string) => ({
  ...(getJellyfinHeadersForUrl(url, api.basePath) ?? {}),
  ...getAuthHeaders(api),
});

// ---------------------------------------------------------------- index

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const readIndex = (): Record<string, DownloadedBook> => {
  try {
    const raw = storage.getString(BOOK_DOWNLOADS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return {};
    const result: Record<string, DownloadedBook> = {};
    for (const [id, entry] of Object.entries(parsed)) {
      if (
        isRecord(entry) &&
        isRecord(entry.item) &&
        typeof entry.extension === "string"
      ) {
        result[id] = entry as unknown as DownloadedBook;
      }
    }
    return result;
  } catch {
    return {};
  }
};

const writeIndex = (index: Record<string, DownloadedBook>) => {
  try {
    storage.set(BOOK_DOWNLOADS_KEY, JSON.stringify(index));
  } catch {
    // The file stays; it is listed again by the next download that saves.
  }
};

const listeners = new Set<() => void>();

/** Calls `listener` whenever a book is downloaded or deleted. */
export const subscribeBookDownloads = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const notify = () => {
  for (const listener of listeners) listener();
};

/** The kept downloads, newest first, those whose file is gone left out. */
export const getDownloadedBooks = (): DownloadedBook[] =>
  Object.values(readIndex())
    .filter(
      (entry) =>
        new File(downloadsDir(), fileName(entry.item.Id ?? "", entry.extension))
          .exists,
    )
    .sort((a, b) => b.downloadedAt - a.downloadedAt);

export const getDownloadedBook = (itemId: string): DownloadedBook | null => {
  const entry = readIndex()[itemId];
  if (!entry) return null;
  const file = new File(downloadsDir(), fileName(itemId, entry.extension));
  return file.exists ? entry : null;
};

const downloadedFile = (itemId: string): File | null => {
  const entry = getDownloadedBook(itemId);
  return entry
    ? new File(downloadsDir(), fileName(itemId, entry.extension))
    : null;
};

// ---------------------------------------------------------------- fetching

const inFlight = new Map<string, Promise<File>>();

const fetchTo = async (api: Api, itemId: string, destination: File) => {
  const url = bookDownloadUrl(api, itemId);
  // A transfer lands on a .part name and is moved once whole, so a cut one
  // never passes for the book.
  const pending = new File(
    destination.parentDirectory,
    `${destination.name}.part`,
  );
  if (pending.exists) pending.delete();
  await File.downloadFileAsync(
    url,
    pending,
    optionsWithOptionalHeaders(
      { idempotent: true },
      bookRequestHeaders(api, url),
    ),
  );
  if (destination.exists) destination.delete();
  pending.move(destination);
  return destination;
};

/**
 * The book's file on the device, fetched into the cache when it is neither
 * kept nor cached. Two readers asking at once share one transfer.
 */
export const ensureBookFile = async (
  api: Api | null,
  item: BaseItemDto,
): Promise<File> => {
  const itemId = item.Id;
  if (!itemId) throw new Error("Book has no id");
  const kept = downloadedFile(itemId);
  if (kept) return kept;

  const cached = new File(
    ensureDir(cacheFilesDir()),
    fileName(itemId, bookExtension(item)),
  );
  if (cached.exists && cached.size > 0) return cached;
  if (!api) throw new Error("Book is not downloaded and there is no server");

  const key = `cache:${itemId}`;
  const running = inFlight.get(key);
  if (running) return running;
  const task = fetchTo(api, itemId, cached).finally(() => inFlight.delete(key));
  inFlight.set(key, task);
  return task;
};

/** A copy of the item small enough to keep, enough for a list and the page. */
const slimItem = (item: BaseItemDto): BaseItemDto => ({
  Id: item.Id,
  ServerId: item.ServerId,
  Name: item.Name,
  Type: item.Type,
  MediaType: item.MediaType,
  Path: item.Path,
  Container: item.Container,
  Overview: item.Overview,
  ProductionYear: item.ProductionYear,
  Genres: item.Genres,
  People: item.People?.filter((person) => person.Type === "Author"),
  AlbumArtist: item.AlbumArtist,
  ParentId: item.ParentId,
  ImageTags: item.ImageTags,
  PrimaryImageAspectRatio: item.PrimaryImageAspectRatio,
  SeriesName: item.SeriesName,
  IndexNumber: item.IndexNumber,
  DateCreated: item.DateCreated,
});

/** Keeps the book on the device for reading offline. */
export const downloadBook = async (api: Api, item: BaseItemDto) => {
  const itemId = item.Id;
  if (!itemId) throw new Error("Book has no id");
  const key = `keep:${itemId}`;
  const running = inFlight.get(key);
  if (running) return running;

  const task = (async () => {
    const extension = bookExtension(item) ?? "bin";
    const destination = new File(
      ensureDir(downloadsDir()),
      fileName(itemId, extension),
    );
    // A book already open sits in the cache: move it over instead of
    // fetching it a second time.
    const cached = new File(cacheFilesDir(), fileName(itemId, extension));
    if (cached.exists && cached.size > 0) {
      if (destination.exists) destination.delete();
      cached.move(destination);
    } else {
      await fetchTo(api, itemId, destination);
    }
    const index = readIndex();
    index[itemId] = {
      item: slimItem(item),
      extension,
      size: destination.size,
      downloadedAt: Date.now(),
    };
    writeIndex(index);
    notify();
    return destination;
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, task);
  return task;
};

export const isBookDownloading = (itemId: string) =>
  inFlight.has(`keep:${itemId}`);

export const deleteBookDownload = (itemId: string) => {
  const index = readIndex();
  const entry = index[itemId];
  if (entry) {
    const file = new File(downloadsDir(), fileName(itemId, entry.extension));
    try {
      if (file.exists) file.delete();
    } catch {
      // Listed no more either way; a leftover file is only space.
    }
    delete index[itemId];
    writeIndex(index);
  }
  notify();
};

/** Drops what reading a book left in the cache: its file and its pages. */
export const clearBookCache = (itemId: string) => {
  for (const entry of [bookWorkDir(itemId)]) {
    try {
      if (entry.exists) entry.delete();
    } catch {
      // The system clears the cache in its own time.
    }
  }
};
