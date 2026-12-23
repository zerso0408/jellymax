/**
 * The icon vocabulary for native headers.
 *
 * Headers used to mix Feather (thin, geometric, uniform stroke) with Ionicons
 * (rounded, heavier, optical-size tuned), sometimes in the same row — which is
 * why six icons side by side never looked like a set.
 *
 * `SymbolView` resolves one name per platform to that platform's own icon
 * system: SF Symbols on iOS, Material Symbols on Android and web (the same
 * font, so web takes the Android names). Each is internally
 * consistent by construction, and the iOS side matches the SF Symbols the tab
 * bar already uses. The Android font ships bundled with `expo-symbols`, so
 * nothing is fetched at runtime and offline mode is unaffected.
 *
 * Deployment target is iOS 16.4, so every SF Symbol here must exist in iOS 16
 * or earlier — a symbol added later renders as a blank box on older devices.
 */

import { Feather, MaterialIcons } from "@expo/vector-icons";
import { SymbolView } from "expo-symbols";
import { Platform } from "react-native";
import { HEADER_ICON_SIZE } from "./HeaderButton";

/**
 * Names are semantic rather than visual, so swapping a glyph is a one-line
 * change here instead of a hunt through call sites. Pairs ending in a past
 * tense (`favorited`, `watchlisted`, `played`) are the "on" state of a toggle.
 */
const HEADER_ICONS = {
  // No `ios` entry on purpose: Cast is a Google mark, so SF Symbols has no
  // equivalent, and every near-miss reads as something else — `airplayvideo` is
  // AirPlay, which the app offers separately in now-playing. iOS falls back to
  // the Feather glyph below; Android has the real mark in Material Symbols.
  cast: { android: "cast" },
  castConnected: { android: "cast_connected" },
  sessions: { ios: "play.circle", android: "play_circle" },
  settings: { ios: "gearshape", android: "settings" },
  // `downloaded` is the filled counterpart of `downloads`, not a checkmark —
  // the state being shown is "this is downloaded", and a tick reads as "done"
  // (a finished transfer) rather than as a property of the item.
  downloads: { ios: "arrow.down.circle", android: "download" },
  downloaded: {
    ios: "arrow.down.circle.fill",
    android: "download_for_offline",
  },
  queued: { ios: "hourglass", android: "hourglass" },
  remoteSession: { ios: "play.rectangle", android: "personal_video" },
  played: { ios: "checkmark.circle.fill", android: "check_circle" },
  unplayed: { ios: "checkmark.circle", android: "check_circle" },
  favorited: { ios: "heart.fill", android: "favorite" },
  favorite: { ios: "heart", android: "favorite_border" },
  watchlisted: { ios: "bookmark.fill", android: "bookmark" },
  watchlist: { ios: "bookmark", android: "bookmark_border" },
  // The notification center: `notificationsUnread` is the bell with its dot.
  notifications: { ios: "bell", android: "notifications" },
  notificationsUnread: { ios: "bell.badge", android: "notifications_unread" },
  // A title one waits for, on its Seerr page: the bell rung.
  notificationsOn: { ios: "bell.fill", android: "notifications_active" },
  // Seerr's request and its issue report, on a title's page.
  request: { ios: "tray.and.arrow.down", android: "move_to_inbox" },
  report: { ios: "exclamationmark.triangle", android: "warning" },
  more: { ios: "ellipsis", android: "more_horiz" },
  search: { ios: "magnifyingglass", android: "search" },
  add: { ios: "plus", android: "add" },
  edit: { ios: "pencil", android: "edit" },
  delete: { ios: "trash", android: "delete" },
  trailer: { ios: "film", android: "movie" },
  play: { ios: "play.fill", android: "play_arrow" },
  shuffle: { ios: "shuffle", android: "shuffle" },
  suggest: { ios: "die.face.5", android: "casino" },
  toTop: { ios: "arrow.up", android: "arrow_upward" },
  upcoming: { ios: "calendar", android: "calendar_month" },
  back: { ios: "chevron.backward", android: "chevron_backward" },
} as const;

export type HeaderIconName = keyof typeof HEADER_ICONS;

/**
 * Glyphs for entries above that omit a platform, drawn from Feather instead.
 *
 * `SymbolView` renders `fallback` whenever the current platform has no name, so
 * this covers the gaps rather than forcing a bad symbol match. Keep it as short
 * as possible — it is the one place a header steps outside the platform's own
 * icon system.
 */
const FALLBACK_GLYPHS: Partial<
  Record<HeaderIconName, keyof typeof Feather.glyphMap>
> = {
  cast: "cast",
  castConnected: "cast",
};

/**
 * The "on" states on web. The symbol font holds outlines only, so a toggle drew
 * the same glyph on and off; the older Material set has them filled.
 */
const WEB_FILLED_GLYPHS: Partial<
  Record<HeaderIconName, keyof typeof MaterialIcons.glyphMap>
> = {
  favorited: "favorite",
  watchlisted: "bookmark",
  played: "check-circle",
};

interface Props {
  name: HeaderIconName;
  /** Defaults to white; pass a colour to signal a toggle's "on" state. */
  tintColor?: string;
  /** Only override for icons rendered outside a header. */
  size?: number;
}

export const HeaderIcon: React.FC<Props> = ({
  name,
  tintColor = "white",
  size = HEADER_ICON_SIZE,
}) => {
  const fallbackGlyph = FALLBACK_GLYPHS[name];
  const symbol = HEADER_ICONS[name];
  const filledGlyph =
    Platform.OS === "web" ? WEB_FILLED_GLYPHS[name] : undefined;

  if (filledGlyph) {
    return <MaterialIcons name={filledGlyph} size={size} color={tintColor} />;
  }

  return (
    <SymbolView
      name={{ ...symbol, web: symbol.android }}
      size={size}
      tintColor={tintColor}
      resizeMode='scaleAspectFit'
      fallback={
        fallbackGlyph ? (
          <Feather name={fallbackGlyph} size={size} color={tintColor} />
        ) : undefined
      }
    />
  );
};
