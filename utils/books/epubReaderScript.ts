import type { ReaderTheme } from "@/utils/atoms/settings";

/**
 * The script the EPUB reader runs in each chapter's web view. It lays the
 * chapter out in screen-wide CSS columns, one column a page, turns pages by
 * scrolling sideways, and tells the app about taps, swipes and where it is:
 *
 * - `{type: "ready", page, pages}` once laid out at the start position
 * - `{type: "page", page, pages}` after every turn or relayout
 * - `{type: "edge", dir: "next" | "prev"}` on turning past either end, for
 *   the app to open the next or previous chapter
 * - `{type: "tap"}` on a tap in the middle, which shows or hides the bars
 *
 * The app calls `window.__reader.next()`, `prev()`, `goToShare(share)`,
 * `goToEnd()` and `setCss(css)` with a new `epubReaderCss`.
 */

export interface EpubReaderStyle {
  theme: ReaderTheme;
  /** Percent of the book's own text size. */
  fontScale: number;
  /** Margins around the text, in CSS pixels. */
  marginX: number;
  marginTop: number;
  marginBottom: number;
}

export const READER_THEME_COLORS: Record<
  ReaderTheme,
  { background: string; text: string; link: string }
> = {
  light: { background: "#ffffff", text: "#1a1a1a", link: "#7c3aed" },
  sepia: { background: "#f4ecd8", text: "#5b4636", link: "#8a5a2b" },
  dark: { background: "#121212", text: "#e4e4e4", link: "#c4b5fd" },
};

/** Pixels an image is kept below the column's height. */
const IMAGE_SLACK = 8;

/** Where a chapter opens: a share of the way in, or its last page. */
export type EpubStart = { share: number } | { atEnd: true };

/** The style sheet that lays a chapter out for a theme and size. */
export const epubReaderCss = (style: EpubReaderStyle): string => {
  const colors = READER_THEME_COLORS[style.theme];
  // A little short of the column: an image exactly as tall spills a few
  // pixels into a column of its own (an EPUB cover's 100% high SVG does).
  const textHeight = `calc(100vh - ${style.marginTop + style.marginBottom + IMAGE_SLACK}px)`;
  return [
    `html{margin:0!important;padding:0!important;height:100vh!important;width:100vw!important;overflow:hidden!important;font-size:${style.fontScale}%!important;background:${colors.background}!important;-webkit-text-size-adjust:100%!important;}`,
    `body{margin:0!important;padding:${style.marginTop}px ${style.marginX}px ${style.marginBottom}px!important;box-sizing:border-box!important;height:100vh!important;width:100vw!important;max-width:none!important;background:${colors.background}!important;color:${colors.text}!important;-webkit-column-width:calc(100vw - ${style.marginX * 2}px)!important;column-width:calc(100vw - ${style.marginX * 2}px)!important;-webkit-column-gap:${style.marginX * 2}px!important;column-gap:${style.marginX * 2}px!important;column-fill:auto!important;overflow:visible!important;}`,
    `body *{color:${colors.text}!important;background-color:transparent!important;}`,
    `a,a *{color:${colors.link}!important;}`,
    `img,svg,video{max-width:100%!important;max-height:${textHeight}!important;object-fit:contain;-webkit-column-break-inside:avoid;break-inside:avoid;}`,
    "svg{display:block;margin:0 auto;}",
    "p,li,blockquote{orphans:2;widows:2;}",
  ].join("");
};

const SCRIPT = `
(function () {
  if (window.__reader) return;
  var state = { page: 0, pages: 1, ready: false };
  var post = function (message) {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(message));
    }
  };
  var root = document.documentElement;
  var styleEl = document.createElementNS("http://www.w3.org/1999/xhtml", "style");
  (document.head || root).appendChild(styleEl);

  var width = function () { return window.innerWidth || root.clientWidth || 1; };
  // The document ends at the last column's right edge, short of a whole
  // page: stretched to whole pages, every page scrolls to the same place.
  var measure = function () {
    var w = width();
    root.style.removeProperty("width");
    state.pages = Math.max(1, Math.ceil((root.scrollWidth - 2) / w));
    root.style.setProperty("width", state.pages * w + "px", "important");
  };
  var show = function (page, silent) {
    var target = Math.max(0, Math.min(page, state.pages - 1));
    state.page = target;
    var x = target * width();
    root.scrollLeft = x;
    if (document.body) document.body.scrollLeft = x;
    window.scrollTo(x, 0);
    if (!silent) post({ type: "page", page: state.page, pages: state.pages });
  };
  var share = function () { return state.pages > 0 ? state.page / state.pages : 0; };
  var pageForShare = function (s) {
    return Math.floor(Math.max(0, Math.min(1, s)) * state.pages + 1e-6);
  };
  var relayout = function (keepShare) {
    measure();
    show(pageForShare(keepShare));
  };

  window.__reader = {
    next: function () {
      if (state.page < state.pages - 1) show(state.page + 1);
      else post({ type: "edge", dir: "next" });
    },
    prev: function () {
      if (state.page > 0) show(state.page - 1);
      else post({ type: "edge", dir: "prev" });
    },
    goToShare: function (s) { measure(); show(pageForShare(s)); },
    goToEnd: function () { measure(); show(state.pages - 1); },
    setCss: function (css) {
      var kept = share();
      styleEl.textContent = css;
      setTimeout(function () { relayout(kept); }, 60);
    }
  };

  // Taps and swipes. A tap on a link is left to the link.
  var start = null;
  document.addEventListener("touchstart", function (event) {
    var touch = event.touches[0];
    start = touch ? { x: touch.clientX, y: touch.clientY, at: Date.now() } : null;
  }, { passive: true });
  document.addEventListener("touchend", function (event) {
    if (!start) return;
    var touch = event.changedTouches[0];
    var from = start;
    start = null;
    if (!touch) return;
    var dx = touch.clientX - from.x;
    var dy = touch.clientY - from.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) window.__reader.next(); else window.__reader.prev();
      return;
    }
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) return;
    var target = event.target;
    if (target && target.closest && target.closest("a[href]")) return;
    var zone = touch.clientX / width();
    if (zone < 0.3) window.__reader.prev();
    else if (zone > 0.7) window.__reader.next();
    else post({ type: "tap" });
  }, { passive: true });
  // The scroll position is the page; nothing else may move it.
  window.addEventListener("scroll", function () {
    if (!state.ready) return;
    var x = state.page * width();
    if (Math.abs((root.scrollLeft || window.scrollX) - x) > 2) show(state.page, true);
  });
  window.addEventListener("resize", function () {
    var kept = share();
    setTimeout(function () { relayout(kept); }, 120);
  });

  var begin = function () {
    styleEl.textContent = __CSS__;
    setTimeout(function () {
      measure();
      var startAt = __START__;
      show(startAt.atEnd ? state.pages - 1 : pageForShare(startAt.share || 0), true);
      state.ready = true;
      post({ type: "ready", page: state.page, pages: state.pages });
    }, 80);
  };
  if (document.readyState === "complete") begin();
  else window.addEventListener("load", begin);
})();
true;
`;

/** The script for one chapter, opening at `start` in `style`. */
export const epubReaderScript = (
  style: EpubReaderStyle,
  start: EpubStart,
): string =>
  SCRIPT.replace("__CSS__", () => JSON.stringify(epubReaderCss(style))).replace(
    "__START__",
    () => JSON.stringify(start),
  );

/** A call into the page's reader, safe before the reader exists. */
export const readerCall = (call: string) =>
  `window.__reader && window.__reader.${call}; true;`;

export type EpubReaderMessage =
  | { type: "ready" | "page"; page: number; pages: number }
  | { type: "edge"; dir: "next" | "prev" }
  | { type: "tap" };

/** A message from the page, or null for anything else posted there. */
export const parseReaderMessage = (data: string): EpubReaderMessage | null => {
  try {
    const message: unknown = JSON.parse(data);
    if (!message || typeof message !== "object") return null;
    const { type } = message as { type?: unknown };
    if (type === "ready" || type === "page") {
      const { page, pages } = message as { page?: unknown; pages?: unknown };
      if (typeof page === "number" && typeof pages === "number" && pages > 0) {
        return { type, page, pages };
      }
      return null;
    }
    if (type === "edge") {
      const { dir } = message as { dir?: unknown };
      return dir === "next" || dir === "prev" ? { type, dir } : null;
    }
    return type === "tap" ? { type } : null;
  } catch {
    return null;
  }
};
