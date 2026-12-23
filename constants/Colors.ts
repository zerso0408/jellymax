import type { SeerrStatusTone } from "@/utils/seerr/statusBadge";
import accentPalette from "./accentPalette.json";

/**
 * The app's accent, one scale from 50 to 950. Tailwind reads the same file
 * as the `accent-*` classes (tailwind.config.js), so a class and a color set
 * in a style always agree. Change the accent there, and in the native copies
 * that constants/accentPalette.test.ts lists.
 */
export const Accent = accentPalette;

/** Hex to the space-separated `rgb()` form some styles take. */
const rgb = (hex: string) =>
  `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(" ")})`;

export const Colors = {
  primary: Accent[600],
  /** The accent on dark surfaces where the full one is too heavy: icons, spinners, active text. */
  primaryLight: Accent[400],
  primaryRGB: rgb(Accent[600]),
  primaryLightRGB: rgb(Accent[400]),
  /**
   * Text and icons on a surface filled with the accent. The accent is white,
   * as in Apple's own apps on a dark screen: a filled button is a white pill
   * with black on it.
   */
  onPrimary: "#000000",
  text: "#ECEDEE",
  background: "#151718",
  tint: "#fff",
  icon: "#9BA1A6",
  tabIconDefault: "#9BA1A6",
  tabIconSelected: Accent[600],
  // The LIVE badge of a Live TV program, on the cards and in the TV guide.
  live: "#EF4444",
  // Watched: the check on a watched episode and the lit "Watched" toggle,
  // iOS's own green, as the switches have it.
  watched: "#30D158",
  // The same check on TV, softer: a full iOS green shouts across a room.
  watchedSoft: "#7CCB93",
};

/**
 * Behind the content of a TV sheet or panel drawn over a page. Android TV does
 * not blur what is behind a BlurView, it only tints it: without a backing of
 * its own, the page shows through the sheet.
 */
export const TV_PANEL_BACKING = "rgba(18, 18, 20, 0.96)";

/** The placeholders a TV row or page draws in the shape of its content while it loads. */
export const TV_SKELETON = "#262626";

/**
 * What a Seerr status reads as wherever it is spelled out: available in
 * green, pending in amber, requested (approved and on its way) in indigo.
 */
export const SeerrStatusColors = {
  available: "#22c55e",
  pending: "#f59e0b",
  requested: "#818cf8",
} as const;

/** Seerr's badges (its Badge): each tone's fill, edge and text. */
export const SeerrBadgeColors = {
  primary: {
    background: "rgba(99, 102, 241, 0.8)",
    border: "#6366f1",
    text: "#e0e7ff",
  },
  success: {
    background: "rgba(34, 197, 94, 0.8)",
    border: "#22c55e",
    text: "#dcfce7",
  },
  warning: {
    background: "rgba(234, 179, 8, 0.8)",
    border: "#eab308",
    text: "#fef9c3",
  },
  danger: {
    background: "rgba(220, 38, 38, 0.8)",
    border: "#ef4444",
    text: "#fee2e2",
  },
} as const;

/** Seerr's request card: its surface, the fade over its backdrop, its text. */
export const SeerrCardColors = {
  surface: "#374151",
  fadeFrom: "rgba(31, 41, 55, 0.47)",
  fadeTo: "rgba(31, 41, 55, 1)",
  clear: "rgba(31, 41, 55, 0)",
  requester: "#d1d5db",
  label: "#9ca3af",
} as const;

/**
 * The notice an item page shows in place of Play when the item cannot be
 * played: Seerr's warning yellow, its fill lighter than the report issue
 * button's so the sentence on it stays readable.
 */
export const UnplayableNoticeColors = {
  background: "rgba(234, 179, 8, 0.15)",
  border: "rgba(250, 204, 21, 0.5)",
  icon: "#facc15",
} as const;

/** The report issue button of a Seerr page, Seerr's warning yellow. */
export const SeerrIssueColors = {
  background: "rgba(234, 179, 8, 0.5)",
  border: "#facc15",
  /** The TV button with the focus on it. */
  focused: "rgba(234, 179, 8, 0.8)",
} as const;

/** The surfaces of a sheet: its background, a group of rows, their lines. */
export const SheetColors = {
  background: "#171717",
  group: "#212121",
  separator: "#303030",
  secondaryText: "#9ba1a6",
  idle: "#5a5a5a",
} as const;

/** The background of a page drawn under a parallax header (ParallaxPage). */
export const ParallaxPageColors = {
  background: "black",
  /** The background, see-through, for a fade into it. */
  clear: "rgba(0, 0, 0, 0)",
} as const;

/**
 * Seerr's status badge colours per tone (StatusBadgeMini), for the TV, which
 * draws with styles: the phone's badge (SeerrStatusIcon) has the same ones as
 * classes.
 */
export const SeerrStatusBadgeColors: Record<SeerrStatusTone, string> = {
  pending: "#eab308",
  processing: "#6366f1",
  partial: "#22c55e",
  available: "#a855f7",
  blocklisted: "#ef4444",
  request: "#16a34a",
};

/** Seerr's type badge over a poster: a film in blue, a series in purple. */
export const SeerrMediaBadgeColors = {
  movie: {
    background: "rgba(37, 99, 235, 0.9)",
    border: "rgba(96, 165, 250, 0.4)",
  },
  tv: {
    background: "rgba(147, 51, 234, 0.9)",
    border: "rgba(192, 132, 252, 0.4)",
  },
} as const;

/**
 * The ring around the focused card on TV (posters, the hero, seasons, people, libraries,
 * profiles): the accent, one step brighter than on the phone so it carries across a room.
 * Buttons keep the system's white focused fill.
 */
export const TV_FOCUS_RING = Accent[500];

/**
 * The German age ratings in the colours of their FSK labels, the fill and
 * the text on it: 0 white, 6 yellow, 12 green, 16 blue, 18 red.
 */
export const FSKColors: Record<
  "0" | "6" | "12" | "16" | "18",
  { background: string; text: string }
> = {
  "0": { background: "#FFFFFF", text: "#000000" },
  "6": { background: "#FFED00", text: "#000000" },
  "12": { background: "#00A651", text: "#FFFFFF" },
  "16": { background: "#009FE3", text: "#FFFFFF" },
  "18": { background: "#E30613", text: "#FFFFFF" },
};
