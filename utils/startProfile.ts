import { START_PROFILE_STORAGE_KEY } from "@/constants/Profiles";
import { storage } from "@/utils/mmkv";
import type { Profile } from "@/utils/profiles";

/**
 * What the app does with the profiles as it launches: show the picker, go on
 * with the profile used last, or always open the same one.
 */
export type StartProfileChoice =
  | { mode: "ask" }
  | { mode: "last" }
  | { mode: "profile"; userId: string };

export type StartAction =
  | { kind: "none" }
  | { kind: "ask" }
  | { kind: "switch"; userId: string };

/** With one profile there is nothing to pick: until a choice, the picker. */
const DEFAULT_CHOICE: StartProfileChoice = { mode: "ask" };

const readAll = (): Record<string, StartProfileChoice> => {
  try {
    const stored = storage.getString(START_PROFILE_STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
};

export const getStartProfileChoice = (serverUrl: string): StartProfileChoice =>
  readAll()[serverUrl] ?? DEFAULT_CHOICE;

export const setStartProfileChoice = (
  serverUrl: string,
  choice: StartProfileChoice,
) => {
  storage.set(
    START_PROFILE_STORAGE_KEY,
    JSON.stringify({ ...readAll(), [serverUrl]: choice }),
  );
};

/**
 * What to do at launch with the session restored for `profiles`' current one.
 * A profile behind a PIN or password is never opened unasked: the picker
 * shows, where it asks. Nor is an unprotected one opened from a kids profile,
 * or closing the app would be the way out of kids mode.
 */
export const startAction = (
  choice: StartProfileChoice,
  profiles: readonly Profile[],
  kidsMode: boolean,
): StartAction => {
  if (profiles.length < 2) return { kind: "none" };
  if (choice.mode === "last") return { kind: "none" };
  if (choice.mode === "ask") return { kind: "ask" };

  const target = profiles.find((profile) => profile.userId === choice.userId);
  if (!target) return { kind: "ask" };
  if (target.current) return { kind: "none" };
  if (target.security !== "none" || kidsMode) return { kind: "ask" };
  return { kind: "switch", userId: target.userId };
};
