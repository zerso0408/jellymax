import { strToU8, zipSync } from "fflate";
import {
  comicPages,
  listArchive,
  pageExtension,
  readArchiveEntry,
  readArchiveText,
  sniffArchive,
} from "./archive";

const zip = (files: Record<string, string>) =>
  zipSync(
    Object.fromEntries(
      Object.entries(files).map(([name, text]) => [name, strToU8(text)]),
    ),
  );

describe("telling archives apart", () => {
  test("knows a ZIP by its first bytes, whatever its name", () => {
    expect(sniffArchive(zip({ "a.txt": "a" }))).toBe("zip");
  });

  // A CBR is RAR by name, but many are renamed ZIP files: only a real RAR
  // is refused.
  test("knows RAR and 7z", () => {
    expect(sniffArchive(new Uint8Array([0x52, 0x61, 0x72, 0x21, 0x1a]))).toBe(
      "rar",
    );
    expect(
      sniffArchive(new Uint8Array([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])),
    ).toBe("7z");
    expect(sniffArchive(new Uint8Array([1, 2, 3, 4]))).toBe("unknown");
  });
});

describe("reading a ZIP", () => {
  const archive = zip({
    "chapter/one.xhtml": "<p>one</p>",
    "image.jpg": "jpeg",
  });

  test("lists its files with their sizes", () => {
    expect(listArchive(archive)).toEqual(
      expect.arrayContaining([
        { name: "chapter/one.xhtml", size: 10 },
        { name: "image.jpg", size: 4 },
      ]),
    );
  });

  test("reads one file by name", () => {
    expect(readArchiveText(archive, "chapter/one.xhtml")).toBe("<p>one</p>");
    expect(readArchiveEntry(archive, "missing")).toBeNull();
  });
});

describe("a comic's pages", () => {
  test("are its images in the order people number them", () => {
    expect(
      comicPages([
        { name: "Issue/page10.jpg", size: 1 },
        { name: "Issue/page2.jpg", size: 1 },
        { name: "Issue/page1.png", size: 1 },
        { name: "ComicInfo.xml", size: 1 },
      ]),
    ).toEqual(["Issue/page1.png", "Issue/page2.jpg", "Issue/page10.jpg"]);
  });

  // macOS zips carry a resource fork copy of every image, which is no page.
  test("leave out macOS metadata and hidden files", () => {
    expect(
      comicPages([
        { name: "__MACOSX/Issue/._page1.jpg", size: 1 },
        { name: "Issue/._page1.jpg", size: 1 },
        { name: "Issue/page1.jpg", size: 1 },
      ]),
    ).toEqual(["Issue/page1.jpg"]);
  });

  test("keep the image's own extension", () => {
    expect(pageExtension("a/B.JPEG")).toBe("jpg");
    expect(pageExtension("a/b.webp")).toBe("webp");
  });
});
