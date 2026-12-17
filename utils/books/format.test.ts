import {
  bookCategory,
  bookExtension,
  bookMimeType,
  bookReaderKind,
  kindleAcceptsExtension,
} from "./format";

describe("a book's file", () => {
  test("is known by its path's extension, any case", () => {
    expect(bookExtension({ Path: "/books/Kafka/Der Prozess.EPUB" })).toBe(
      "epub",
    );
  });

  // A list that did not ask for the path has the container only.
  test("falls back on the container", () => {
    expect(bookExtension({ Container: "cbz,zip" })).toBe("cbz");
    expect(bookExtension({ MediaSources: [{ Path: "/x/a.pdf" }] })).toBe("pdf");
    expect(bookExtension({})).toBeNull();
  });
});

describe("how a book opens", () => {
  test("reads EPUB, PDF and comic archives", () => {
    expect(bookReaderKind("epub")).toBe("epub");
    expect(bookReaderKind("pdf")).toBe("pdf");
    for (const comic of ["cbz", "cbr", "cb7", "cbt"]) {
      expect(bookReaderKind(comic)).toBe("comic");
    }
  });

  test("hands everything else to another app", () => {
    expect(bookReaderKind("mobi")).toBe("unsupported");
    expect(bookReaderKind("azw3")).toBe("unsupported");
    expect(bookReaderKind(null)).toBe("unsupported");
  });

  test("calls comic archives comics and the rest books", () => {
    expect(bookCategory("cbr")).toBe("comic");
    expect(bookCategory("epub")).toBe("book");
    expect(bookCategory("mobi")).toBe("book");
  });
});

describe("Send to Kindle", () => {
  test("takes EPUB and PDF", () => {
    expect(kindleAcceptsExtension("epub")).toBe(true);
    expect(kindleAcceptsExtension("pdf")).toBe(true);
  });

  // Amazon dropped MOBI in 2022 and never took comic archives.
  test("refuses MOBI and comics", () => {
    expect(kindleAcceptsExtension("mobi")).toBe(false);
    expect(kindleAcceptsExtension("cbz")).toBe(false);
    expect(kindleAcceptsExtension(null)).toBe(false);
  });

  test("tells the mail app what it attaches", () => {
    expect(bookMimeType("epub")).toBe("application/epub+zip");
    expect(bookMimeType("pdf")).toBe("application/pdf");
    expect(bookMimeType("xyz")).toBe("application/octet-stream");
  });
});
