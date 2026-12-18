import { makeApi } from "@/test-utils/jellyfinApi";
import { fetchTitleFilterChoices } from "./titleFilterChoices";

const parentOf = (url?: string) => new URL(url!).searchParams.get("parentId");
const EMPTY = { Genres: [], Years: [], Tags: [], OfficialRatings: [] };

// Without a parent Jellyfin 12.0 answers with four empty lists.
test("joins the choices of every library with films or series", async () => {
  const api = makeApi();
  api.mock.onGet(/\/UserViews/).reply(200, {
    Items: [
      { Id: "movies", CollectionType: "movies" },
      { Id: "shows", CollectionType: "tvshows" },
      { Id: "mixed" },
      { Id: "music", CollectionType: "music" },
    ],
  });
  api.mock
    .onGet(/\/Items\/Filters/)
    .reply(({ url }) => [
      200,
      parentOf(url) === "movies"
        ? { ...EMPTY, Genres: ["Drama"], Years: [1999, 2020] }
        : { Genres: ["Comedy", "Drama"], Years: [2024, 2020] },
    ]);

  const choices = await fetchTitleFilterChoices(api, {
    userId: "viewer",
    kinds: ["Movie", "Series"],
  });

  expect(choices).toEqual({
    Genres: ["Comedy", "Drama"],
    Years: [2024, 2020, 1999],
    Tags: [],
    OfficialRatings: [],
  });
  expect(
    api.mock.history.get
      .filter(({ url }) => url?.includes("/Items/Filters"))
      .map(({ url }) => parentOf(url)),
  ).toEqual(["movies", "shows", "mixed"]);
});

test("asks a library by its id and takes its answer", async () => {
  const api = makeApi();
  api.mock
    .onGet(/\/Items\/Filters/)
    .reply(200, { ...EMPTY, OfficialRatings: ["FSK-12"] });

  const choices = await fetchTitleFilterChoices(api, {
    parentId: "movies",
    kinds: ["Movie"],
  });

  expect(choices.OfficialRatings).toEqual(["FSK-12"]);
  expect(api.mock.history.get).toHaveLength(1);
});

// A collection only links to its titles, so the server finds none inside it.
test("reads a collection's choices off its titles", async () => {
  const api = makeApi();
  api.mock.onGet(/\/Items\/Filters/).reply(200, EMPTY);
  api.mock.onGet(/\/Items\?/).reply(200, {
    Items: [
      { Id: "a", Genres: ["Drama"], ProductionYear: 2001, Tags: ["noir"] },
      { Id: "b", Genres: ["Drama", "Action"], ProductionYear: 2024 },
      { Id: "c", OfficialRating: "FSK-16" },
    ],
  });

  expect(
    await fetchTitleFilterChoices(api, {
      parentId: "collection",
      kinds: ["Movie"],
    }),
  ).toEqual({
    Genres: ["Action", "Drama"],
    Years: [2024, 2001],
    Tags: ["noir"],
    OfficialRatings: ["FSK-16"],
  });
});
