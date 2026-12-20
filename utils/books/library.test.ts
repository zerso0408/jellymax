import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import {
  bookAuthors,
  bookLibraryHref,
  continueReading,
  opensOnAudiobooks,
} from "./library";
import type { LocalBookProgress } from "./progress";

const book = (
  id: string,
  name: string,
  extra: Partial<BaseItemDto> = {},
): BaseItemDto => ({
  Id: id,
  Name: name,
  Type: "Book",
  Path: `/books/${name}.epub`,
  ...extra,
});

const progress = (
  itemId: string,
  share: number,
  updatedAt: number,
): LocalBookProgress => ({
  itemId,
  share,
  updatedAt,
  position: { kind: "pages", page: 1, pageCount: 10 },
});

describe("a book's authors", () => {
  test("are its author people", () => {
    expect(
      bookAuthors(
        book("1", "a", {
          People: [
            { Name: "Kafka", Type: "Author" },
            { Name: "Max Brod", Type: "Editor" },
          ],
        }),
      ),
    ).toEqual(["Kafka"]);
  });

  test("fall back on the album artist", () => {
    expect(bookAuthors(book("1", "a", { AlbumArtist: "Moebius" }))).toEqual([
      "Moebius",
    ]);
  });
});

describe("continue reading", () => {
  test("lists what is started and not finished, the latest first", () => {
    const items = [
      book("server", "S", {
        UserData: {
          Key: "k",
          PlaybackPositionTicks: 50_000,
          LastPlayedDate: "2026-12-01T00:00:00Z",
        },
      }),
      book("local", "L"),
      book("done", "D", {
        UserData: { Key: "k", Played: true, PlaybackPositionTicks: 0 },
      }),
      book("new", "N"),
    ];
    const local = new Map([
      ["local", progress("local", 0.4, Date.parse("2026-12-10"))],
      ["done", progress("done", 0.5, Date.parse("2026-12-11"))],
    ]);
    expect(continueReading(items, local, 10).map((i) => i.Id)).toEqual([
      "local",
      "server",
    ]);
  });

  test("leaves out a book read to its end on the device", () => {
    const local = new Map([["x", progress("x", 1, 5)]]);
    expect(continueReading([book("x", "X")], local, 10)).toEqual([]);
  });
});

describe("opensOnAudiobooks", () => {
  it("opens a library of audiobooks with a few e-books on its audiobooks", () => {
    expect(opensOnAudiobooks({ books: 2, audiobooks: 14 })).toBe(true);
  });

  it("opens a library of audiobooks alone on its audiobooks", () => {
    expect(opensOnAudiobooks({ books: 0, audiobooks: 3 })).toBe(true);
  });

  it("keeps a library of mostly e-books on its e-books", () => {
    expect(opensOnAudiobooks({ books: 40, audiobooks: 2 })).toBe(false);
  });

  it("keeps a library with no audiobooks, or not counted yet, on its e-books", () => {
    expect(opensOnAudiobooks({ books: 0, audiobooks: 0 })).toBe(false);
    expect(opensOnAudiobooks(undefined)).toBe(false);
  });
});

describe("bookLibraryHref", () => {
  it("opens a library of mostly audiobooks straight on its audiobooks", () => {
    expect(bookLibraryHref("lib", { books: 2, audiobooks: 14 })).toBe(
      "/(auth)/(tabs)/(libraries)/audiobooks/lib",
    );
  });

  it("opens one of e-books, or one not counted yet, on its e-books", () => {
    expect(bookLibraryHref("lib", { books: 9, audiobooks: 1 })).toBe(
      "/(auth)/(tabs)/(libraries)/books/lib",
    );
    expect(bookLibraryHref("lib", undefined)).toBe(
      "/(auth)/(tabs)/(libraries)/books/lib",
    );
  });
});
