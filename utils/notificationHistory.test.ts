import type { Api } from "@jellyfin/sdk";
import { PUSH_HISTORY_SEEN_PATH } from "@/constants/Notifications";
import {
  groupByDay,
  markNotificationHistorySeen,
  type PushNotificationEntry,
  toNotificationEntries,
  unreadCount,
} from "./notificationHistory";

const entry = (time: number, title = "t"): PushNotificationEntry => ({
  key: String(time),
  time,
  kind: "Episode",
  title,
  body: "",
  data: {},
});

describe("the plugin's notification list", () => {
  test("reads its rows, newest first", () => {
    const entries = toNotificationEntries([
      {
        time: "2026-12-15T10:00:00Z",
        kind: "Watchlist",
        title: "Von deiner Watchlist",
        body: "„Dune“ ist jetzt da.",
        data: { id: "abc", type: "Movie" },
      },
      {
        Time: "2026-12-16T08:30:00Z",
        Kind: "RequestApproved",
        Title: "Anfrage genehmigt",
        Body: "",
        Data: { type: "Seerr", mediaType: "tv", tmdbId: "1399" },
      },
    ]);
    expect(entries.map((e) => e.kind)).toEqual([
      "RequestApproved",
      "Watchlist",
    ]);
    expect(entries[0].data).toEqual({
      type: "Seerr",
      mediaType: "tv",
      tmdbId: "1399",
    });
    expect(entries[1].time).toBe(Date.UTC(2026, 11, 15, 10));
  });

  test("reads a time without a zone as UTC, as the plugin writes it", () => {
    const [read] = toNotificationEntries([
      { time: "2026-12-16T08:30:00", title: "x" },
    ]);
    expect(read.time).toBe(Date.UTC(2026, 11, 16, 8, 30));
  });

  test("leaves out what it cannot place or show, and names an unknown kind Other", () => {
    const entries = toNotificationEntries([
      null,
      { time: "nonsense", title: "x" },
      { time: "2026-12-16T08:30:00Z", title: "", body: "" },
      {
        time: "2026-12-16T08:30:00Z",
        title: "ok",
        kind: "Test",
        data: { n: 1 },
      },
    ]);
    expect(entries).toHaveLength(1);
    expect(entries[0].kind).toBe("Other");
    expect(entries[0].data).toEqual({});
  });

  test("anything but a list is no notifications", () => {
    expect(toNotificationEntries({ error: "x" })).toEqual([]);
  });
});

describe("unread notifications", () => {
  test("are the ones sent after the list was last opened", () => {
    const entries = [entry(300), entry(200), entry(100)];
    expect(unreadCount(entries, 150)).toBe(2);
    expect(unreadCount(entries, 300)).toBe(0);
  });

  test("are all of them when it was never opened, none while loading", () => {
    expect(unreadCount([entry(1)], undefined)).toBe(1);
    expect(unreadCount(undefined, undefined)).toBe(0);
  });
});

describe("opening the list", () => {
  test("tells the plugin, which counts the app icon's number from there", async () => {
    const pluginPost = jest.fn(async () => ({}));

    await markNotificationHistorySeen({ pluginPost } as unknown as Api);

    expect(pluginPost).toHaveBeenCalledWith(PUSH_HISTORY_SEEN_PATH, {});
  });

  test("is no error on an older plugin without the route", async () => {
    const pluginPost = jest.fn(async () => {
      throw { response: { status: 404 } };
    });

    await expect(
      markNotificationHistorySeen({ pluginPost } as unknown as Api),
    ).resolves.toBeUndefined();
  });
});

describe("the list in days", () => {
  test("names today and yesterday, and dates older days", () => {
    const now = new Date(2026, 11, 16, 12).getTime();
    const days = groupByDay(
      [
        entry(new Date(2026, 11, 16, 9).getTime()),
        entry(new Date(2026, 11, 16, 0, 5).getTime()),
        entry(new Date(2026, 11, 15, 23).getTime()),
        entry(new Date(2026, 11, 10, 8).getTime()),
      ],
      now,
    );
    expect(days.map((d) => d.day)).toEqual([
      "today",
      "yesterday",
      new Date(2026, 11, 10).getTime(),
    ]);
    expect(days[0].data).toHaveLength(2);
  });
});
