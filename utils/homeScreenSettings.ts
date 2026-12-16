import {
  EVENT_SECTION_PREFIX,
  type HomeScreenSectionInfo,
  type HomeScreenSectionsReader,
  isShownInApp,
} from "@/utils/homeScreenSections";

/** Every row the admin offers, with the user's language for the titles. */
export const HOME_SCREEN_SECTION_TYPES_PATH = "/ModularHomeViews/Sections";
/** What the user turned on and off, and their own order. */
export const HOME_SCREEN_USER_SETTINGS_PATH = "/ModularHomeViews/UserSettings";

/** The plugin's `ModularHomeUserSettings`. */
export type HomeScreenUserSettings = {
  UserId?: string;
  EnabledSections: string[];
  LockedSections: string[];
  DefaultEnabledSections: string[];
  /** Absent from a plugin without per-user order, and from a user who never sorted. */
  SectionOrder?: string[] | null;
};

type SectionType = HomeScreenSectionInfo & { OrderIndex?: number | null };

/**
 * The id of the editor's Events row, which stands for every seasonal row: each
 * is empty outside its season. No plugin row has this id.
 */
export const EVENT_GROUP_ID = "events";

const isEventSection = (id: string) => id.startsWith(EVENT_SECTION_PREFIX);

/** One row of the editor. */
export type HomeRowSetting = {
  id: string;
  title: string;
  enabled: boolean;
  /** The admin decides whether it shows; it still moves. */
  locked: boolean;
  /**
   * The plugin rows it stands for, for the Events row; the row is its own
   * otherwise. Its title is the app's to give.
   */
  members?: string[];
};

/** What the editor works on: the rows it shows, and what it keeps as it was. */
export type HomeScreenEditorState = {
  rows: HomeRowSetting[];
  /**
   * Every row id in the user's current order, the ones the app cannot show
   * included, so a save keeps those where they are for the web client.
   */
  order: string[];
  settings: HomeScreenUserSettings;
};

/**
 * The rows in the order the plugin gives the user: the ones they ordered in
 * their order, the rest after them in the admin's. Mirrors the plugin's
 * `UserSectionOrder.Apply`, the admin's ties kept in the order they came.
 */
export const orderForUser = (
  types: readonly SectionType[],
  userOrder: readonly string[] | null | undefined,
): SectionType[] => {
  const positions = new Map<string, number>();
  userOrder?.forEach((id, index) => {
    if (!positions.has(id)) positions.set(id, index);
  });
  const afterOrdered = positions.size;
  const orderOf = (type: SectionType) =>
    positions.get(type.Section ?? "") ??
    afterOrdered + Math.max(0, type.OrderIndex ?? 0);
  return types
    .map((type, arrival) => ({ type, arrival, order: orderOf(type) }))
    .sort((a, b) => a.order - b.order || a.arrival - b.arrival)
    .map(({ type }) => type);
};

export const toEditorState = (
  types: readonly SectionType[],
  settings: HomeScreenUserSettings,
): HomeScreenEditorState => {
  const ordered = orderForUser(
    types.filter((type) => !!type.Section),
    settings.SectionOrder,
  );
  const enabled = new Set(settings.EnabledSections);
  const locked = new Set(settings.LockedSections);
  const rows: HomeRowSetting[] = [];
  // The Events row takes the place of the first seasonal row.
  let events: HomeRowSetting | undefined;
  for (const type of ordered) {
    const id = type.Section!;
    if (!isShownInApp(id)) continue;
    if (!isEventSection(id)) {
      rows.push({
        id,
        title: type.DisplayText || id,
        enabled: enabled.has(id),
        locked: locked.has(id),
      });
      continue;
    }
    if (!events) {
      events = {
        id: EVENT_GROUP_ID,
        title: "",
        enabled: false,
        locked: true,
        members: [],
      };
      rows.push(events);
    }
    events.members!.push(id);
    // On when any season is on; locked only when the admin locked them all.
    events.enabled ||= enabled.has(id);
    events.locked &&= locked.has(id);
  }
  return { rows, order: ordered.map((type) => type.Section!), settings };
};

/**
 * The settings to save for the editor's rows. The rows the app cannot show
 * keep their place among the others and their on/off state; a locked row keeps
 * the state the admin gave it. The Events row turns every season on or off and
 * moves them all, in the order they had among themselves.
 */
export const toUserSettings = (
  state: HomeScreenEditorState,
  rows: readonly HomeRowSetting[],
): HomeScreenUserSettings => {
  const membersOf = (row: HomeRowSetting) => row.members ?? [row.id];
  const shownInOrder = rows.flatMap(membersOf);
  const shown = new Set(shownInOrder);
  const nextShown = shownInOrder[Symbol.iterator]();
  const order = state.order.map((id) =>
    shown.has(id) ? (nextShown.next().value as string) : id,
  );

  const wasEnabled = new Set(state.settings.EnabledSections);
  const locked = new Set(state.settings.LockedSections);
  const enabled = new Set(
    state.settings.EnabledSections.filter((id) => !shown.has(id)),
  );
  for (const row of rows) {
    for (const id of membersOf(row)) {
      const on = locked.has(id) ? wasEnabled.has(id) : row.enabled;
      if (on) enabled.add(id);
    }
  }

  return {
    ...state.settings,
    EnabledSections: order.filter((id) => enabled.has(id)),
    SectionOrder: order,
  };
};

/** Moves one row up or down, past the end it stays where it is. */
export const moveRow = <T>(rows: readonly T[], from: number, to: number) => {
  if (to < 0 || to >= rows.length || from === to) return [...rows];
  const next = [...rows];
  const [row] = next.splice(from, 1);
  next.splice(to, 0, row);
  return next;
};

export interface HomeScreenSettingsClient extends HomeScreenSectionsReader {
  pluginPost<T>(url: string, data?: unknown): Promise<{ data: T }>;
}

export const fetchHomeScreenEditorState = async (
  api: HomeScreenSectionsReader,
  userId: string,
  language: string,
): Promise<HomeScreenEditorState> => {
  const [types, settings] = await Promise.all([
    api.pluginGet<{ Items?: SectionType[] | null }>(
      HOME_SCREEN_SECTION_TYPES_PATH,
      { params: { language, forUser: true } },
    ),
    api.pluginGet<HomeScreenUserSettings>(HOME_SCREEN_USER_SETTINGS_PATH, {
      params: { userId },
    }),
  ]);
  return toEditorState(types.data.Items ?? [], {
    ...settings.data,
    EnabledSections: settings.data.EnabledSections ?? [],
    LockedSections: settings.data.LockedSections ?? [],
    DefaultEnabledSections: settings.data.DefaultEnabledSections ?? [],
  });
};

export const saveHomeScreenUserSettings = async (
  api: HomeScreenSettingsClient,
  settings: HomeScreenUserSettings,
): Promise<void> => {
  await api.pluginPost(HOME_SCREEN_USER_SETTINGS_PATH, settings);
};
