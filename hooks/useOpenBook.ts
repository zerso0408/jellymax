import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { isPdfRenderingAvailable } from "@/modules/book-pages";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { sniffArchive } from "@/utils/books/archive";
import {
  NotAnEpubError,
  type PreparedEpub,
  prepareEpub,
} from "@/utils/books/epubFiles";
import { ensureBookFile } from "@/utils/books/files";
import { bookExtension, bookReaderKind } from "@/utils/books/format";
import {
  createComicSource,
  createExtractedComicSource,
  createPdfSource,
  EmptyBookError,
  type PageSource,
  UnsupportedArchiveError,
} from "@/utils/books/pageSources";
import {
  bookAccountKey,
  epubPositionFromShare,
  getBookProgress,
  resumePoint,
} from "@/utils/books/progress";
import { logAndCaptureError } from "@/utils/log";

/** Why a book did not open, as a translation key. */
export type OpenBookError =
  | "books.reader.failed"
  | "books.reader.unsupported_archive"
  | "books.reader.pdf_unavailable"
  | "books.reader.unsupported_format"
  | "books.reader.empty"
  | "books.not_downloaded";

export type OpenedBook =
  | { status: "loading" }
  | { status: "error"; error: OpenBookError }
  | { status: "pages"; source: PageSource; initialPage: number }
  | {
      status: "epub";
      book: PreparedEpub;
      weights: number[];
      initialChapter: number;
      initialShare: number;
    };

/**
 * Opens a book for the reader: its file on the device (fetched first when
 * it is not), read as pages or as an EPUB, at the place to resume from.
 */
export const useOpenBook = (
  item: BaseItemDto | null | undefined,
  attempt: number,
): OpenedBook => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const [opened, setOpened] = useState<OpenedBook>({ status: "loading" });
  const itemId = item?.Id;

  useEffect(() => {
    if (!item || !itemId) return;
    let cancelled = false;
    let source: PageSource | null = null;
    setOpened({ status: "loading" });

    const kind = bookReaderKind(bookExtension(item));
    const local = getBookProgress(bookAccountKey(user), itemId);
    // A book marked read opens at its start, whatever was saved.
    const finished = !!item.UserData?.Played;

    (async () => {
      if (kind === "unsupported") {
        setOpened({
          status: "error",
          error: "books.reader.unsupported_format",
        });
        return;
      }
      if (kind === "pdf" && !isPdfRenderingAvailable()) {
        setOpened({ status: "error", error: "books.reader.pdf_unavailable" });
        return;
      }
      const file = await ensureBookFile(api, item);
      if (cancelled) return;

      if (kind === "epub") {
        const book = await prepareEpub(itemId, file);
        if (cancelled) return;
        const weights = book.structure.chapters.map((chapter) => chapter.size);
        const resume = finished
          ? ({ from: "start" } as const)
          : resumePoint({ kind: "epub", local, userData: item.UserData });
        let initialChapter = 0;
        let initialShare = 0;
        if (resume.from === "local" && resume.position.kind === "epub") {
          initialChapter = resume.position.chapter;
          initialShare = resume.position.chapterShare;
        } else if (resume.from === "server" && "share" in resume) {
          const position = epubPositionFromShare(resume.share, weights);
          initialChapter = position.chapter;
          initialShare = position.chapterShare;
        }
        setOpened({
          status: "epub",
          book,
          weights,
          initialChapter: Math.min(initialChapter, weights.length - 1),
          initialShare,
        });
        return;
      }

      if (kind === "pdf") {
        source = await createPdfSource(itemId, file);
      } else {
        const bytes = await file.bytes();
        // CBR and CB7 are often ZIPs renamed; a real RAR or 7z is unpacked
        // natively.
        const format = sniffArchive(bytes);
        source =
          format === "zip"
            ? createComicSource(itemId, bytes)
            : await createExtractedComicSource(itemId, file, format);
      }
      if (cancelled) {
        source.close();
        return;
      }
      const resume = finished
        ? ({ from: "start" } as const)
        : resumePoint({ kind: "pages", local, userData: item.UserData });
      const page =
        resume.from === "local" && resume.position.kind === "pages"
          ? resume.position.page
          : resume.from === "server" && "page" in resume
            ? resume.page
            : 0;
      setOpened({
        status: "pages",
        source,
        initialPage: Math.min(Math.max(page, 0), source.pageCount - 1),
      });
    })().catch((error: unknown) => {
      if (cancelled) return;
      if (error instanceof UnsupportedArchiveError) {
        setOpened({
          status: "error",
          error: "books.reader.unsupported_archive",
        });
      } else if (error instanceof EmptyBookError) {
        setOpened({ status: "error", error: "books.reader.empty" });
      } else if (!api) {
        setOpened({ status: "error", error: "books.not_downloaded" });
      } else {
        if (!(error instanceof NotAnEpubError)) {
          logAndCaptureError("Opening a book failed", error, {
            extension: bookExtension(item),
          });
        }
        setOpened({ status: "error", error: "books.reader.failed" });
      }
    });

    return () => {
      cancelled = true;
      source?.close();
    };
    // Opened once per book and attempt; a refetched item is the same book.
  }, [itemId, attempt]);

  return opened;
};
