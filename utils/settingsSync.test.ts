import {
  SETTINGS_SYNC_CLIENT,
  SETTINGS_SYNC_PREF_KEY,
} from "@/constants/SettingsSync";
import { makeApi } from "@/test-utils/jellyfinApi";
import type { Settings } from "@/utils/atoms/settings";
import { storage } from "@/utils/mmkv";
import {
  decideSettingsSync,
  decodeRemoteSettings,
  encodeRemoteSettings,
  noteLocalSettingsChange,
  pickSyncedSettings,
  readSettingsSyncState,
  syncSettings,
} from "./settingsSync";

const USER = "user-1";
const PREFS_URL = /\/DisplayPreferences\/settings/;

const serverHolding = (
  remote?: { updatedAt: number; values: Partial<Settings> },
  extraPrefs: Record<string, string> = {},
) => {
  const api = makeApi();
  api.mock.onGet(PREFS_URL).reply(200, {
    Id: "prefs-1",
    Client: SETTINGS_SYNC_CLIENT,
    SortBy: "SortName",
    CustomPrefs: {
      ...extraPrefs,
      ...(remote
        ? {
            [SETTINGS_SYNC_PREF_KEY]: encodeRemoteSettings(
              remote.values,
              remote.updatedAt,
            ),
          }
        : {}),
    },
  });
  api.mock.onPost(PREFS_URL).reply(204);
  return api;
};

const sentBody = (api: ReturnType<typeof makeApi>) => {
  const post = api.mock.history.post.at(-1);
  return post ? JSON.parse(post.data) : undefined;
};

const sentSettings = (api: ReturnType<typeof makeApi>) =>
  decodeRemoteSettings(sentBody(api)?.CustomPrefs?.[SETTINGS_SYNC_PREF_KEY]);

beforeEach(() => storage.clearAll());

describe("pickSyncedSettings", () => {
  it("keeps the synced settings and leaves the device's and the secrets", () => {
    expect(
      pickSyncedSettings({
        skipIntro: "auto",
        videoPlayer: 1,
        seerrApiKey: "secret",
        hiddenLibraries: ["a"],
      } as Partial<Settings>),
    ).toEqual({ skipIntro: "auto", hiddenLibraries: ["a"] });
  });
});

describe("decodeRemoteSettings", () => {
  it("drops what is not a synced setting", () => {
    const raw = JSON.stringify({
      updatedAt: 5,
      values: { skipIntro: "auto", videoPlayer: 2, seerrApiKey: "x" },
    });
    expect(decodeRemoteSettings(raw)).toEqual({
      updatedAt: 5,
      values: { skipIntro: "auto" },
    });
  });

  it("reads nothing out of a broken entry", () => {
    expect(decodeRemoteSettings("{not json")).toBeUndefined();
    expect(decodeRemoteSettings('{"values":{}}')).toBeUndefined();
    expect(decodeRemoteSettings(undefined)).toBeUndefined();
  });
});

describe("decideSettingsSync", () => {
  const remote = { updatedAt: 100, values: {} };

  it("uploads when the server holds nothing yet", () => {
    expect(decideSettingsSync(undefined, undefined, true)).toBe("push");
  });

  it("takes the server's on a device that never synced", () => {
    expect(decideSettingsSync(undefined, remote, true)).toBe("pull");
  });

  it("lets the newer side win", () => {
    const pending = { updatedAt: 200, synced: "", pending: true };
    expect(decideSettingsSync(pending, remote, true)).toBe("push");
    expect(
      decideSettingsSync({ ...pending, updatedAt: 50 }, remote, true),
    ).toBe("pull");
  });

  it("does nothing when both sides agree", () => {
    expect(
      decideSettingsSync(
        { updatedAt: 100, synced: "", pending: false },
        remote,
        true,
      ),
    ).toBe("none");
  });

  it("never writes for a profile that may not change settings", () => {
    expect(decideSettingsSync(undefined, undefined, false)).toBe("none");
    expect(
      decideSettingsSync(
        { updatedAt: 200, synced: "", pending: true },
        remote,
        false,
      ),
    ).toBe("none");
    expect(decideSettingsSync(undefined, remote, false)).toBe("pull");
  });
});

describe("noteLocalSettingsChange", () => {
  it("records nothing before the first sync, so the account's settings come down first", () => {
    expect(
      noteLocalSettingsChange(
        USER,
        { skipIntro: "auto" } as Partial<Settings>,
        700,
      ),
    ).toBe(false);
    expect(readSettingsSyncState(USER)).toBeUndefined();
  });
});

describe("syncSettings", () => {
  it("uploads this device's settings to a server that holds none, keeping other prefs", async () => {
    const api = serverHolding(undefined, { other: "kept" });
    const apply = jest.fn();

    const decision = await syncSettings({
      api,
      userId: USER,
      canWrite: true,
      read: () =>
        ({ skipIntro: "auto", seerrApiKey: "secret" }) as Partial<Settings>,
      apply,
      now: () => 1_000,
    });

    expect(decision).toBe("push");
    expect(apply).not.toHaveBeenCalled();
    expect(sentBody(api).CustomPrefs.other).toBe("kept");
    expect(sentBody(api).SortBy).toBe("SortName");
    expect(sentSettings(api)).toEqual({
      updatedAt: 1_000,
      values: { skipIntro: "auto" },
    });
    expect(readSettingsSyncState(USER)).toMatchObject({
      updatedAt: 1_000,
      pending: false,
    });
  });

  it("takes the server's settings on a new device", async () => {
    const api = serverHolding({
      updatedAt: 500,
      values: { skipIntro: "auto" } as Partial<Settings>,
    });
    const apply = jest.fn();

    const decision = await syncSettings({
      api,
      userId: USER,
      canWrite: true,
      read: () => ({ skipIntro: "none" }) as Partial<Settings>,
      apply,
    });

    expect(decision).toBe("pull");
    expect(apply).toHaveBeenCalledWith({ skipIntro: "auto" });
    expect(api.mock.history.post).toHaveLength(0);
    // What came down is no change of this device's to send back.
    expect(
      noteLocalSettingsChange(
        USER,
        { skipIntro: "auto" } as Partial<Settings>,
        600,
      ),
    ).toBe(false);
  });

  it("sends a change made here, with the time it was made", async () => {
    const api = serverHolding({
      updatedAt: 500,
      values: { skipIntro: "none" } as Partial<Settings>,
    });
    const read = () => ({ skipIntro: "none" }) as Partial<Settings>;
    await syncSettings({
      api,
      userId: USER,
      canWrite: true,
      read,
      apply: jest.fn(),
    });

    const changed = { skipIntro: "auto" } as Partial<Settings>;
    expect(noteLocalSettingsChange(USER, changed, 700)).toBe(true);
    const decision = await syncSettings({
      api,
      userId: USER,
      canWrite: true,
      read: () => changed,
      apply: jest.fn(),
    });

    expect(decision).toBe("push");
    expect(sentSettings(api)).toEqual({
      updatedAt: 700,
      values: { skipIntro: "auto" },
    });
    expect(readSettingsSyncState(USER)?.pending).toBe(false);
  });

  it("keeps a change made offline until the server answers", async () => {
    const api = serverHolding({
      updatedAt: 500,
      values: { skipIntro: "none" } as Partial<Settings>,
    });
    await syncSettings({
      api,
      userId: USER,
      canWrite: true,
      read: () => ({ skipIntro: "none" }) as Partial<Settings>,
      apply: jest.fn(),
    });
    const changed = { skipIntro: "auto" } as Partial<Settings>;
    noteLocalSettingsChange(USER, changed, 700);

    // The server still answers what it holds, but the write never arrives.
    const offline = makeApi();
    offline.mock.onGet(PREFS_URL).reply(200, {
      CustomPrefs: {
        [SETTINGS_SYNC_PREF_KEY]: encodeRemoteSettings(
          { skipIntro: "none" } as Partial<Settings>,
          500,
        ),
      },
    });
    offline.mock.onPost(PREFS_URL).networkError();
    await expect(
      syncSettings({
        api: offline,
        userId: USER,
        canWrite: true,
        read: () => changed,
        apply: jest.fn(),
      }),
    ).rejects.toThrow();
    expect(readSettingsSyncState(USER)).toMatchObject({
      updatedAt: 700,
      pending: true,
    });
  });

  it("lets a newer change from another device win over an older one here", async () => {
    await syncSettings({
      api: serverHolding({
        updatedAt: 500,
        values: { skipIntro: "none" } as Partial<Settings>,
      }),
      userId: USER,
      canWrite: true,
      read: () => ({ skipIntro: "none" }) as Partial<Settings>,
      apply: jest.fn(),
    });
    noteLocalSettingsChange(
      USER,
      { skipIntro: "auto" } as Partial<Settings>,
      700,
    );
    // Meanwhile another device changed it later still.
    const api = serverHolding({
      updatedAt: 900,
      values: { skipIntro: "ask" } as Partial<Settings>,
    });
    const apply = jest.fn();

    const decision = await syncSettings({
      api,
      userId: USER,
      canWrite: true,
      read: () => ({ skipIntro: "auto" }) as Partial<Settings>,
      apply,
    });

    expect(decision).toBe("pull");
    expect(apply).toHaveBeenCalledWith({ skipIntro: "ask" });
    expect(api.mock.history.post).toHaveLength(0);
  });
});
