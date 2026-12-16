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
 * The Home Screen Sections rows that hold what the TV hero shows (Continue Watching and Next
 * Up), by the part of the hero they repeat.
 */
const HERO_SECTIONS: Record<string, "resume" | "nextUp" | "both"> = {
  continuewatching: "resume",
  nextup: "nextUp",
  continuewatchingnextup: "both",
};

/** Which part of the TV hero a plugin row repeats, if any. */
export const heroSourceOfSectionEndpoint = (
  endpoint: string | undefined,
): "resume" | "nextUp" | "both" | undefined => {
  const lower = endpoint?.toLowerCase();
  const prefix = SECTION_PATH.toLowerCase();
  if (!lower?.startsWith(prefix)) return undefined;
  const id = decodeURIComponent(lower.slice(prefix.length).split("?")[0]);
  return HERO_SECTIONS[id];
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
