import type { Audiobook } from "./books";
import { buildListenNow, type ListenNowProgress } from "./listenNow";
import type { ResumePoint } from "./progress";

const book = (id: string, extra: Partial<Audiobook> = {}): Audiobook => ({
  id,
  title: id,
  authors: [],
  narrators: [],
  imageItemId: null,
  folderId: null,
  parts: [],
  ...extra,
});

const at = (
  partPosition: number,
  when: number,
  finished = false,
): { point: ResumePoint } => ({
  point: { partIndex: 0, partPosition, finished, at: when },
});

const build = (
  books: Audiobook[],
  progress: ListenNowProgress = new Map(),
  extra: {
    currentBookId?: string;
    downloaded?: string[];
    offline?: boolean;
  } = {},
) =>
  buildListenNow({
    books,
    progress,
    currentBookId: extra.currentBookId,
    downloadedIds: new Set(extra.downloaded ?? []),
    isOffline: extra.offline ?? false,
    rowLimit: 10,
  });

const ids = (books: Audiobook[]) => books.map((b) => b.id);

describe("buildListenNow", () => {
  const older = book("older", { dateCreated: "2026-01-01" });
  const newer = book("newer", { dateCreated: "2026-06-01" });
  const newest = book("newest", { dateCreated: "2026-12-01" });

  it("puts the latest book being heard on top, the others in Continue listening", () => {
    const { hero, sections } = build(
      [older, newer, newest],
      new Map([
        ["older", at(10, 1)],
        ["newer", at(10, 2)],
      ]),
    );

    expect(hero).toEqual({ book: newer, kind: "resume" });
    expect(ids(sections.find((s) => s.kind === "listening")!.books)).toEqual([
      "older",
    ]);
  });

  it("puts the book in the player on top, even unstarted", () => {
    const { hero } = build([older, newer], new Map([["older", at(10, 5)]]), {
      currentBookId: "newer",
    });

    expect(hero?.book).toBe(newer);
  });

  it("offers the newest unheard book when nothing is being heard", () => {
    const { hero, sections } = build(
      [older, newer, newest],
      new Map([["newest", at(0, 9, true)]]),
    );

    expect(hero).toEqual({ book: newer, kind: "discover" });
    // Recently added leaves out the book already on top.
    expect(ids(sections.find((s) => s.kind === "added")!.books)).toEqual([
      "newest",
      "older",
    ]);
    expect(ids(sections.find((s) => s.kind === "finished")!.books)).toEqual([
      "newest",
    ]);
  });

  it("names a row after an author with several books, not one who wrote them all", () => {
    const a = book("a", { authors: ["Tolkien"] });
    const b = book("b", { authors: ["Tolkien"] });
    const c = book("c", { authors: ["Pratchett"] });

    expect(
      build([a, b, c]).sections.filter((s) => s.kind === "author"),
    ).toMatchObject([{ name: "Tolkien" }]);
    expect(build([a, b]).sections.filter((s) => s.kind === "author")).toEqual(
      [],
    );
  });

  it("leads with the author of the book on top", () => {
    const books = [
      book("p1", { authors: ["Pratchett"] }),
      book("p2", { authors: ["Pratchett"] }),
      book("p3", { authors: ["Pratchett"] }),
      book("t1", { authors: ["Tolkien"] }),
      book("t2", { authors: ["Tolkien"] }),
    ];

    const authors = build(books, new Map([["t1", at(5, 1)]])).sections.filter(
      (s) => s.kind === "author",
    );

    expect(authors.map((s) => s.name)).toEqual(["Tolkien", "Pratchett"]);
  });

  it("names rows after genres, leaving out what was heard to the end", () => {
    const books = [
      book("f1", { genres: ["Fantasy"] }),
      book("f2", { genres: ["Fantasy"] }),
      book("f3", { genres: ["Fantasy"] }),
      book("crime", { genres: ["Crime"] }),
    ];

    const genres = build(
      books,
      new Map([["f3", at(0, 1, true)]]),
    ).sections.filter((s) => s.kind === "genre");

    expect(genres).toHaveLength(1);
    expect(genres[0].name).toBe("Fantasy");
    expect(ids(genres[0].books).sort()).toEqual(["f1", "f2"]);
  });

  it("names no row after a genre that only says audiobook", () => {
    const books = [
      book("a", { genres: ["Audiobook"] }),
      book("b", { genres: ["Hörbuch", "Fantasy"] }),
      book("c", { genres: ["Audiobook", "Fantasy"] }),
      book("d"),
    ];

    const genres = build(books).sections.filter((s) => s.kind === "genre");

    expect(genres.map((s) => s.name)).toEqual(["Fantasy"]);
  });

  it("drops a genre row that holds the same books as an author row", () => {
    const books = [
      book("t1", { authors: ["Tolkien"], genres: ["Fantasy"] }),
      book("t2", { authors: ["Tolkien"], genres: ["Fantasy"] }),
      book("other", { authors: ["Lange"] }),
    ];

    const kinds = build(books).sections.map((s) => s.kind);

    expect(kinds).toContain("author");
    expect(kinds).not.toContain("genre");
  });

  it("shows no Recently added offline, and the downloads", () => {
    const { sections } = build([older, newer], new Map(), {
      offline: true,
      downloaded: ["older"],
    });

    expect(sections.map((s) => s.kind)).toEqual(["downloaded"]);
  });

  it("has nothing on top when every book was heard to the end", () => {
    expect(
      build([older], new Map([["older", at(0, 1, true)]])).hero,
    ).toBeNull();
  });
});
