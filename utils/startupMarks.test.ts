import {
  isFromEarlierLaunch,
  markStartup,
  readStartupMarks,
  resetStartupMarks,
  startupRowName,
} from "./startupMarks";

beforeEach(() => {
  resetStartupMarks();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("startupMarks", () => {
  // A stage reached again later in the launch (a Home remount, a refetch)
  // must not move: the first time is the one the launch took.
  test("keeps the first time a stage is reached", () => {
    const now = jest.spyOn(performance, "now").mockReturnValue(120);
    markStartup("homeMounted");
    now.mockReturnValue(900);
    markStartup("homeMounted");
    markStartup("rowsKnown");

    expect(readStartupMarks()).toEqual({ homeMounted: 120, rowsKnown: 900 });
  });

  test("hands out a copy the caller cannot change the marks through", () => {
    markStartup("homeMounted");
    const read = readStartupMarks() as Record<string, number>;
    read.homeMounted = -1;
    expect(readStartupMarks().homeMounted).not.toBe(-1);
  });

  test("tells cached data from data fetched in this launch", () => {
    expect(isFromEarlierLaunch(Date.now() - 60_000)).toBe(true);
    expect(isFromEarlierLaunch(Date.now() + 1)).toBe(false);
    // A query that never got data reports 0.
    expect(isFromEarlierLaunch(0)).toBe(false);
  });
});

describe("startupRowName", () => {
  test("drops the shared prefix and the empty parts", () => {
    expect(startupRowName(["home", "custom", "1", "Latest Movies"])).toBe(
      "custom/1/Latest Movies",
    );
    expect(startupRowName(["home", "custom", "0", null])).toBe("custom/0");
  });

  // The log is exportable; a row only needs to be told apart.
  test("shortens Jellyfin ids", () => {
    expect(
      startupRowName([
        "home",
        "recentlyAdded",
        "0123456789abcdef0123456789abcdef",
      ]),
    ).toBe("recentlyAdded/01234567");
  });
});
