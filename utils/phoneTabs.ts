import { Platform } from "react-native";
import type { Settings } from "@/utils/atoms/settings";
import { showsWatchlists } from "@/utils/tvTabs";

/**
 * Sections the phone bar can show as tabs of their own. They live in More by
 * default; each has its tab group already, the TV bar's, so the pages it
 * opens stay in the tab.
 */
export const PHONE_TABS = ["favorites", "watchlists"] as const;
export type PhoneTab = (typeof PHONE_TABS)[number];

type PhoneTabSettings = Partial<
  Pick<Settings, "phoneTabs" | "seerrServerUrl" | "hideWatchlistsTab">
>;

/**
 * Whether the phone bar shows this section as a tab: the user put it there,
 * and for the watchlists there is a watchlist to show (Seerr, not hidden).
 * Spec: utils/phoneTabs.test.ts.
 */
export const showsPhoneTab = (
  tab: PhoneTab,
  settings?: PhoneTabSettings | null,
): boolean => {
  if (!settings?.phoneTabs?.includes(tab)) return false;
  return tab === "watchlists" ? showsWatchlists(settings) : true;
};

/**
 * The extra tabs the bar shows. A phone's holds five with search among them,
 * and Home, Library and More take three: a second extra sent it and More into
 * the system's own overflow tab, so a setting with more shows the first it
 * can. The web header has room for all of them.
 */
export const shownPhoneTabs = (
  settings?: PhoneTabSettings | null,
): PhoneTab[] => {
  const shown = (settings?.phoneTabs ?? []).filter((tab) =>
    showsPhoneTab(tab, settings),
  );
  return Platform.OS === "web" ? shown : shown.slice(0, 1);
};
