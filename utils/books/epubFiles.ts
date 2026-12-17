import { Directory, File } from "expo-file-system";
import { strFromU8, strToU8, unzipSync } from "fflate";
import { sniffArchive } from "@/utils/books/archive";
import {
  type EpubStructure,
  epubRootfilePath,
  parseEpub,
} from "@/utils/books/epub";
import { bookWorkDir } from "@/utils/books/files";

/**
 * An EPUB laid out as a folder the web view can open: the archive is
 * inflated once into the book's cache folder, and each chapter loads from
 * there with its own styles and images by their relative paths.
 */

export interface PreparedEpub {
  /** The folder the book is in, which the web view may read. */
  rootUri: string;
  structure: EpubStructure;
  /** Each chapter's file URL, in spine order. */
  chapterUris: string[];
}

const STRUCTURE_FILE = ".structure.json";
/** Bumped when the way a book is laid out changes, so old folders redo. */
const LAYOUT_VERSION = 1;

const VIEWPORT =
  '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"/>';

/**
 * A chapter with the viewport the reader needs: without one a mobile web
 * view lays the page out 980 pixels wide and shrinks it. Added on disk,
 * before the page loads, because a viewport added by script once it has is
 * not honored everywhere. A chapter that sets its own keeps it.
 */
export const withReaderViewport = (xhtml: string): string => {
  if (/<meta[^>]+name\s*=\s*["']viewport["']/i.test(xhtml)) return xhtml;
  const head = xhtml.match(/<head\b[^>]*>/i);
  if (head?.index !== undefined) {
    const at = head.index + head[0].length;
    return xhtml.slice(0, at) + VIEWPORT + xhtml.slice(at);
  }
  const html = xhtml.match(/<html\b[^>]*>/i);
  if (html?.index !== undefined) {
    const at = html.index + html[0].length;
    return `${xhtml.slice(0, at)}<head>${VIEWPORT}</head>${xhtml.slice(at)}`;
  }
  return xhtml;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const readPrepared = (dir: Directory): EpubStructure | null => {
  const file = new File(dir, STRUCTURE_FILE);
  if (!file.exists) return null;
  try {
    const parsed: unknown = JSON.parse(strFromU8(file.bytesSync()));
    if (
      isRecord(parsed) &&
      parsed.version === LAYOUT_VERSION &&
      isRecord(parsed.structure) &&
      Array.isArray(parsed.structure.chapters)
    ) {
      return parsed.structure as unknown as EpubStructure;
    }
  } catch {
    // Laid out again below.
  }
  return null;
};

const toResult = (dir: Directory, structure: EpubStructure): PreparedEpub => ({
  rootUri: dir.uri,
  structure,
  chapterUris: structure.chapters.map(
    (chapter) => new File(dir, ...chapter.path.split("/")).uri,
  ),
});

export class NotAnEpubError extends Error {
  constructor() {
    super("The file is not an EPUB");
    this.name = "NotAnEpubError";
  }
}

export const prepareEpub = async (
  itemId: string,
  file: File,
): Promise<PreparedEpub> => {
  const dir = new Directory(bookWorkDir(itemId), "epub");
  const ready = dir.exists ? readPrepared(dir) : null;
  if (ready) return toResult(dir, ready);

  if (dir.exists) dir.delete();
  dir.create({ intermediates: true, idempotent: true });

  const bytes = await file.bytes();
  if (sniffArchive(bytes) !== "zip") throw new NotAnEpubError();
  // Inflating blocks the JS thread; a tick first lets the loader draw.
  await new Promise((resolve) => setTimeout(resolve, 0));
  const entries = unzipSync(bytes);

  const container = entries["META-INF/container.xml"];
  const opfPath = container ? epubRootfilePath(strFromU8(container)) : null;
  if (!opfPath) throw new NotAnEpubError();
  const structure = parseEpub(
    opfPath,
    (path) => (entries[path] ? strFromU8(entries[path]) : null),
    (path) => entries[path]?.length ?? 0,
  );
  const chapterPaths = new Set(structure.chapters.map((c) => c.path));

  const madeDirs = new Set<string>();
  for (const [path, data] of Object.entries(entries)) {
    if (path.endsWith("/")) continue;
    const parts = path.split("/").filter((part) => part && part !== "..");
    if (parts.length === 0) continue;
    const folder = parts.slice(0, -1).join("/");
    if (folder && !madeDirs.has(folder)) {
      new Directory(dir, ...parts.slice(0, -1)).create({
        intermediates: true,
        idempotent: true,
      });
      madeDirs.add(folder);
    }
    const out = new File(dir, ...parts);
    const content = chapterPaths.has(path)
      ? strToU8(withReaderViewport(strFromU8(data)))
      : data;
    out.writeSync(content);
  }

  new File(dir, STRUCTURE_FILE).writeSync(
    JSON.stringify({ version: LAYOUT_VERSION, structure }),
  );
  return toResult(dir, structure);
};
