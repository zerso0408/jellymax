import type { Api } from "@jellyfin/sdk";
import { PUSH_PREFERENCES_PATH } from "@/constants/Notifications";

/**
 * The person's messages from the push-notifications plugin. `*Available` says the server
 * sends them at all: off on the server, or the person excluded there, and a switch would
 * turn nothing on.
 */
export type PushPreferences = {
  episodesAvailable: boolean;
  requestsAvailable: boolean;
  episodes: boolean;
  requests: boolean;
};

/** A change; what it leaves out stays as it is. */
export type PushPreferencesUpdate = Partial<
  Pick<PushPreferences, "episodes" | "requests">
>;

// ASP.NET answers in camelCase, but a server configured otherwise sends PascalCase.
const read = (data: Record<string, unknown>, key: string): boolean =>
  Boolean(data[key] ?? data[key[0].toUpperCase() + key.slice(1)]);

export const toPushPreferences = (
  data: Record<string, unknown>,
): PushPreferences => ({
  episodesAvailable: read(data, "episodesAvailable"),
  requestsAvailable: read(data, "requestsAvailable"),
  episodes: read(data, "episodes"),
  requests: read(data, "requests"),
});

export const getPushPreferences = async (api: Api): Promise<PushPreferences> =>
  toPushPreferences(
    (await api.pluginGet<Record<string, unknown>>(PUSH_PREFERENCES_PATH)).data,
  );

export const setPushPreferences = async (
  api: Api,
  update: PushPreferencesUpdate,
): Promise<PushPreferences> =>
  toPushPreferences(
    (
      await api.pluginPost<Record<string, unknown>>(
        PUSH_PREFERENCES_PATH,
        update,
      )
    ).data,
  );
