import type {
  AccountSecurityType,
  SavedServer,
  SavedServerAccount,
} from "@/utils/secureCredentials";

/**
 * One profile of the "Who's watching?" picker. A profile is a Jellyfin user
 * saved on this device for the current server: the server keeps what it may
 * see (parental controls), its progress, favourites and home.
 */
export type Profile = {
  userId: string;
  name: string;
  primaryImageTag?: string;
  /** What switching to it asks for. */
  security: AccountSecurityType;
  /** The one signed in now. */
  current: boolean;
  /**
   * Saved on this device. Only the current one can be unsaved: signed in
   * without "save this account", it shows, but switching away would lose it.
   */
  saved: boolean;
};

type CurrentUser = {
  Id?: string | null;
  Name?: string | null;
  PrimaryImageTag?: string | null;
};

/** The saved server of `serverUrl`, the address the app signed in with. */
export const findSavedServer = (
  servers: readonly SavedServer[],
  serverUrl: string | undefined,
): SavedServer | undefined =>
  serverUrl
    ? servers.find((server) => server.address === serverUrl)
    : undefined;

/**
 * The profiles to pick from: the accounts saved for this server in the order
 * they were saved, and the signed in user first when it is not one of them.
 */
export const toProfiles = (
  accounts: readonly SavedServerAccount[],
  current: CurrentUser | null | undefined,
): Profile[] => {
  const profiles: Profile[] = accounts.map((account) => ({
    userId: account.userId,
    name: account.username,
    primaryImageTag:
      account.userId === current?.Id
        ? (current.PrimaryImageTag ?? account.primaryImageTag)
        : account.primaryImageTag,
    security: account.securityType,
    current: account.userId === current?.Id,
    saved: true,
  }));
  if (current?.Id && !profiles.some((profile) => profile.current)) {
    profiles.unshift({
      userId: current.Id,
      name: current.Name ?? "",
      primaryImageTag: current.PrimaryImageTag ?? undefined,
      security: "none",
      current: true,
      saved: false,
    });
  }
  return profiles;
};
