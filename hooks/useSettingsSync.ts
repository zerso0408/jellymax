import { isAxiosError } from "axios";
import { useAtomValue, useStore } from "jotai";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { SETTINGS_SYNC_DEBOUNCE_MS } from "@/constants/SettingsSync";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { settingsAtom, useSettings } from "@/utils/atoms/settings";
import { isExpectedError } from "@/utils/errors";
import { isKidsProfile } from "@/utils/kidsMode";
import { logAndCaptureError } from "@/utils/log";
import {
  noteLocalSettingsChange,
  serializeSyncedSettings,
  syncSettings,
} from "@/utils/settingsSync";

/**
 * Keeps the user's settings in step with their account on the server, see
 * `constants/SettingsSync.ts` for which ones. Syncs at sign-in, at a profile
 * switch, on every return to the foreground, and shortly after a change.
 * Mounted once, at the root (components/SettingsSync.tsx).
 */
export const useSettingsSync = () => {
  const store = useStore();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const settings = useAtomValue(settingsAtom);
  const { updateSettings } = useSettings();
  const update = useRef(updateSettings);
  update.current = updateSettings;

  const userId = user?.Id;
  // A kids profile may not change settings, so it only ever reads them.
  const canWrite = !isKidsProfile(user);
  const loaded = settings !== null;

  const running = useRef(false);
  const runAgain = useRef(false);
  const run = useCallback(async () => {
    if (!api || !userId || store.get(settingsAtom) === null) return;
    if (running.current) {
      runAgain.current = true;
      return;
    }
    running.current = true;
    try {
      await syncSettings({
        api,
        userId,
        canWrite,
        read: () => store.get(settingsAtom) ?? {},
        apply: (values) => {
          // The answer belongs to the session that asked: after a sign-out or
          // a switch it must not land in the next profile's settings.
          if (store.get(apiAtom)?.accessToken !== api.accessToken) return;
          update.current(values);
        },
      });
    } catch (error) {
      // An unreachable server keeps the change pending for the next round;
      // only a failure reading an answer that did arrive is worth a report.
      if (!isAxiosError(error) && !isExpectedError(error)) {
        logAndCaptureError("Syncing settings failed", error);
      }
    } finally {
      running.current = false;
      if (runAgain.current) {
        runAgain.current = false;
        void run();
      }
    }
  }, [api, userId, canWrite, store]);

  useEffect(() => {
    if (loaded) void run();
  }, [loaded, run]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void run();
    });
    return () => subscription.remove();
  }, [run]);

  // A change here goes out once the changes stop for a moment. Only a change
  // seen while this profile is signed in counts: the settings as they are at
  // launch or at a switch were never changed for this profile.
  const seen = useRef<{ userId: string; json: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const json = settings ? serializeSyncedSettings(settings) : undefined;
  useEffect(() => {
    if (!userId || json === undefined) return;
    const previous = seen.current;
    seen.current = { userId, json };
    if (!previous || previous.userId !== userId || previous.json === json) {
      return;
    }
    if (!canWrite) return;
    if (
      !noteLocalSettingsChange(
        userId,
        store.get(settingsAtom) ?? {},
        Date.now(),
      )
    ) {
      return;
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void run(), SETTINGS_SYNC_DEBOUNCE_MS);
  }, [json, userId, canWrite, run, store]);
};
