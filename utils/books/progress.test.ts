import {
  bookAccountKey,
  clearBookProgress,
  displayShare,
  epubPositionFromShare,
  epubShare,
  getBookProgress,
  isFinishedShare,
  type LocalBookProgress,
  pageFromTicks,
  pagesShare,
  positionToTicks,
  resumePoint,
  setBookProgress,
  shareFromTicks,
} from "./progress";

describe("the server position, as jellyfin-web keeps it", () => {
  // jellyfin-web's comics and PDF readers store the 0-based page as
  // milliseconds, its EPUB reader the share read × 1000 as milliseconds;
  // the playback manager turns milliseconds into ticks. Anything else and
  // the browser and the app open each other's books at the wrong place.
  test("writes a comic's or a PDF's page as page × 10 000 ticks", () => {
    expect(
      positionToTicks({ kind: "pages", page: 12, pageCount: 40 }, 0.3),
    ).toBe(120_000);
    expect(pageFromTicks(120_000)).toBe(12);
  });

  test("writes an EPUB's share as share × 10 000 000 ticks", () => {
    expect(
      positionToTicks({ kind: "epub", chapter: 3, chapterShare: 0.5 }, 0.25),
    ).toBe(2_500_000);
    expect(shareFromTicks(2_500_000)).toBe(0.25);
  });

  test("reads no position as the start", () => {
    expect(pageFromTicks(null)).toBe(0);
    expect(pageFromTicks(0)).toBe(0);
    expect(shareFromTicks(undefined)).toBe(0);
  });

  test("never reads an EPUB position past the end", () => {
    expect(shareFromTicks(90_000_000)).toBe(1);
  });
});

describe("the share read", () => {
  test("counts the page on screen as read", () => {
    expect(pagesShare(0, 4)).toBe(0.25);
    expect(pagesShare(3, 4)).toBe(1);
    expect(pagesShare(0, 0)).toBe(0);
  });

  test("weighs an EPUB's chapters by their size", () => {
    // A short title page and a long chapter: halfway into the long one is
    // most of the book.
    expect(epubShare(1, 0.5, [100, 900])).toBeCloseTo(0.55);
    expect(epubShare(0, 0, [100, 900])).toBe(0);
  });

  test("finds the chapter a share falls in, and back", () => {
    const weights = [100, 900];
    const position = epubPositionFromShare(0.55, weights);
    expect(position.chapter).toBe(1);
    expect(
      epubShare(position.chapter, position.chapterShare, weights),
    ).toBeCloseTo(0.55);
  });

  test("puts the end of the book in its last chapter", () => {
    expect(epubPositionFromShare(1, [10, 10])).toEqual({
      chapter: 1,
      chapterShare: 1,
    });
  });

  test("counts the last screen as finished", () => {
    expect(isFinishedShare(1)).toBe(true);
    expect(isFinishedShare(0.9)).toBe(false);
  });
});

describe("where a book opens", () => {
  const local: LocalBookProgress = {
    itemId: "book-1",
    position: { kind: "pages", page: 8, pageCount: 20 },
    share: 0.45,
    updatedAt: Date.parse("2026-12-10T10:00:00Z"),
  };

  test("opens at the device's place when the server has nothing newer", () => {
    expect(
      resumePoint({
        kind: "pages",
        local,
        userData: {
          Key: "k",
          PlaybackPositionTicks: 30_000,
          LastPlayedDate: "2026-12-09T10:00:00Z",
        },
      }),
    ).toEqual({ from: "local", position: local.position });
  });

  // Read on in the browser since: the browser's place wins.
  test("opens at the server's place when it was saved later", () => {
    expect(
      resumePoint({
        kind: "pages",
        local,
        userData: {
          Key: "k",
          PlaybackPositionTicks: 150_000,
          LastPlayedDate: "2026-12-11T10:00:00Z",
        },
      }),
    ).toEqual({ from: "server", page: 15 });
  });

  test("opens an EPUB at the server's share when the device has none", () => {
    expect(
      resumePoint({
        kind: "epub",
        local: null,
        userData: { Key: "k", PlaybackPositionTicks: 5_000_000 },
      }),
    ).toEqual({ from: "server", share: 0.5 });
  });

  test("opens at the start with nothing saved anywhere", () => {
    expect(resumePoint({ kind: "epub", local: null, userData: null })).toEqual({
      from: "start",
    });
  });

  // A place saved for another kind of reader (the file was replaced) is no
  // place in this one.
  test("ignores a device place of another kind", () => {
    expect(resumePoint({ kind: "epub", local, userData: undefined })).toEqual({
      from: "start",
    });
  });
});

describe("what a card shows", () => {
  test("shows a played book as finished", () => {
    expect(
      displayShare(null, { UserData: { Key: "k", Played: true } }, "pages"),
    ).toBe(1);
  });

  test("shows an EPUB read elsewhere by the server's share", () => {
    expect(
      displayShare(
        null,
        { UserData: { Key: "k", PlaybackPositionTicks: 2_000_000 } },
        "epub",
      ),
    ).toBe(0.2);
  });

  // The server knows the page, not how many there are.
  test("shows no share for a comic read only elsewhere", () => {
    expect(
      displayShare(
        null,
        { UserData: { Key: "k", PlaybackPositionTicks: 20_000 } },
        "pages",
      ),
    ).toBeNull();
  });
});

describe("the device's places", () => {
  const user = { Id: "user-1", ServerId: "server-1" };
  const account = bookAccountKey(user);
  const progress: LocalBookProgress = {
    itemId: "book-2",
    position: { kind: "epub", chapter: 2, chapterShare: 0.25 },
    share: 0.3,
    updatedAt: 1,
  };

  test("keeps a place per account", () => {
    setBookProgress(account, progress);
    expect(getBookProgress(account, "book-2")).toEqual(progress);
    expect(
      getBookProgress(
        bookAccountKey({ Id: "user-2", ServerId: "server-1" }),
        "book-2",
      ),
    ).toBeNull();
  });

  test("forgets a place when asked", () => {
    setBookProgress(account, progress);
    clearBookProgress(account, "book-2");
    expect(getBookProgress(account, "book-2")).toBeNull();
  });

  test("keeps nothing signed out", () => {
    expect(bookAccountKey(null)).toBeNull();
    setBookProgress(null, progress);
    expect(getBookProgress(null, "book-2")).toBeNull();
  });
});
