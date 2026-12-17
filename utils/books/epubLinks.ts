import type { PreparedEpub } from "@/utils/books/epubFiles";

/** A file URL without its fragment and query, its escapes decoded. */
const normalizeFileUrl = (url: string) => {
  const bare = url
    .split("#")[0]
    .split("?")[0]
    .replace(/^file:\/\/+/i, "/");
  try {
    return decodeURI(bare);
  } catch {
    return bare;
  }
};

/**
 * The chapter a URL the web view is about to load belongs to, or null when
 * it is none of the book's chapters.
 */
export const chapterForUrl = (
  url: string,
  book: Pick<PreparedEpub, "chapterUris">,
): number | null => {
  if (!/^file:/i.test(url)) return null;
  const target = normalizeFileUrl(url);
  const index = book.chapterUris.findIndex(
    (uri) => normalizeFileUrl(uri) === target,
  );
  return index >= 0 ? index : null;
};
