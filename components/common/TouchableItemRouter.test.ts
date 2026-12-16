import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { Platform } from "react-native";
import { getItemNavigation, itemRouter } from "./TouchableItemRouter";

// Only the two route resolvers are under test, not the pressable around them.
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ push: () => {} }),
}));
jest.mock("@/hooks/useItemActionSheet", () => ({
  useItemActionSheet: () => () => {},
}));

const studio: BaseItemDto = { Id: "studio-1", Type: "Studio", Name: "Pixar" };

describe("a studio's route", () => {
  // Without its own route a studio fell through to the item page, which has
  // nothing to show for one.
  test("opens the studio's titles rather than an item page", () => {
    expect(getItemNavigation(studio, "(search)")).toEqual({
      pathname: "/studios/[studioId]",
      params: { studioId: "studio-1" },
    });
    expect(itemRouter(studio, "(search)")).toBe(
      "/(auth)/(tabs)/(search)/studios/studio-1",
    );
  });

  test("leaves a person on the person page", () => {
    expect(
      getItemNavigation({ Id: "person-1", Type: "Person" }, "(search)"),
    ).toEqual({
      pathname: "/persons/[personId]",
      params: { personId: "person-1" },
    });
  });
});

describe("a playlist's route on a phone", () => {
  // #2607: every playlist opened the music playlist screen, whose Play queues
  // audio streams, so a playlist of movies played as sound with no picture.
  test("opens a video playlist as a grid, which plays it in the video player", () => {
    expect(
      getItemNavigation(
        { Id: "playlist-1", Type: "Playlist", MediaType: "Video" },
        "(search)",
      ),
    ).toEqual({
      pathname: "/[libraryId]",
      params: { libraryId: "playlist-1" },
    });
  });

  test("keeps an audio playlist on the music playlist screen", () => {
    expect(
      getItemNavigation(
        { Id: "playlist-2", Type: "Playlist", MediaType: "Audio" },
        "(search)",
      ),
    ).toEqual({
      pathname: "/music/playlist/[playlistId]",
      params: { playlistId: "playlist-2" },
    });
  });

  // A list response that leaves MediaType out has always opened the music
  // screen, and nothing says it is video.
  test("keeps a playlist with no media type on the music playlist screen", () => {
    expect(
      getItemNavigation({ Id: "playlist-3", Type: "Playlist" }, "(search)"),
    ).toEqual({
      pathname: "/music/playlist/[playlistId]",
      params: { playlistId: "playlist-3" },
    });
  });
});

describe("a season's route", () => {
  const season: BaseItemDto = {
    Id: "season-2",
    Type: "Season",
    SeriesId: "series-1",
    IndexNumber: 2,
  };
  const setTV = (isTV: boolean) =>
    Object.defineProperty(Platform, "isTV", {
      value: isTV,
      configurable: true,
    });
  afterEach(() => setTV(false));

  // The TV series page lists its seasons as covers, each with a page of its
  // own for its overview and its episodes.
  test("opens the season's own page on TV", () => {
    setTV(true);
    expect(getItemNavigation(season, "(home)")).toEqual({
      pathname: "/seasons/[seasonId]",
      params: { seasonId: "season-2" },
    });
    expect(itemRouter(season, "(home)")).toBe(
      "/(auth)/(tabs)/(home)/seasons/season-2",
    );
  });

  test("opens its series at that season on a phone", () => {
    expect(getItemNavigation(season, "(home)")).toEqual({
      pathname: "/series/[id]",
      params: { id: "series-1", seasonIndex: "2" },
    });
  });
});
