import type { Api } from "@jellyfin/sdk";
import type { DisplayPreferencesDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getDisplayPreferenceApi } from "@jellyfin/sdk/lib/utils/api";
import {
  SETTINGS_SYNC_CLIENT,
  SETTINGS_SYNC_PREF_KEY,
  SETTINGS_SYNC_PREFERENCES_ID,
  SETTINGS_SYNC_STATE_KEY_PREFIX,
  SYNCED_SETTING_KEYS,
  type SyncedSettingKey,
} from "@/constants/SettingsSync";
import type { Settings } from "@/utils/atoms/settings";
import { isPlainObject } from "@/utils/errors";
import { storage } from "@/utils/mmkv";

export type SyncedSettings = Partial<Pick<Settings, SyncedSettingKey>>;

/**
 * What this device last agreed with the server for one user: when, and the
 * values then. `pending` marks a change made here that is not sent yet; it
 * stays across launches, so a change made offline goes out once the server
 * answers again.
 */
export type SettingsSyncState = {
  updatedAt: number;
  synced: string;
  pending: boolean;
};

type RemoteSettings = { updatedAt: number; values: SyncedSettings };

const SYNCED = new Set<string>(SYNCED_SETTING_KEYS);

/** The synced settings out of all of them, in a fixed order. */
export const pickSyncedSettings = (
  settings: Partial<Settings>,
): SyncedSettings => {
  const picked: Record<string, unknown> = {};
  for (const key of SYNCED_SETTING_KEYS) {
    if (settings[key] !== undefined) picked[key] = settings[key];
  }
  return picked as SyncedSettings;
};

/** A comparable form: the same values give the same text. */
export const serializeSyncedSettings = (values: SyncedSettings): string =>
  JSON.stringify(pickSyncedSettings(values as Partial<Settings>));

export const encodeRemoteSettings = (
  values: SyncedSettings,
  updatedAt: number,
): string =>
  JSON.stringify({
    updatedAt,
    values: pickSyncedSettings(values as Partial<Settings>),
  });

/**
 * Reads what the server holds. Anything that is not a synced setting is
 * dropped: an older or newer app may have written keys this one does not
 * sync, and a device setting must never come in this way.
 */
export const decodeRemoteSettings = (
  raw: string | null | undefined,
): RemoteSettings | undefined => {
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return undefined;
    const { updatedAt, values } = parsed as Record<string, unknown>;
    if (typeof updatedAt !== "number" || !isPlainObject(values)) {
      return undefined;
    }
    const known = Object.fromEntries(
      Object.entries(values).filter(([key]) => SYNCED.has(key)),
    );
    return { updatedAt, values: known as SyncedSettings };
  } catch {
    return undefined;
  }
};

export type SyncDecision = "push" | "pull" | "none";

/**
 * Which way the settings go. Nothing on the server yet: this device's go up,
 * so a first sign-in loses nothing. Never synced here: the server's come down.
 * Otherwise the newer side wins, the server's on a tie. A profile that may
 * not change settings (a kids profile) only ever reads.
 */
export const decideSettingsSync = (
  state: SettingsSyncState | undefined,
  remote: RemoteSettings | undefined,
  canWrite: boolean,
): SyncDecision => {
  if (!remote) return canWrite ? "push" : "none";
  if (!state || remote.updatedAt > state.updatedAt) return "pull";
  if (state.pending && canWrite) return "push";
  return "none";
};

const stateKey = (userId: string) =>
  `${SETTINGS_SYNC_STATE_KEY_PREFIX}${userId}`;

export const readSettingsSyncState = (
  userId: string,
): SettingsSyncState | undefined => {
  const raw = storage.getString(stateKey(userId));
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as SettingsSyncState;
    return typeof parsed.updatedAt === "number" ? parsed : undefined;
  } catch {
    return undefined;
  }
};

const writeSettingsSyncState = (userId: string, state: SettingsSyncState) =>
  storage.set(stateKey(userId), JSON.stringify(state));

/**
 * Records a change to the synced settings made on this device. Returns
 * whether there is something to send: a value that only came down from the
 * server is no change.
 */
export const noteLocalSettingsChange = (
  userId: string,
  settings: Partial<Settings>,
  now: number,
): boolean => {
  const current = serializeSyncedSettings(settings);
  const state = readSettingsSyncState(userId);
  // Before the first sync this device has no say yet: the account's settings
  // come down first, rather than a change made here, offline on a new device,
  // sending all of this device's settings over them.
  if (!state) return false;
  if (!state.pending && state.synced === current) return false;
  writeSettingsSyncState(userId, {
    updatedAt: now,
    synced: state.synced,
    pending: true,
  });
  return true;
};

const fetchPreferences = async (api: Api, userId: string) => {
  const { data } = await getDisplayPreferenceApi(api).getDisplayPreferences({
    displayPreferencesId: SETTINGS_SYNC_PREFERENCES_ID,
    client: SETTINGS_SYNC_CLIENT,
    userId,
  });
  return data;
};

const sendPreferences = (
  api: Api,
  userId: string,
  preferences: DisplayPreferencesDto,
  values: SyncedSettings,
  updatedAt: number,
) =>
  getDisplayPreferenceApi(api).updateDisplayPreferences({
    displayPreferencesId: SETTINGS_SYNC_PREFERENCES_ID,
    client: SETTINGS_SYNC_CLIENT,
    userId,
    // The whole object goes back: the server replaces what it holds with it,
    // and other entries in CustomPrefs must stay.
    displayPreferencesDto: {
      ...preferences,
      Client: SETTINGS_SYNC_CLIENT,
      CustomPrefs: {
        ...preferences.CustomPrefs,
        [SETTINGS_SYNC_PREF_KEY]: encodeRemoteSettings(values, updatedAt),
      },
    },
  });

/**
 * Brings this device and the server in line for one user, in the direction
 * `decideSettingsSync` picks. `read` gives the settings as they are when
 * called, `apply` writes the server's into them.
 */
export const syncSettings = async ({
  api,
  userId,
  canWrite,
  read,
  apply,
  now = Date.now,
}: {
  api: Api;
  userId: string;
  canWrite: boolean;
  read: () => Partial<Settings>;
  apply: (values: SyncedSettings) => void;
  now?: () => number;
}): Promise<SyncDecision> => {
  const preferences = await fetchPreferences(api, userId);
  const remote = decodeRemoteSettings(
    preferences.CustomPrefs?.[SETTINGS_SYNC_PREF_KEY],
  );
  const state = readSettingsSyncState(userId);
  const decision = decideSettingsSync(state, remote, canWrite);

  if (decision === "pull" && remote) {
    const merged = { ...pickSyncedSettings(read()), ...remote.values };
    writeSettingsSyncState(userId, {
      updatedAt: remote.updatedAt,
      synced: serializeSyncedSettings(merged),
      pending: false,
    });
    apply(remote.values);
  } else if (decision === "push") {
    const values = pickSyncedSettings(read());
    const updatedAt = state?.pending ? state.updatedAt : now();
    await sendPreferences(api, userId, preferences, values, updatedAt);
    // A change made while the request was out stays pending, for the next
    // round to send.
    const latest = readSettingsSyncState(userId);
    const changedMeanwhile =
      latest?.pending === true && latest.updatedAt !== updatedAt;
    writeSettingsSyncState(userId, {
      updatedAt: changedMeanwhile ? latest.updatedAt : updatedAt,
      synced: serializeSyncedSettings(values),
      pending: changedMeanwhile,
    });
  }
  return decision;
};
