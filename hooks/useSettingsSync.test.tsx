import { act, renderHook } from "@testing-library/react-native";
import { createStore, Provider } from "jotai";
import type React from "react";
import {
  SETTINGS_SYNC_DEBOUNCE_MS,
  SETTINGS_SYNC_PREF_KEY,
} from "@/constants/SettingsSync";
import { makeApi } from "@/test-utils/jellyfinApi";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import type { Settings } from "@/utils/atoms/settings";
import { storage } from "@/utils/mmkv";
import {
  decodeRemoteSettings,
  encodeRemoteSettings,
} from "@/utils/settingsSync";
import { useSettingsSync } from "./useSettingsSync";

// The settings atom stands in as a plain atom: the real one loads from and
// saves to storage through the whole settings module.
jest.mock("@/utils/atoms/settings", () => {
  const { atom, useSetAtom } = jest.requireActual("jotai");
  const settingsAtom = atom(null);
  return {
    settingsAtom,
    useSettings: () => {
      const set = useSetAtom(settingsAtom);
      return {
        updateSettings: (update: Record<string, unknown>) =>
          set((current: Record<string, unknown> | null) => ({
            ...current,
            ...update,
          })),
      };
    },
  };
});
const { settingsAtom } = jest.requireMock("@/utils/atoms/settings");

const PREFS_URL = /\/DisplayPreferences\/settings/;
const ADULT = { Id: "user-1", Policy: { IsAdministrator: false } };
const KID = { Id: "user-1", Policy: { MaxParentalRating: 10 } };

const setUp = (
  user: object,
  remote: { updatedAt: number; values: Partial<Settings> },
) => {
  const api = makeApi();
  api.mock.onGet(PREFS_URL).reply(() => [
    200,
    {
      CustomPrefs: {
        [SETTINGS_SYNC_PREF_KEY]: encodeRemoteSettings(
          remote.values,
          remote.updatedAt,
        ),
      },
    },
  ]);
  api.mock.onPost(PREFS_URL).reply(204);
  const store = createStore();
  store.set(apiAtom, api);
  store.set(userAtom, user);
  store.set(settingsAtom, { skipIntro: "none" });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );
  return { api, store, wrapper };
};

const settle = async (ms = 0) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  // The request chain resolves over several turns of the promise queue.
  for (let i = 0; i < 10; i++) await act(async () => {});
};

beforeEach(() => {
  storage.clearAll();
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe("useSettingsSync", () => {
  it("takes the account's settings at sign-in", async () => {
    const { store, wrapper } = setUp(ADULT, {
      updatedAt: 500,
      values: { skipIntro: "auto" } as Partial<Settings>,
    });

    await renderHook(() => useSettingsSync(), { wrapper });
    await settle();

    expect(store.get(settingsAtom)).toEqual({ skipIntro: "auto" });
  });

  it("sends a change once the changes stop", async () => {
    const { api, store, wrapper } = setUp(ADULT, {
      updatedAt: 500,
      values: { skipIntro: "none" } as Partial<Settings>,
    });
    await renderHook(() => useSettingsSync(), { wrapper });
    await settle();

    await act(async () => store.set(settingsAtom, { skipIntro: "auto" }));
    await settle(SETTINGS_SYNC_DEBOUNCE_MS - 1);
    expect(api.mock.history.post).toHaveLength(0);

    await settle(1);
    const sent = JSON.parse(api.mock.history.post[0].data);
    expect(
      decodeRemoteSettings(sent.CustomPrefs[SETTINGS_SYNC_PREF_KEY])?.values,
    ).toEqual({ skipIntro: "auto" });
  });

  it("never writes for a kids profile", async () => {
    const { api, store, wrapper } = setUp(KID, {
      updatedAt: 500,
      values: { skipIntro: "none" } as Partial<Settings>,
    });
    await renderHook(() => useSettingsSync(), { wrapper });
    await settle();

    await act(async () => store.set(settingsAtom, { skipIntro: "auto" }));
    await settle(SETTINGS_SYNC_DEBOUNCE_MS);

    expect(api.mock.history.post).toHaveLength(0);
  });
});
