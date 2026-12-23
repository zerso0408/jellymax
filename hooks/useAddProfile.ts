import { useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useJellyfin } from "@/providers/JellyfinProvider";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { storage } from "@/utils/mmkv";
import { findSavedServer, toProfiles } from "@/utils/profiles";
import {
  type AccountSecurityType,
  getPreviousServers,
} from "@/utils/secureCredentials";

/**
 * Saves the profile signed in until now, unprotected, when it was not: without
 * that, switching back from the one being added would need its password.
 */
export const useKeepCurrentProfile = () => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { saveCurrentAccount } = useJellyfin();
  return async () => {
    const server = findSavedServer(getPreviousServers(), api?.basePath);
    const current = toProfiles(server?.accounts ?? [], user).find(
      (profile) => profile.current,
    );
    if (current && !current.saved) {
      await saveCurrentAccount({ serverName: server?.name });
    }
  };
};

/**
 * Adds a profile, on the phone and the TV: signs in another Jellyfin user of
 * this server and saves it on the device with the protection picked. Throws
 * what the sign in failed with, for the form to show.
 */
export const useAddProfile = () => {
  const queryClient = useQueryClient();
  const api = useAtomValue(apiAtom);
  const { login } = useJellyfin();
  const keepCurrentProfile = useKeepCurrentProfile();
  const server = findSavedServer(getPreviousServers(), api?.basePath);

  const addProfile = async (
    username: string,
    password: string,
    securityType: AccountSecurityType,
    pinCode?: string,
  ) => {
    await keepCurrentProfile();
    // As a switch between saved profiles does: nothing of the previous
    // profile's may show in the new one's screens.
    queryClient.clear();
    storage.remove("REACT_QUERY_OFFLINE_CACHE");
    await login(username.trim(), password, server?.name, {
      saveAccount: true,
      securityType,
      pinCode,
    });
  };

  return { serverName: server?.name, serverUrl: api?.basePath, addProfile };
};
