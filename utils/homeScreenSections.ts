import { HIGH_PRIORITY_CUSTOM_SECTIONS } from "@/constants/HomeLayout";
import type { HomeSection } from "@/utils/atoms/settings";

/** The Home Screen Sections plugin's list of a user's home rows. */
export const HOME_SCREEN_SECTIONS_PATH = "/HomeScreen/Sections";
/** One row's items. */
const SECTION_PATH = "/HomeScreen/Section/";

/**
 * The seasonal rows of Home Sections Plus (Halloween, Christmas …), empty
 * outside their season.
 */
export const EVENT_SECTION_PREFIX = "hsp-season-";

/**
 * Whether a home row is a seasonal one. The home keeps it out of sight until
 * it has items: out of season it has none, and a placeholder for each would
 * show for nothing.
 */
export const isEventHomeSection = (section: HomeSection): boolean =>
  section.custom?.endpoint?.startsWith(SECTION_PATH + EVENT_SECTION_PREFIX) ===
  true;

/**
 * Each plugin row's load priority on the phone home: 1 for the first
 * HIGH_PRIORITY_CUSTOM_SECTIONS rows, which load first, 2 for the rest, which
 * wait for them. A seasonal row is never one of the first: it stays out of
 * sight while it loads, and one that failed at every launch held every other
 * row back for its retries (7.6 s on a device).
 */
export const customSectionPriorities = (
  sections: readonly HomeSection[],
): (1 | 2)[] => {
  let highPriority = 0;
  return sections.map((section) => {
    if (isEventHomeSection(section)) return 2;
    if (highPriority >= HIGH_PRIORITY_CUSTOM_SECTIONS) return 2;
    highPriority += 1;
    return 1;
  });
};

/** One row as the plugin describes it (`HomeScreenSectionInfo`). */
export type HomeScreenSectionInfo = {
  Section?: string | null;
  DisplayText?: string | null;
  AdditionalData?: string | null;
  ViewMode?: "Portrait" | "Landscape" | "Square" | "Small" | null;
};

export interface HomeScreenSectionsReader {
  pluginGet<T>(
    url: string,
    config?: { params?: Record<string, unknown> },
  ): Promise<{ data: T }>;
}

/**
 * Whether the app can show a row. Discover, Upcoming and My media return
 * requests from the *arr apps or library tiles instead of library items; the
 * plugin's own Streamyfin override leaves out the same ones.
 */
export const isShownInApp = (section: string): boolean =>
  !section.startsWith("Discover") &&
  !section.startsWith("Upcoming") &&
  section !== "MyMedia";

/**
 * The plugin's translations are per language, not per region ("de", not
 * "de-DE"), and it answers in English for one it does not know.
 */
export const pluginLanguage = (language: string | undefined): string =>
  language?.split("-")[0]?.toLowerCase() || "en";

/**
 * The plugin's rows as home sections the app already knows how to load: each
 * one reads `/HomeScreen/Section/{id}` with its additional data, in the
 * language the titles came in.
 */
export const toHomeSections = (
  infos: readonly HomeScreenSectionInfo[],
  language: string,
): HomeSection[] =>
  infos.flatMap((info) => {
    const section = info.Section;
    if (!section || !isShownInApp(section)) return [];
    const query: Record<string, string> = { language };
    if (info.AdditionalData) query.additionalData = info.AdditionalData;
    return [
      {
        title: info.DisplayText || section,
        orientation: info.ViewMode === "Portrait" ? "vertical" : "horizontal",
        custom: {
          endpoint: `${SECTION_PATH}${encodeURIComponent(section)}`,
          query,
        },
      },
    ];
  });

const isMissingRoute = (error: unknown): boolean =>
  (error as { response?: { status?: number } } | undefined)?.response
    ?.status === 404;

/**
 * The user's home rows from Home Screen Sections, in the order and with the
 * on/off choices the server keeps for them, so every device shows the same
 * home. Null when the server has no such plugin, and the app keeps its own
 * home.
 */
export const fetchHomeScreenSections = async (
  api: HomeScreenSectionsReader,
  userId: string,
  language: string,
): Promise<HomeSection[] | null> => {
  try {
    const { data } = await api.pluginGet<{
      Items?: HomeScreenSectionInfo[] | null;
    }>(HOME_SCREEN_SECTIONS_PATH, { params: { userId, language } });
    if (!data || !Array.isArray(data.Items)) return null;
    return toHomeSections(data.Items, language);
  } catch (error) {
    if (isMissingRoute(error)) return null;
    throw error;
  }
};
