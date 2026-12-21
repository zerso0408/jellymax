import { Directory, File } from "expo-file-system";
import {
  closePdf,
  extractComicArchive,
  getPdfPageCount,
  isArchiveExtractionAvailable,
  renderPdfPage,
} from "@/modules/book-pages";
import {
  comicPages,
  listArchive,
  pageExtension,
  readArchiveEntry,
  sniffArchive,
} from "@/utils/books/archive";
import { bookWorkDir } from "@/utils/books/files";

/**
 * Where the page viewer gets its pages. A comic's pages are images in its
 * archive, inflated one by one as they are reached; a PDF's are rendered by
 * the native module. Both land in the book's cache folder, so a page seen
 * once opens at once the next time.
 */

export interface PageImage {
  uri: string;
}

export interface PageSource {
  pageCount: number;
  /** The page, 0-based, at least `width` pixels wide where that matters. */
  getPage(index: number, width: number): Promise<PageImage>;
  close(): void;
}

export class UnsupportedArchiveError extends Error {
  constructor(readonly format: "rar" | "7z" | "unknown") {
    super(`Unsupported comic archive: ${format}`);
    this.name = "UnsupportedArchiveError";
  }
}

export class EmptyBookError extends Error {
  constructor() {
    super("The book has no pages");
    this.name = "EmptyBookError";
  }
}

const ensureDir = (dir: Directory) => {
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
};

/** Pages of a comic archive, from the archive's bytes. */
export const createComicSource = (
  itemId: string,
  bytes: Uint8Array,
): PageSource => {
  const format = sniffArchive(bytes);
  if (format !== "zip") throw new UnsupportedArchiveError(format);
  const pages = comicPages(listArchive(bytes));
  if (pages.length === 0) throw new EmptyBookError();

  const dir = ensureDir(new Directory(bookWorkDir(itemId), "pages"));
  const pending = new Map<number, Promise<PageImage>>();

  return {
    pageCount: pages.length,
    getPage(index) {
      const name = pages[index];
      if (name === undefined) {
        return Promise.reject(new Error(`No page ${index}`));
      }
      const file = new File(dir, `${index}.${pageExtension(name)}`);
      if (file.exists && file.size > 0)
        return Promise.resolve({ uri: file.uri });
      const running = pending.get(index);
      if (running) return running;
      const task = (async () => {
        // Inflating is synchronous: a tick first lets the page turn draw.
        await new Promise((resolve) => setTimeout(resolve, 0));
        const data = readArchiveEntry(bytes, name);
        if (!data) throw new Error(`Page ${index} is missing from the archive`);
        await file.write(data);
        return { uri: file.uri };
      })().finally(() => pending.delete(index));
      pending.set(index, task);
      return task;
    },
    close() {
      pending.clear();
    },
  };
};

/**
 * Pages of a RAR or 7z comic, which fflate cannot read: the native module
 * unpacks every image at once (solid archives decode front to back), and a
 * comic unpacked before opens from its folder.
 */
export const createExtractedComicSource = async (
  itemId: string,
  file: File,
  format: "rar" | "7z" | "unknown",
): Promise<PageSource> => {
  if (!isArchiveExtractionAvailable()) {
    throw new UnsupportedArchiveError(format);
  }
  const dir = ensureDir(new Directory(bookWorkDir(itemId), "unpacked"));
  const manifest = new File(dir, "pages.json");
  let uris: string[] | null = null;
  if (manifest.exists) {
    try {
      uris = JSON.parse(await manifest.text()) as string[];
    } catch {
      uris = null;
    }
  }
  if (!uris) {
    let unpacked: Awaited<ReturnType<typeof extractComicArchive>>;
    try {
      unpacked = await extractComicArchive(file.uri, dir.uri);
    } catch {
      // RAR 5 on Android, a damaged file: the reader offers another app.
      throw new UnsupportedArchiveError(format);
    }
    const byName = new Map(unpacked.map((page) => [page.name, page.uri]));
    uris = comicPages(unpacked.map((page) => ({ name: page.name, size: 0 })))
      .map((name) => byName.get(name))
      .filter((uri): uri is string => !!uri);
    if (uris.length > 0) await manifest.write(JSON.stringify(uris));
  }
  if (uris.length === 0) throw new EmptyBookError();
  const pages = uris;
  return {
    pageCount: pages.length,
    getPage(index) {
      const uri = pages[index];
      return uri
        ? Promise.resolve({ uri })
        : Promise.reject(new Error(`No page ${index}`));
    },
    close() {},
  };
};

/** Pages of a PDF file, rendered natively. */
export const createPdfSource = async (
  itemId: string,
  file: File,
): Promise<PageSource> => {
  const pageCount = await getPdfPageCount(file.uri);
  if (pageCount <= 0) throw new EmptyBookError();
  const dir = ensureDir(new Directory(bookWorkDir(itemId), "pdf"));
  const pending = new Map<string, Promise<PageImage>>();
  // PdfRenderer and PDFKit render one page at a time: queue the requests,
  // so a burst of page turns renders in order instead of racing.
  let queue: Promise<unknown> = Promise.resolve();

  return {
    pageCount,
    getPage(index, width) {
      // Rendered sizes come in steps, so a slightly different width reuses
      // the image instead of rendering the page again.
      const step = Math.max(400, Math.ceil(width / 400) * 400);
      const key = `${index}-${step}`;
      const out = new File(dir, `${key}.jpg`);
      if (out.exists && out.size > 0) return Promise.resolve({ uri: out.uri });
      const running = pending.get(key);
      if (running) return running;
      const task = queue
        .catch(() => undefined)
        .then(() => renderPdfPage(file.uri, index, step, out.uri))
        .then((page) => ({ uri: page.uri }))
        .finally(() => pending.delete(key));
      queue = task;
      pending.set(key, task);
      return task;
    },
    close() {
      pending.clear();
      closePdf();
    },
  };
};
