import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { KINDLE_EMAIL_EXTENSIONS } from "@/constants/Books";

/**
 * What a Jellyfin `Book` item is, read from its file name. Jellyfin puts
 * e-books and comics in one item type; only the extension tells them apart.
 */

/** How the reader opens a file, or that it cannot. */
export type BookReaderKind = "epub" | "pdf" | "comic" | "unsupported";

/** What the library shows a title as. */
export type BookCategory = "book" | "comic";

const COMIC_EXTENSIONS = new Set(["cbz", "cbr", "cb7", "cbt"]);

/**
 * The file's extension, lower case without the dot, or null. Reads the path
 * first and falls back on the media source's container, which is all a list
 * that did not ask for `Path` has.
 */
export const bookExtension = (
  item: Pick<BaseItemDto, "Path" | "Container" | "MediaSources">,
): string | null => {
  const path = item.Path ?? item.MediaSources?.[0]?.Path ?? null;
  const fromPath = path?.match(/\.([a-z0-9]+)$/i)?.[1];
  if (fromPath) return fromPath.toLowerCase();
  const container = item.Container ?? item.MediaSources?.[0]?.Container;
  // A container can list several names ("cbz,zip"): the first is the file's.
  const first = container?.split(",")[0]?.trim().toLowerCase();
  return first || null;
};

export const bookReaderKind = (ext: string | null): BookReaderKind => {
  if (ext === "epub") return "epub";
  if (ext === "pdf") return "pdf";
  // CBR and CB7 are RAR and 7z by name, but many are ZIP files renamed. The
  // reader tries them as ZIP and says so when they are not.
  if (ext && COMIC_EXTENSIONS.has(ext)) return "comic";
  return "unsupported";
};

export const bookCategory = (ext: string | null): BookCategory =>
  ext && COMIC_EXTENSIONS.has(ext) ? "comic" : "book";

export const isComicExtension = (ext: string | null) =>
  !!ext && COMIC_EXTENSIONS.has(ext);

/** Whether Amazon takes the file by e-mail. */
export const kindleAcceptsExtension = (ext: string | null) =>
  !!ext && (KINDLE_EMAIL_EXTENSIONS as readonly string[]).includes(ext);

/** The upper-case label shown on a book ("EPUB", "CBZ"), or null. */
export const bookFormatLabel = (ext: string | null) =>
  ext ? ext.toUpperCase() : null;

/** The MIME type the share sheet and mail composer are told. */
export const bookMimeType = (ext: string | null): string => {
  switch (ext) {
    case "epub":
      return "application/epub+zip";
    case "pdf":
      return "application/pdf";
    case "cbz":
      return "application/vnd.comicbook+zip";
    case "cbr":
      return "application/vnd.comicbook-rar";
    case "mobi":
      return "application/x-mobipocket-ebook";
    case "txt":
      return "text/plain";
    case "rtf":
      return "application/rtf";
    case "doc":
      return "application/msword";
    case "docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case "htm":
    case "html":
      return "text/html";
    default:
      return "application/octet-stream";
  }
};

/** Whether an item is a readable title, not an audiobook or a folder. */
export const isBookItem = (item: Pick<BaseItemDto, "Type">) =>
  item.Type === "Book";
