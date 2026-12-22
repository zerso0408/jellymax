import { SETTINGS_CATEGORIES } from "@/constants/SettingsSearch";

/** The entries of the More tab's sidebar that open a page of their own. */
export type MoreSection =
  | "profile"
  | "favorites"
  | "watchlist"
  | "pairing"
  | "remote"
  | "sessions"
  | "server";

export type MoreSidebarPlace =
  | { sidebar: "more"; selected: MoreSection; wide: boolean }
  | { sidebar: "settings"; selected: string };

/** The settings' own first page, before any category. */
export const SETTINGS_OVERVIEW = "overview";

// By the first part of the route. The index shows the favorites, as the
// Libraries tab opens on a library.
const SECTIONS: Record<string, MoreSection> = {
  index: "favorites",
  favorites: "favorites",
  profiles: "profile",
  "add-profile": "profile",
  "companion-login": "pairing",
  remote: "remote",
  sessions: "sessions",
  server: "server",
};

// Lists of posters, sessions and log lines use the whole width; the others are
// rows of settings.
const WIDE = [
  /^index$/,
  /^favorites\//,
  /^watchlists\//,
  /^sessions\//,
  /^server\/logs\/\[/,
];

/** Pages opened from a category's page, which stay in that category. */
const SETTINGS_SUBPAGES: Record<string, string> = {
  "settings/segment-skip/page": "playback-controls",
  "settings/hide-libraries/page": "appearance",
};

/** A category's route as the stack names it. */
export const settingsRouteName = (route: string) => route.replace(/^\//, "");

/**
 * Which sidebar stands beside a page of the More tab, and what is picked in
 * it. None beside an item's page, or anything else the tab only passes
 * through. Spec: utils/moreSidebar.test.ts.
 */
export const moreSidebarPlace = (
  routeName: string,
): MoreSidebarPlace | null => {
  if (routeName === "settings")
    return { sidebar: "settings", selected: SETTINGS_OVERVIEW };
  if (routeName.startsWith("settings/")) {
    const category = SETTINGS_CATEGORIES.find(({ route }) =>
      routeName.startsWith(settingsRouteName(route).replace(/page$/, "")),
    );
    return {
      sidebar: "settings",
      selected:
        category?.id ?? SETTINGS_SUBPAGES[routeName] ?? SETTINGS_OVERVIEW,
    };
  }
  const wide = WIDE.some((pattern) => pattern.test(routeName));
  // Only the tab's own list: a shared list and its sheets have the group's
  // routes.
  if (routeName === "watchlists/index")
    return { sidebar: "more", selected: "watchlist", wide };
  const selected = SECTIONS[routeName.split("/")[0]];
  return selected ? { sidebar: "more", selected, wide } : null;
};
