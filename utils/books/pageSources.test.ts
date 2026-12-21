import { fakeFiles } from "@/test-utils/fileSystem";

const mockExtract = jest.fn();
let mockExtractionAvailable = true;
jest.mock("@/modules/book-pages", () => ({
  closePdf: jest.fn(),
  getPdfPageCount: jest.fn(),
  renderPdfPage: jest.fn(),
  isArchiveExtractionAvailable: () => mockExtractionAvailable,
  extractComicArchive: (...args: unknown[]) => mockExtract(...args),
}));

import { File } from "expo-file-system";
import {
  createExtractedComicSource,
  EmptyBookError,
  UnsupportedArchiveError,
} from "@/utils/books/pageSources";

const book = new File("file:///documents/books/comic.cbr");

beforeEach(() => {
  fakeFiles.clear();
  mockExtract.mockReset();
  mockExtractionAvailable = true;
});

describe("createExtractedComicSource", () => {
  it("reads the unpacked pages in natural name order, metadata left out", async () => {
    mockExtract.mockResolvedValue([
      { name: "issue/page 10.jpg", uri: "file:///u/0.jpg" },
      { name: "issue/page 2.jpg", uri: "file:///u/1.jpg" },
      { name: "__MACOSX/issue/._page 1.jpg", uri: "file:///u/2.jpg" },
      { name: "issue/page 1.png", uri: "file:///u/3.png" },
    ]);

    const source = await createExtractedComicSource("item", book, "rar");

    expect(source.pageCount).toBe(3);
    expect(await source.getPage(0, 400)).toEqual({ uri: "file:///u/3.png" });
    expect(await source.getPage(1, 400)).toEqual({ uri: "file:///u/1.jpg" });
    expect(await source.getPage(2, 400)).toEqual({ uri: "file:///u/0.jpg" });
  });

  it("opens a comic unpacked before without unpacking it again", async () => {
    mockExtract.mockResolvedValue([{ name: "1.jpg", uri: "file:///u/0.jpg" }]);
    await createExtractedComicSource("item", book, "rar");
    const again = await createExtractedComicSource("item", book, "rar");

    expect(mockExtract).toHaveBeenCalledTimes(1);
    expect(again.pageCount).toBe(1);
  });

  it("says the archive is unsupported when unpacking fails", async () => {
    mockExtract.mockRejectedValue(new Error("RAR 5"));
    await expect(
      createExtractedComicSource("item", book, "rar"),
    ).rejects.toBeInstanceOf(UnsupportedArchiveError);
  });

  it("says so on a build that cannot unpack archives", async () => {
    mockExtractionAvailable = false;
    await expect(
      createExtractedComicSource("item", book, "7z"),
    ).rejects.toBeInstanceOf(UnsupportedArchiveError);
    expect(mockExtract).not.toHaveBeenCalled();
  });

  it("calls an archive without images empty", async () => {
    mockExtract.mockResolvedValue([]);
    await expect(
      createExtractedComicSource("item", book, "rar"),
    ).rejects.toBeInstanceOf(EmptyBookError);
  });
});
