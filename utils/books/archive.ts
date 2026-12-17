import { strFromU8, unzipSync } from "fflate";
import { naturalCompare } from "@/utils/audiobooks/books";

/**
 * Reading ZIP archives in JS: comic archives (CBZ) and EPUB books are both
 * ZIP files. fflate's filter is told every entry before anything is
 * inflated, so listing an archive costs no decompression, and one entry can
 * be inflated alone.
 */

export type ArchiveFormat = "zip" | "rar" | "7z" | "unknown";

/** What the file is by its first bytes, whatever its name says. */
export const sniffArchive = (bytes: Uint8Array): ArchiveFormat => {
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
    return "zip";
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x61 &&
    bytes[2] === 0x72 &&
    bytes[3] === 0x21
  ) {
    return "rar";
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x37 &&
    bytes[1] === 0x7a &&
    bytes[2] === 0xbc &&
    bytes[3] === 0xaf
  ) {
    return "7z";
  }
  return "unknown";
};

export interface ArchiveEntry {
  name: string;
  /** Uncompressed size in bytes. */
  size: number;
}

/** Every file in the archive, folders left out. */
export const listArchive = (bytes: Uint8Array): ArchiveEntry[] => {
  const entries: ArchiveEntry[] = [];
  unzipSync(bytes, {
    filter: (file) => {
      if (!file.name.endsWith("/")) {
        entries.push({ name: file.name, size: file.originalSize });
      }
      return false;
    },
  });
  return entries;
};

/** One file of the archive, inflated, or null when it has none by that name. */
export const readArchiveEntry = (
  bytes: Uint8Array,
  name: string,
): Uint8Array | null => {
  const found = unzipSync(bytes, { filter: (file) => file.name === name });
  return found[name] ?? null;
};

export const readArchiveText = (
  bytes: Uint8Array,
  name: string,
): string | null => {
  const entry = readArchiveEntry(bytes, name);
  return entry ? strFromU8(entry) : null;
};

// ---------------------------------------------------------------- comics

const IMAGE_EXTENSIONS = /\.(jpe?g|png|gif|webp|bmp|avif|heic)$/i;

/** The extension a page is saved under, lower case. */
export const pageExtension = (name: string) =>
  name.match(IMAGE_EXTENSIONS)?.[1]?.toLowerCase().replace("jpeg", "jpg") ??
  "jpg";

/**
 * A comic's pages in reading order: every image, by natural name order
 * ("page 2" before "page 10"), as comic readers do. macOS metadata
 * (`__MACOSX/`, `._name`) and hidden files are no pages.
 */
export const comicPages = (entries: readonly ArchiveEntry[]): string[] =>
  entries
    .map((entry) => entry.name)
    .filter((name) => {
      if (!IMAGE_EXTENSIONS.test(name)) return false;
      if (name.startsWith("__MACOSX/")) return false;
      const base = name.split("/").pop() ?? name;
      return !base.startsWith(".");
    })
    .sort(naturalCompare);
