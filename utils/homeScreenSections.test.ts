import {
  fetchHomeScreenSections,
  HOME_SCREEN_SECTIONS_PATH,
  type HomeScreenSectionsReader,
  heroSourceOfSectionEndpoint,
  isEventHomeSection,
  pluginLanguage,
  toHomeSections,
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
