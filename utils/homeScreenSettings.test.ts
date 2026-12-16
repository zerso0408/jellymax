import {
  fetchHomeScreenEditorState,
  HOME_SCREEN_SECTION_TYPES_PATH,
  HOME_SCREEN_USER_SETTINGS_PATH,
  type HomeScreenSettingsClient,
  type HomeScreenUserSettings,
  moveRow,
  orderForUser,
  saveHomeScreenUserSettings,
  toEditorState,
  toUserSettings,
} from "./homeScreenSettings";

const USER_ID = "f137a2dd21bbc1b99aa5c0f6bf02a805";

const TYPES = [
  { Section: "ContinueWatching", DisplayText: "Weiter ansehen", OrderIndex: 0 },
  { Section: "NextUp", DisplayText: "Als Nächstes", OrderIndex: 1 },
  { Section: "DiscoverMovies", DisplayText: "Entdecken", OrderIndex: 2 },
  { Section: "LatestMovies", DisplayText: "Neueste Filme", OrderIndex: 3 },
  { Section: "WatchAgain", DisplayText: "Nochmal ansehen", OrderIndex: 4 },
];

const settingsWith = (
  overrides: Partial<HomeScreenUserSettings> = {},
): HomeScreenUserSettings => ({
  UserId: USER_ID,
  EnabledSections: [
    "ContinueWatching",
    "NextUp",
    "DiscoverMovies",
    "LatestMovies",
  ],
  LockedSections: ["ContinueWatching"],
  DefaultEnabledSections: ["ContinueWatching", "NextUp", "LatestMovies"],
  ...overrides,
});

const ids = (types: { Section?: string | null }[]) =>
  types.map((type) => type.Section);

describe("orderForUser", () => {
  it("keeps the admin's order for a user who never sorted", () => {
    expect(ids(orderForUser(TYPES, undefined))).toEqual(ids(TYPES));
    expect(ids(orderForUser(TYPES, []))).toEqual(ids(TYPES));
  });

  it("puts the user's rows first in their order, the rest after them in the admin's", () => {
    expect(ids(orderForUser(TYPES, ["WatchAgain", "NextUp"]))).toEqual([
      "WatchAgain",
      "NextUp",
      "ContinueWatching",
      "DiscoverMovies",
      "LatestMovies",
    ]);
  });

  it("goes by the order index, not by the order the rows arrived in", () => {
    const shuffled = [TYPES[3], TYPES[0], TYPES[1]];
    expect(ids(orderForUser(shuffled, null))).toEqual([
      "ContinueWatching",
      "NextUp",
      "LatestMovies",
    ]);
  });

  it("takes the first place of a row listed twice", () => {
    expect(
      ids(
        orderForUser(TYPES.slice(0, 2), [
          "NextUp",
          "ContinueWatching",
          "NextUp",
        ]),
      ),
    ).toEqual(["NextUp", "ContinueWatching"]);
  });
});

describe("toEditorState", () => {
  it("lists the rows the app shows, in the user's order, with their state", () => {
    const state = toEditorState(
      TYPES,
      settingsWith({ SectionOrder: ["LatestMovies"] }),
    );

    expect(state.rows).toEqual([
      {
        id: "LatestMovies",
        title: "Neueste Filme",
        enabled: true,
        locked: false,
      },
      {
        id: "ContinueWatching",
        title: "Weiter ansehen",
        enabled: true,
        locked: true,
      },
      { id: "NextUp", title: "Als Nächstes", enabled: true, locked: false },
      {
        id: "WatchAgain",
        title: "Nochmal ansehen",
        enabled: false,
        locked: false,
      },
    ]);
    expect(state.order).toEqual([
      "LatestMovies",
      "ContinueWatching",
      "NextUp",
      "DiscoverMovies",
      "WatchAgain",
    ]);
  });
});

describe("toUserSettings", () => {
  const state = toEditorState(TYPES, settingsWith());

  it("saves the new order and the rows turned on and off", () => {
    const rows = moveRow(state.rows, 3, 0).map((row) =>
      row.id === "NextUp" ? { ...row, enabled: false } : row,
    );
    const rowsOn = rows.map((row) =>
      row.id === "WatchAgain" ? { ...row, enabled: true } : row,
    );

    const saved = toUserSettings(state, rowsOn);

    expect(saved.SectionOrder).toEqual([
      "WatchAgain",
      "ContinueWatching",
      "DiscoverMovies",
      "NextUp",
      "LatestMovies",
    ]);
    expect(saved.EnabledSections).toEqual([
      "WatchAgain",
      "ContinueWatching",
      "DiscoverMovies",
      "LatestMovies",
    ]);
  });

  it("keeps a row the app cannot show where it was, and as it was", () => {
    const saved = toUserSettings(state, [...state.rows].reverse());

    expect(saved.SectionOrder?.[2]).toBe("DiscoverMovies");
    expect(saved.EnabledSections).toContain("DiscoverMovies");
  });

  it("keeps a locked row as the admin set it", () => {
    const rows = state.rows.map((row) =>
      row.id === "ContinueWatching" ? { ...row, enabled: false } : row,
    );

    expect(toUserSettings(state, rows).EnabledSections).toContain(
      "ContinueWatching",
    );
  });

  it("keeps the rest of the settings", () => {
    const saved = toUserSettings(state, state.rows);
    expect(saved.UserId).toBe(USER_ID);
    expect(saved.LockedSections).toEqual(["ContinueWatching"]);
  });
});

describe("the Events row", () => {
  const SEASONAL = [
    { Section: "NextUp", DisplayText: "Als Nächstes", OrderIndex: 0 },
    {
      Section: "hsp-season-halloween",
      DisplayText: "Halloween",
      OrderIndex: 1,
    },
    { Section: "WatchAgain", DisplayText: "Nochmal ansehen", OrderIndex: 2 },
    {
      Section: "hsp-season-weihnachten",
      DisplayText: "Weihnachten",
      OrderIndex: 3,
    },
  ];
  const seasonalState = toEditorState(
    SEASONAL,
    settingsWith({
      EnabledSections: ["NextUp", "hsp-season-halloween", "WatchAgain"],
      LockedSections: [],
    }),
  );

  it("stands for every seasonal row, where the first one was", () => {
    expect(seasonalState.rows.map((row) => row.id)).toEqual([
      "NextUp",
      "events",
      "WatchAgain",
    ]);
    expect(seasonalState.rows[1]).toEqual(
      expect.objectContaining({
        enabled: true,
        locked: false,
        members: ["hsp-season-halloween", "hsp-season-weihnachten"],
      }),
    );
  });

  it("turns every season on or off at once", () => {
    const off = seasonalState.rows.map((row) =>
      row.id === "events" ? { ...row, enabled: false } : row,
    );
    expect(toUserSettings(seasonalState, off).EnabledSections).toEqual([
      "NextUp",
      "WatchAgain",
    ]);

    const on = seasonalState.rows.map((row) =>
      row.id === "events" ? { ...row, enabled: true } : row,
    );
    // The seasons are saved side by side, where the Events row stands.
    expect(toUserSettings(seasonalState, on).EnabledSections).toEqual([
      "NextUp",
      "hsp-season-halloween",
      "hsp-season-weihnachten",
      "WatchAgain",
    ]);
  });

  it("moves every season together", () => {
    const moved = moveRow(seasonalState.rows, 1, 0);
    expect(toUserSettings(seasonalState, moved).SectionOrder).toEqual([
      "hsp-season-halloween",
      "hsp-season-weihnachten",
      "NextUp",
      "WatchAgain",
    ]);
  });
});

describe("moveRow", () => {
  it("moves a row to its new place", () => {
    expect(moveRow(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveRow(["a", "b", "c"], 2, 1)).toEqual(["a", "c", "b"]);
  });

  it("leaves the rows as they are past either end", () => {
    expect(moveRow(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    expect(moveRow(["a", "b"], 1, 2)).toEqual(["a", "b"]);
  });
});

describe("the plugin routes", () => {
  const client = (settings: Partial<HomeScreenUserSettings>) => {
    const pluginGet = jest.fn(async (url: string) =>
      url === HOME_SCREEN_SECTION_TYPES_PATH
        ? { data: { Items: TYPES } }
        : { data: settings },
    );
    const pluginPost = jest.fn(async () => ({ data: undefined }));
    return {
      api: { pluginGet, pluginPost } as unknown as HomeScreenSettingsClient,
      pluginGet,
      pluginPost,
    };
  };

  it("reads the rows the admin offers the user, in their language, and their settings", async () => {
    const { api, pluginGet } = client(settingsWith());

    const state = await fetchHomeScreenEditorState(api, USER_ID, "de");

    expect(pluginGet).toHaveBeenCalledWith(HOME_SCREEN_SECTION_TYPES_PATH, {
      params: { language: "de", forUser: true },
    });
    expect(pluginGet).toHaveBeenCalledWith(HOME_SCREEN_USER_SETTINGS_PATH, {
      params: { userId: USER_ID },
    });
    expect(state.rows.map((row) => row.id)).toEqual([
      "ContinueWatching",
      "NextUp",
      "LatestMovies",
      "WatchAgain",
    ]);
  });

  it("reads settings the plugin left lists out of as empty", async () => {
    const { api } = client({ UserId: USER_ID });

    const state = await fetchHomeScreenEditorState(api, USER_ID, "de");

    expect(state.rows.every((row) => !row.enabled && !row.locked)).toBe(true);
  });

  it("saves the settings to the plugin", async () => {
    const { api, pluginPost } = client(settingsWith());
    const settings = settingsWith({ SectionOrder: ["NextUp"] });

    await saveHomeScreenUserSettings(api, settings);

    expect(pluginPost).toHaveBeenCalledWith(
      HOME_SCREEN_USER_SETTINGS_PATH,
      settings,
    );
  });
});
