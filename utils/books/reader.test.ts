import { chapterForUrl } from "./epubLinks";
import {
  epubReaderCss,
  epubReaderScript,
  parseReaderMessage,
  readerCall,
} from "./epubReaderScript";
import { pageTurnFor, swipeTurnFor } from "./pageTurns";

describe("turning pages", () => {
  test("goes on from the right side and back from the left", () => {
    expect(pageTurnFor(0.9, "ltr")).toBe(1);
    expect(pageTurnFor(0.1, "ltr")).toBe(-1);
    expect(pageTurnFor(0.5, "ltr")).toBe(0);
  });

  // Manga read right to left: the left side turns forward.
  test("goes on from the left side when read right to left", () => {
    expect(pageTurnFor(0.1, "rtl")).toBe(1);
    expect(pageTurnFor(0.9, "rtl")).toBe(-1);
  });

  test("follows a swipe as a hand turns the page", () => {
    expect(swipeTurnFor("left", "ltr")).toBe(1);
    expect(swipeTurnFor("right", "ltr")).toBe(-1);
    expect(swipeTurnFor("right", "rtl")).toBe(1);
  });
});

describe("the EPUB page script", () => {
  const style = {
    theme: "sepia" as const,
    fontScale: 115,
    marginX: 20,
    marginTop: 60,
    marginBottom: 40,
  };

  test("lays a chapter out in screen-wide columns, one a page", () => {
    const css = epubReaderCss(style);
    expect(css).toContain("column-width:calc(100vw - 40px)");
    expect(css).toContain("column-gap:40px");
    expect(css).toContain("font-size:115%");
    expect(css).toContain("#f4ecd8");
  });

  test("opens at the start position it is given", () => {
    const script = epubReaderScript(style, { atEnd: true });
    expect(script).toContain('{"atEnd":true}');
    expect(script).not.toContain("__START__");
    expect(script).not.toContain("__CSS__");
  });

  // A `$` in the style sheet must not be read as a replacement pattern.
  test("carries the style sheet as written", () => {
    expect(epubReaderScript(style, { share: 0.5 })).toContain(
      JSON.stringify(epubReaderCss(style)),
    );
  });

  test("is called safely before it exists", () => {
    expect(readerCall("next()")).toBe(
      "window.__reader && window.__reader.next(); true;",
    );
  });
});

describe("messages from the page", () => {
  test("reads positions, edges and taps", () => {
    expect(parseReaderMessage('{"type":"page","page":2,"pages":9}')).toEqual({
      type: "page",
      page: 2,
      pages: 9,
    });
    expect(parseReaderMessage('{"type":"edge","dir":"prev"}')).toEqual({
      type: "edge",
      dir: "prev",
    });
    expect(parseReaderMessage('{"type":"tap"}')).toEqual({ type: "tap" });
  });

  test("ignores anything else the page posts", () => {
    expect(parseReaderMessage("not json")).toBeNull();
    expect(parseReaderMessage('{"type":"page","page":1,"pages":0}')).toBeNull();
    expect(parseReaderMessage('{"type":"edge","dir":"up"}')).toBeNull();
    expect(parseReaderMessage("null")).toBeNull();
  });
});

describe("links between chapters", () => {
  const book = {
    chapterUris: [
      "file:///cache/book/OEBPS/Text/cover.xhtml",
      "file:///cache/book/OEBPS/Text/Kapitel%201.xhtml",
    ],
  };

  test("find the chapter a link opens, with its fragment and escapes", () => {
    expect(
      chapterForUrl("file:///cache/book/OEBPS/Text/Kapitel 1.xhtml#s2", book),
    ).toBe(1);
    expect(
      chapterForUrl("file:///cache/book/OEBPS/Text/cover.xhtml", book),
    ).toBe(0);
  });

  test("find nothing for files and pages that are no chapter", () => {
    expect(chapterForUrl("file:///cache/book/OEBPS/Images/a.jpg", book)).toBe(
      null,
    );
    expect(chapterForUrl("https://example.com", book)).toBeNull();
  });
});
