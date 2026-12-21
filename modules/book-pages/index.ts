import { Platform, requireNativeModule } from "expo-modules-core";

export interface RenderedPdfPage {
  uri: string;
  width: number;
  height: number;
}

/** An image of a comic archive, as unpacked: its name in the archive, and
 * the file it went to. */
export interface ExtractedComicPage {
  name: string;
  uri: string;
}

type BookPagesNativeModule = {
  getPdfPageCount(path: string): Promise<number>;
  renderPdfPage(
    path: string,
    index: number,
    width: number,
    outPath: string,
  ): Promise<RenderedPdfPage>;
  closePdf(): void;
  /** Absent from builds that predate it. */
  isArchiveExtractionAvailable?(): boolean;
  extractComicArchive?(
    path: string,
    outDir: string,
  ): Promise<ExtractedComicPage[]>;
};

// Phones and tablets only; wrapped so a build without the module says it
// cannot render PDFs instead of taking the bundle down.
const BookPagesModule: BookPagesNativeModule | null = (() => {
  if (Platform.OS !== "ios" && Platform.OS !== "android") return null;
  try {
    return requireNativeModule<BookPagesNativeModule>("BookPages");
  } catch {
    return null;
  }
})();

/** False on a build that predates the module, and on web. */
export const isPdfRenderingAvailable = () => BookPagesModule !== null;

export const getPdfPageCount = (path: string): Promise<number> => {
  if (!BookPagesModule) {
    return Promise.reject(new Error("PDF rendering is not available"));
  }
  return BookPagesModule.getPdfPageCount(path);
};

/** Renders a 0-based page `width` pixels wide into a JPEG at `outPath`. */
export const renderPdfPage = (
  path: string,
  index: number,
  width: number,
  outPath: string,
): Promise<RenderedPdfPage> => {
  if (!BookPagesModule) {
    return Promise.reject(new Error("PDF rendering is not available"));
  }
  return BookPagesModule.renderPdfPage(path, index, width, outPath);
};

export const closePdf = () => {
  BookPagesModule?.closePdf();
};

/** False on a build that cannot unpack RAR or 7z comics. */
export const isArchiveExtractionAvailable = () =>
  BookPagesModule?.isArchiveExtractionAvailable?.() ?? false;

/** Unpacks every image of a RAR or 7z comic into `outDir`. */
export const extractComicArchive = (
  path: string,
  outDir: string,
): Promise<ExtractedComicPage[]> => {
  if (!BookPagesModule?.extractComicArchive) {
    return Promise.reject(new Error("Archive extraction is not available"));
  }
  return BookPagesModule.extractComicArchive(path, outDir);
};
