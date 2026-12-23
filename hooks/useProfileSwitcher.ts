import { useFocusEffect } from "expo-router";
import { useAtomValue } from "jotai";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";
import { useKidsMode } from "@/hooks/useKidsMode";
import { useJellyfin } from "@/providers/JellyfinProvider";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { findSavedServer, type Profile, toProfiles } from "@/utils/profiles";
import {
  type AccountSecurityType,
  getPreviousServers,
} from "@/utils/secureCredentials";

/**
 * The profiles of the current server and the rules of switching between them,
 * for the phone and the TV picker alike:
 * - a profile behind a PIN or password asks for it first (`prompt`, which the
 *   picker shows and answers with `confirmPin` or `submitPassword`);
 * - in kids mode an unprotected profile asks for its Jellyfin password, or the
 *   child could leave, and nothing is removed;
 * - a signed in user that is not saved is offered to keep before switching,
 *   or switching back would need its password.
 *
 * `onDone` runs once a profile is open, or on the one open already.
 */
export const useProfileSwitcher = ({ onDone }: { onDone: () => void }) => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const {
    loginWithSavedCredential,
    loginWithPassword,
    removeSavedCredential,
    saveCurrentAccount,
  } = useJellyfin();
  const serverUrl = api?.basePath ?? "";
  const kidsMode = useKidsMode();

  const [server, setServer] = useState(() =>
    findSavedServer(getPreviousServers(), serverUrl),
  );
  const refresh = useCallback(
    () => setServer(findSavedServer(getPreviousServers(), serverUrl)),
    [serverUrl],
  );
  // Read again whenever the page shows: a profile added or removed meanwhile.
  useFocusEffect(refresh);
  const profiles = toProfiles(server?.accounts ?? [], user);
  const current = profiles.find((profile) => profile.current);

  const [prompt, setPrompt] = useState<Profile | null>(null);
  const [switching, setSwitching] = useState(false);

  const tellWhy = (error: unknown) => {
    const message =
      error instanceof Error ? error.message : t("server.session_expired");
    const expired = message.includes(t("server.session_expired"));
    Alert.alert(
      expired ? t("server.session_expired") : t("login.connection_failed"),
      expired ? t("server.please_login_again") : message,
    );
  };

  const switchTo = async (sign: () => Promise<void>) => {
    setSwitching(true);
    try {
      await sign();
      onDone();
    } catch (error) {
      tellWhy(error);
    } finally {
      setSwitching(false);
    }
  };

  const open = (profile: Profile) => {
    if (kidsMode && profile.security === "none") {
      // Not refused: with no sign out in kids mode either, a kids profile added
      // from an unprotected one would leave no way back.
      setPrompt({ ...profile, security: "password" });
      return;
    }
    if (profile.security === "none") {
      void switchTo(() => loginWithSavedCredential(serverUrl, profile.userId));
    } else {
      setPrompt(profile);
    }
  };

  const pick = (profile: Profile) => {
    if (switching) return;
    if (profile.current) {
      onDone();
      return;
    }
    if (!current || current.saved) {
      open(profile);
      return;
    }
    Alert.alert(
      t("profiles.keep_current_title", { name: current.name }),
      t("profiles.keep_current_description", { name: current.name }),
      [
        { text: t("save_account.cancel_button"), style: "cancel" },
        {
          text: t("profiles.switch_without_saving"),
          style: "destructive",
          onPress: () => open(profile),
        },
        {
          text: t("profiles.keep_and_switch"),
          isPreferred: true,
          onPress: async () => {
            await saveCurrentAccount({ serverName: server?.name });
            open(profile);
          },
        },
      ],
    );
  };

  const remove = (profile: Profile) => {
    if (kidsMode || profile.current || !profile.saved) return;
    Alert.alert(
      t("server.remove_saved_login"),
      t("server.remove_account_description", { username: profile.name }),
      [
        { text: t("save_account.cancel_button"), style: "cancel" },
        {
          text: t("profiles.remove"),
          style: "destructive",
          onPress: async () => {
            await removeSavedCredential(serverUrl, profile.userId);
            refresh();
          },
        },
      ],
    );
  };

  /** The PIN prompt was answered right. */
  const confirmPin = () => {
    const profile = prompt;
    setPrompt(null);
    if (profile) {
      void switchTo(() => loginWithSavedCredential(serverUrl, profile.userId));
    }
  };

  /** The password prompt's answer; a wrong one throws, for the prompt to show. */
  const submitPassword = async (password: string) => {
    const profile = prompt;
    if (!profile) return;
    await loginWithPassword(serverUrl, profile.name, password);
    setPrompt(null);
    onDone();
  };

  /** Protects the profile signed in now, which saves it if it was not. */
  const protectCurrent = async (
    securityType: AccountSecurityType,
    pinCode?: string,
  ) => {
    await saveCurrentAccount({
      securityType,
      pinCode,
      serverName: server?.name,
    });
    refresh();
  };

  return {
    serverUrl,
    server,
    profiles,
    current,
    kidsMode,
    switching,
    prompt,
    pick,
    remove,
    confirmPin,
    submitPassword,
    cancelPrompt: () => setPrompt(null),
    protectCurrent,
  };
};
