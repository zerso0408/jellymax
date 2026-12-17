import { makeApi } from "@/test-utils/jellyfinApi";
import { reportBookProgress } from "./report";
import { canSendToKindle, isPlausibleEmail, shareFileName } from "./send";

describe("the Kindle address", () => {
  test("takes an address and catches typos", () => {
    expect(isPlausibleEmail("reader_42@kindle.com")).toBe(true);
    expect(isPlausibleEmail("  reader@kindle.com ")).toBe(true);
    expect(isPlausibleEmail("reader@kindle")).toBe(false);
    expect(isPlausibleEmail("reader kindle.com")).toBe(false);
    expect(isPlausibleEmail("")).toBe(false);
  });
});

describe("what a book travels as", () => {
  // Amazon titles a document after its file name: the id would be the title.
  test("is named after the book", () => {
    expect(shareFileName({ Name: "Der Prozess" }, "epub")).toBe(
      "Der Prozess.epub",
    );
  });

  test("drops what file systems and mail apps refuse", () => {
    expect(shareFileName({ Name: 'AC/DC: "Live"?\u0007' }, "pdf")).toBe(
      "AC DC Live.pdf",
    );
    expect(shareFileName({ Name: "///" }, "pdf")).toBe("book.pdf");
  });

  test("goes to Kindle only in a format Amazon takes", () => {
    expect(canSendToKindle({ Path: "/b/a.epub" })).toBe(true);
    expect(canSendToKindle({ Path: "/b/a.cbz" })).toBe(false);
  });
});

describe("saving the place on the server", () => {
  // Reported as playback, a book with no run time is marked played to the
  // end by the server: the place is written to the user data instead.
  test("writes jellyfin-web's position to the user data", async () => {
    const api = makeApi();
    api.mock.onPost(/\/UserItems\/book-1\/UserData/).reply(200, {});
    await expect(
      reportBookProgress({
        api,
        userId: "user-1",
        itemId: "book-1",
        position: { kind: "pages", page: 7, pageCount: 30 },
        share: 0.27,
      }),
    ).resolves.toBe(true);
    const body = JSON.parse(api.mock.history.post[0].data);
    expect(body.PlaybackPositionTicks).toBe(70_000);
    expect(body.Played).toBeUndefined();
    expect(api.mock.history.post[0].url).toContain("userId=user-1");
  });

  test("marks a book read to its end as played, to start over next time", async () => {
    const api = makeApi();
    api.mock.onPost(/\/UserItems\/book-1\/UserData/).reply(200, {});
    await reportBookProgress({
      api,
      userId: "user-1",
      itemId: "book-1",
      position: { kind: "epub", chapter: 9, chapterShare: 0.99 },
      share: 1,
    });
    const body = JSON.parse(api.mock.history.post[0].data);
    expect(body).toMatchObject({ Played: true, PlaybackPositionTicks: 0 });
  });

  test("keeps going offline, the device keeps the place", async () => {
    const api = makeApi();
    api.mock.onPost(/\/UserItems\/book-1\/UserData/).networkError();
    await expect(
      reportBookProgress({
        api,
        userId: "user-1",
        itemId: "book-1",
        position: { kind: "pages", page: 1, pageCount: 3 },
        share: 0.5,
      }),
    ).resolves.toBe(false);
  });
});
