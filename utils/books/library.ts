import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import type { LocalBookProgress } from "@/utils/books/progress";

/** The book library's lists: who wrote a title, and which are being read. */

export type BookSort = "title" | "added" | "year" | "read";

/** The people a book names as its authors. */
export const bookAuthors = (item: BaseItemDto): string[] => {
  const authors =
    item.People?.filter((person) => person.Type === "Author")
      .map((person) => person.Name)
      .filter((name): name is string => !!name) ?? [];
  if (authors.length > 0) return authors;
  // Jellyfin's comic and OPF readers fill the album artist when they find
  // no author entry.
  return item.AlbumArtist ? [item.AlbumArtist] : [];
};

const lastRead = (
  item: BaseItemDto,
  local: LocalBookProgress | undefined,
): number => {
  const server = item.UserData?.LastPlayedDate
    ? Date.parse(item.UserData.LastPlayedDate)
    : 0;
  return Math.max(Number.isFinite(server) ? server : 0, local?.updatedAt ?? 0);
};

/**
 * The titles being read, the latest first: the server's list, less what
 * the device read to its end since.
 */
export const continueReading = (
  items: readonly BaseItemDto[],
  progress: ReadonlyMap<string, LocalBookProgress>,
  limit: number,
): BaseItemDto[] =>
  items
    .filter((item) => {
      if (item.UserData?.Played) return false;
      const local = progress.get(item.Id ?? "");
      if (local) return local.share > 0 && local.share < 1;
      return (item.UserData?.PlaybackPositionTicks ?? 0) > 0;
    })
    .sort(
      (a, b) =>
        lastRead(b, progress.get(b.Id ?? "")) -
        lastRead(a, progress.get(a.Id ?? "")),
    )
    .slice(0, limit);

/** How many of each a `books` library holds, as useBookLibraryKinds counts them. */
export interface BookLibraryKinds {
  books: number;
  audiobooks: number;
}

/**
 * Whether a `books` library opens on its audiobook screens rather than its
 * e-books. A library of audiobooks often holds a few e-books besides, the
 * text of a book it also has as audio, or a file the server took for one: it
 * is still an audiobook library, and opens as one.
 */
export const opensOnAudiobooks = (kinds: BookLibraryKinds | undefined) =>
  !!kinds && kinds.audiobooks > 0 && kinds.audiobooks >= kinds.books;
