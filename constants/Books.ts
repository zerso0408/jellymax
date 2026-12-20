/**
 * Reading policy for e-books and comics (Jellyfin `Book` items), shared by
 * the library, the detail page, the reader and "Send to Kindle".
 */

/**
 * How jellyfin-web stores a reader's place in `PlaybackPositionTicks`, so the
 * browser and the app resume each other. Its EPUB reader reports the share
 * read (0..1) × 1000 as milliseconds, its PDF and comics readers the 0-based
 * page as milliseconds; the playback manager turns milliseconds into ticks.
 */
export const BOOK_TICKS_PER_SHARE = 10_000_000;
export const BOOK_TICKS_PER_PAGE = 10_000;

/**
 * How long what a books library holds (e-books, audiobooks) is trusted. The
 * tab asks ahead for every books library, so a tap opens the right screens
 * at once instead of the e-books turning into the audiobooks.
 */
export const BOOK_LIBRARY_KINDS_STALE_TIME_MS = 5 * 60_000;

/** Items per request of a book library's grid. */
export const BOOK_LIBRARY_PAGE_SIZE = 40;
/** Books in a library's "Continue reading" row. */
export const BOOK_CONTINUE_ROW_LIMIT = 16;

/** How long the reader waits after the last page turn before saving. */
export const BOOK_PROGRESS_SAVE_DEBOUNCE_MS = 1500;
/**
 * The share read from which a book counts as finished and is marked played:
 * the last page of a comic, the last screen of an EPUB.
 */
export const BOOK_FINISHED_SHARE = 0.995;

/**
 * How long the reader's bars stay after the book opens or they are called
 * up, before the page has the whole screen: the reading mode.
 */
export const READER_CHROME_AUTO_HIDE_MS = 3000;

/** Comic pages extracted ahead of and behind the one shown. */
export const COMIC_PAGES_PRELOAD_AHEAD = 3;
export const COMIC_PAGES_PRELOAD_BEHIND = 1;
/** The widest a PDF page is rendered, in pixels, whatever the screen. */
export const PDF_PAGE_MAX_RENDER_WIDTH = 2400;
/** The deepest zoom of a page, as a multiple of its fitted size. */
export const BOOK_PAGE_MAX_ZOOM = 4;
/** The zoom a double tap on a fitted page goes to. */
export const BOOK_PAGE_DOUBLE_TAP_ZOOM = 2.5;

/** EPUB reader text sizes, percent of the book's own. */
export const EPUB_FONT_SCALES = [80, 90, 100, 115, 130, 150, 175] as const;
export const EPUB_DEFAULT_FONT_SCALE = 100;

/**
 * What Amazon's Send to Kindle accepts by e-mail (amazon.com/sendtokindle).
 * MOBI and AZW were dropped in 2022, comic archives were never taken.
 */
export const KINDLE_EMAIL_EXTENSIONS = [
  "epub",
  "pdf",
  "doc",
  "docx",
  "txt",
  "rtf",
  "htm",
  "html",
] as const;

/** Folders under the app's storage: kept downloads, and reading caches. */
export const BOOK_DOWNLOADS_DIR = "books";
export const BOOK_CACHE_DIR = "book-reader";

/** Storage keys. */
export const BOOK_PROGRESS_KEY = "books.progress.v1";
export const BOOK_DOWNLOADS_KEY = "books.downloads.v1";
export const BOOK_READER_PREFERENCES_KEY = "books.reader-preferences.v1";

/**
 * The fields a book list asks for: the path tells a comic from a book, the
 * people name the authors. A whole library is read at once, so no more.
 */
export const BOOK_LIST_FIELDS = [
  "PrimaryImageAspectRatio",
  "Path",
  "DateCreated",
  "People",
] as const;
