import type { Audiobook } from "@/utils/audiobooks/books";
import { isInProgress, type ResumePoint } from "@/utils/audiobooks/progress";

/** What the Listen now page knows of a book's progress, by its id. */
export type ListenNowProgress = ReadonlyMap<string, { point: ResumePoint }>;

/** The big card on top: the book to go on with, or one to start. */
export interface ListenNowHero {
  book: Audiobook;
  kind: "resume" | "discover";
}

export type ListenNowSectionKind =
  | "listening"
  | "added"
  | "author"
  | "genre"
  | "finished"
  | "downloaded";

export interface ListenNowSection {
  key: string;
  kind: ListenNowSectionKind;
  /** The author's or the genre's name, for the rows named after one. */
  name?: string;
  books: Audiobook[];
}

export interface ListenNowInput {
  books: Audiobook[];
  progress: ListenNowProgress;
  /** The book loaded in the player, unless it is finished. */
  currentBookId?: string | null;
  downloadedIds: ReadonlySet<string>;
  isOffline: boolean;
  rowLimit: number;
}

/** At most this many rows named after an author, and as many after a genre. */
const NAMED_ROWS = 2;

/**
 * Genres that only say what every book of the library is. Rippers and taggers
 * write them into the genre tag, and a row named after one holds everything.
 */
const GENERIC_GENRES = new Set([
  "audiobook",
  "audiobooks",
  "audio book",
  "hörbuch",
  "hörbücher",
  "hoerbuch",
  "spoken word",
  "speech",
  "books & spoken",
]);

const ids = (books: Audiobook[]) =>
  books
    .map((book) => book.id)
    .sort()
    .join("\n");

const newestFirst = (a: Audiobook, b: Audiobook) =>
  (b.dateCreated ?? "").localeCompare(a.dateCreated ?? "");

/**
 * The books by name of a tag (author, genre), keeping only names that make a
 * row worth showing: two books at least, and not the whole library, which
 * every other row already shows.
 */
const groupsBy = (
  books: Audiobook[],
  names: (book: Audiobook) => readonly string[] | null | undefined,
): [string, Audiobook[]][] => {
  const groups = new Map<string, Audiobook[]>();
  for (const book of books) {
    for (const name of new Set(names(book) ?? [])) {
      const trimmed = name.trim();
      if (!trimmed) continue;
      const group = groups.get(trimmed) ?? [];
      group.push(book);
      groups.set(trimmed, group);
    }
  }
  return [...groups].filter(
    ([, group]) => group.length >= 2 && group.length < books.length,
  );
};

/**
 * The Listen now page: a book on top to go on with, or else the newest one not
 * heard yet, then rows. Continue listening holds the rest of what is being
 * heard, latest first; after the newest books come the authors and genres the
 * library has several books of, the author of the book on top first; then the
 * books heard to the end and the ones on this device.
 */
export const buildListenNow = ({
  books,
  progress,
  currentBookId,
  downloadedIds,
  isOffline,
  rowLimit,
}: ListenNowInput): {
  hero: ListenNowHero | null;
  sections: ListenNowSection[];
} => {
  const point = (book: Audiobook) => progress.get(book.id)?.point;
  const finished = (book: Audiobook) => !!point(book)?.finished;

  const listening = books
    .filter((book) => {
      const entry = point(book);
      return book.id === currentBookId || (!!entry && isInProgress(entry));
    })
    .sort((a, b) => {
      // The book in the player first, then the latest listened.
      if (a.id === currentBookId) return -1;
      if (b.id === currentBookId) return 1;
      return (point(b)?.at ?? 0) - (point(a)?.at ?? 0);
    });

  const newest = [...books].sort(newestFirst);
  const unheard = newest.find(
    (book) => !finished(book) && !listening.includes(book),
  );
  const hero: ListenNowHero | null = listening[0]
    ? { book: listening[0], kind: "resume" }
    : unheard
      ? { book: unheard, kind: "discover" }
      : null;

  const sections: ListenNowSection[] = [];
  const push = (section: ListenNowSection) => {
    if (section.books.length > 0) {
      sections.push({ ...section, books: section.books.slice(0, rowLimit) });
    }
  };

  push({ key: "listening", kind: "listening", books: listening.slice(1) });
  if (!isOffline) {
    push({
      key: "added",
      kind: "added",
      books: newest.filter((book) => book !== hero?.book),
    });
  }

  const heroAuthors = new Set(hero?.book.authors ?? []);
  const authors = groupsBy(books, (book) => book.authors)
    .sort(
      ([a, left], [b, right]) =>
        Number(heroAuthors.has(b)) - Number(heroAuthors.has(a)) ||
        right.length - left.length ||
        a.localeCompare(b),
    )
    .slice(0, NAMED_ROWS);
  // A named row that repeats one before it, book for book, says nothing new.
  const shown = new Set<string>();
  const isNew = (group: Audiobook[]) => {
    const key = ids(group);
    if (shown.has(key)) return false;
    shown.add(key);
    return true;
  };
  for (const [name, group] of authors) {
    if (!isNew(group)) continue;
    push({
      key: `author:${name}`,
      kind: "author",
      name,
      books: [...group].sort(newestFirst),
    });
  }

  const genres = groupsBy(books, (book) =>
    book.genres?.filter((genre) => !GENERIC_GENRES.has(genre.toLowerCase())),
  )
    .filter(([, group]) => isNew(group))
    .sort(
      ([a, left], [b, right]) =>
        right.length - left.length || a.localeCompare(b),
    )
    .slice(0, NAMED_ROWS);
  for (const [name, group] of genres) {
    push({
      key: `genre:${name}`,
      kind: "genre",
      name,
      books: group.filter((book) => !finished(book)).sort(newestFirst),
    });
  }

  push({
    key: "finished",
    kind: "finished",
    books: books
      .filter(finished)
      .sort((a, b) => (point(b)?.at ?? 0) - (point(a)?.at ?? 0)),
  });
  push({
    key: "downloaded",
    kind: "downloaded",
    books: books.filter((book) => downloadedIds.has(book.id)),
  });

  return { hero, sections };
};
