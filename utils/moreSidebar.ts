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

/**
 * A page opened from a section's own page (a favorites list in full, the
 * server's users, one log): it keeps a way back to that page, where the
 * section's pages are peers and have none. A section's own page is its
 * folder's index; the settings' categories are peers of each other.
 * Spec: utils/moreSidebar.test.ts.
 */
export const isMoreSubpage = (routeName: string) => {
  if (routeName === "settings" || routeName.startsWith("settings/"))
    return false;
  const parts = routeName.split("/");
  return parts.length > 1 && !(parts.length === 2 && parts[1] === "index");
};

/**
 * A section's page that puts its own controls in the header's middle (the
 * watchlist's kinds on an iPad); the sidebar leaves its title alone.
 */
export const ownsMoreHeaderTitle = (routeName: string) =>
  routeName === "watchlists/index";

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
