import { toPushPreferences } from "./pushPreferences";

describe("toPushPreferences", () => {
  test("reads camelCase and PascalCase alike", () => {
    const expected = {
      episodesAvailable: true,
      requestsAvailable: false,
      episodes: false,
      requests: true,
    };
    expect(
      toPushPreferences({
        episodesAvailable: true,
        requestsAvailable: false,
        episodes: false,
        requests: true,
      }),
    ).toEqual(expected);
    expect(
      toPushPreferences({
        EpisodesAvailable: true,
        RequestsAvailable: false,
        Episodes: false,
        Requests: true,
      }),
    ).toEqual(expected);
  });
});
