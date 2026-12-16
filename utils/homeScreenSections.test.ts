import type { QueryClient } from "@tanstack/react-query";
import {
  customSectionPriorities,
  fetchHomeScreenSections,
  followsUserData,
  HOME_SCREEN_SECTIONS_PATH,
  type HomeScreenSectionsReader,
  heroSourceOfSectionEndpoint,
  isEventHomeSection,
  pluginLanguage,
  toHomeSections,
  userDataHomeRows,
} from "./homeScreenSections";

const USER_ID = "f137a2dd21bbc1b99aa5c0f6bf02a805";

const readerAnswering = (answer: () => Promise<{ data: unknown }>) => {
  const pluginGet = jest.fn(answer);
  return {
    reader: { pluginGet } as unknown as HomeScreenSectionsReader,
    pluginGet,
  };
};

describe("pluginLanguage", () => {
  it("asks for the language without its region", () => {
    expect(pluginLanguage("de-DE")).toBe("de");
    expect(pluginLanguage("pt-BR")).toBe("pt");
    expect(pluginLanguage("sv")).toBe("sv");
  });

  it("asks for English when there is no language", () => {
    expect(pluginLanguage(undefined)).toBe("en");
    expect(pluginLanguage("")).toBe("en");
  });
});

describe("toHomeSections", () => {
  it("reads each row from the plugin's section route, in the language its title came in", () => {
    expect(
      toHomeSections(
        [
          {
            Section: "ContinueWatching",
            DisplayText: "Weiter ansehen",
            ViewMode: "Landscape",
          },
          {
            Section: "LatestMovies",
            DisplayText: "Neueste Filme",
            AdditionalData: "f137a2dd21bbc1b99aa5c0f6bf02a805",
            ViewMode: "Portrait",
          },
        ],
        "de",
      ),
    ).toEqual([
      {
        title: "Weiter ansehen",
        orientation: "horizontal",
        custom: {
          endpoint: "/HomeScreen/Section/ContinueWatching",
          query: { language: "de" },
        },
      },
      {
        title: "Neueste Filme",
        orientation: "vertical",
        custom: {
          endpoint: "/HomeScreen/Section/LatestMovies",
          query: {
            language: "de",
            additionalData: "f137a2dd21bbc1b99aa5c0f6bf02a805",
          },
        },
      },
    ]);
  });

  it("keeps the plugin's order", () => {
    const titles = toHomeSections(
      [
        { Section: "NextUp", DisplayText: "B" },
        { Section: "ContinueWatching", DisplayText: "A" },
        { Section: "WatchAgain", DisplayText: "C" },
      ],
      "en",
    ).map((section) => section.title);
    expect(titles).toEqual(["B", "A", "C"]);
  });

  it("leaves out the rows that are not library items", () => {
    const sections = toHomeSections(
      [
        { Section: "DiscoverMovies" },
        { Section: "Discover" },
        { Section: "UpcomingShows" },
        { Section: "MyMedia" },
        { Section: "" },
        { Section: null },
        { Section: "TopTen", DisplayText: "Top 10" },
      ],
      "en",
    );
    expect(sections.map((section) => section.title)).toEqual(["Top 10"]);
  });

  it("names a row without a title by its id, and escapes the id in the route", () => {
    const [section] = toHomeSections([{ Section: "Genre/Action" }], "en");
    expect(section.title).toBe("Genre/Action");
    expect(section.custom?.endpoint).toBe("/HomeScreen/Section/Genre%2FAction");
  });
});

describe("fetchHomeScreenSections", () => {
  it("asks for the user's rows in the language", async () => {
    const { reader, pluginGet } = readerAnswering(async () => ({
      data: { Items: [{ Section: "NextUp", DisplayText: "Als Nächstes" }] },
    }));

    const sections = await fetchHomeScreenSections(reader, USER_ID, "de");

    expect(pluginGet).toHaveBeenCalledWith(HOME_SCREEN_SECTIONS_PATH, {
      params: { userId: USER_ID, language: "de" },
    });
    expect(sections?.map((section) => section.title)).toEqual(["Als Nächstes"]);
  });

  it("is null on a server without the plugin", async () => {
    const { reader } = readerAnswering(async () => {
      throw Object.assign(new Error("Not Found"), {
        response: { status: 404 },
      });
    });

    await expect(fetchHomeScreenSections(reader, USER_ID, "en")).resolves.toBe(
      null,
    );
  });

  it("is null for an answer that is not the plugin's", async () => {
    const { reader } = readerAnswering(async () => ({ data: "<html>" }));

    await expect(fetchHomeScreenSections(reader, USER_ID, "en")).resolves.toBe(
      null,
    );
  });

  it("passes on any other failure, for the query to retry", async () => {
    const failure = Object.assign(new Error("Server error"), {
      response: { status: 500 },
    });
    const { reader } = readerAnswering(async () => {
      throw failure;
    });

    await expect(fetchHomeScreenSections(reader, USER_ID, "en")).rejects.toBe(
      failure,
    );
  });
});

describe("isEventHomeSection", () => {
  it("tells the seasonal rows of Home Sections Plus from the others", () => {
    const [season, other] = toHomeSections(
      [{ Section: "hsp-season-halloween" }, { Section: "hsp-recently-played" }],
      "en",
    );
    expect(isEventHomeSection(season)).toBe(true);
    expect(isEventHomeSection(other)).toBe(false);
    expect(isEventHomeSection({ items: { parentId: "x" } })).toBe(false);
  });
});

describe("customSectionPriorities", () => {
  const row = (endpoint: string) => ({ custom: { endpoint } });
  const season = row("/HomeScreen/Section/hsp-season-carnival");

  test("loads the first two rows first", () => {
    expect(
      customSectionPriorities([
        row("/HomeScreen/Section/ContinueWatching"),
        row("/HomeScreen/Section/NextUp"),
        row("/HomeScreen/Section/LatestMovies"),
      ]),
    ).toEqual([1, 1, 2]);
  });

  // A season row that failed at every launch held the rest of the home back
  // for its retries, while it stayed out of sight.
  test("never counts a season row among the first", () => {
    expect(
      customSectionPriorities([
        row("/HomeScreen/Section/ContinueWatching"),
        season,
        row("/HomeScreen/Section/LatestMovies"),
        row("/HomeScreen/Section/LatestShows"),
      ]),
    ).toEqual([1, 2, 1, 2]);
  });

  test("gives a home of season rows only no row to wait for", () => {
    expect(customSectionPriorities([season, season])).toEqual([2, 2]);
  });
});

describe("the rows that follow watching", () => {
  const row = (title: string, endpoint: string) => ({
    title,
    custom: { endpoint },
  });
  const sections = [
    row("Weiter ansehen", "/HomeScreen/Section/ContinueWatchingNextUp"),
    row("Zuletzt gesehen", "/HomeScreen/Section/hsp-recently-played"),
    row("Zuletzt hinzugefügt", "/HomeScreen/Section/rap-7a2175bccb1f1a94"),
    row("Weihnachten", "/HomeScreen/Section/hsp-season-weihnachten"),
  ];
  const clientWith = (
    ...lists: { data: unknown; dataUpdatedAt: number }[]
  ) => ({
    getQueryCache: () =>
      ({
        findAll: () => lists.map((state) => ({ state })),
      }) as unknown as ReturnType<QueryClient["getQueryCache"]>,
  });
  const key = (index: number, title: string) => ({
    queryKey: ["home", "custom", String(index), title],
  });

  test("knows the watching rows by their endpoint", () => {
    expect(sections.map(followsUserData)).toEqual([true, true, false, false]);
    expect(followsUserData({ items: { parentId: "x" } })).toBe(false);
  });

  test("picks those rows of the home, by place and title", () => {
    const picks = userDataHomeRows(
      clientWith({ data: sections, dataUpdatedAt: 1 }),
    );
    expect(picks(key(0, "Weiter ansehen"))).toBe(true);
    expect(picks(key(1, "Zuletzt gesehen"))).toBe(true);
    expect(picks(key(2, "Zuletzt hinzugefügt"))).toBe(false);
    expect(picks(key(3, "Weihnachten"))).toBe(false);
    // A row moved since: its old key names another row now.
    expect(picks(key(0, "Zuletzt hinzugefügt"))).toBe(false);
    expect(picks({ queryKey: ["home", "continueAndNextUp"] })).toBe(false);
  });

  test("reads the newest list of rows, and picks none without one", () => {
    const older = [row("Weiter ansehen", "/HomeScreen/Section/rap-1")];
    const picks = userDataHomeRows(
      clientWith(
        { data: older, dataUpdatedAt: 1 },
        { data: sections, dataUpdatedAt: 2 },
      ),
    );
    expect(picks(key(0, "Weiter ansehen"))).toBe(true);
    expect(userDataHomeRows(clientWith())(key(0, "Weiter ansehen"))).toBe(
      false,
    );
  });
});

describe("heroSourceOfSectionEndpoint", () => {
  test("names the part of the TV hero a plugin row repeats", () => {
    expect(
      heroSourceOfSectionEndpoint("/HomeScreen/Section/ContinueWatchingNextUp"),
    ).toBe("both");
    expect(
      heroSourceOfSectionEndpoint("/HomeScreen/Section/ContinueWatching"),
    ).toBe("resume");
    expect(heroSourceOfSectionEndpoint("/HomeScreen/Section/NextUp")).toBe(
      "nextUp",
    );
  });

  test("leaves every other row alone", () => {
    expect(
      heroSourceOfSectionEndpoint("/HomeScreen/Section/rap-7a2175bccb1f"),
    ).toBeUndefined();
    expect(
      heroSourceOfSectionEndpoint("/HomeScreen/Section/hsp-recently-played"),
    ).toBeUndefined();
    expect(heroSourceOfSectionEndpoint("/Shows/NextUp")).toBeUndefined();
    expect(heroSourceOfSectionEndpoint(undefined)).toBeUndefined();
  });
});
