import axios from "axios";
import { useAtomValue } from "jotai";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useKeepCurrentProfile } from "@/hooks/useAddProfile";
import { useQuickConnect } from "@/hooks/useQuickConnect";
import { useJellyfin } from "@/providers/JellyfinProvider";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { findSavedServer } from "@/utils/profiles";
import {
  type AccountSecurityType,
  getAccountCredential,
  getPreviousServers,
  hashPIN,
  saveAccountCredential,
} from "@/utils/secureCredentials";

interface Protection {
  securityType: AccountSecurityType;
  pinHash?: string;
}

interface Options {
  /** Added and signed in. */
  onAdded: () => void;
  /** Why it was not, for the form to show. */
  onError: (message: string) => void;
}

/**
 * Adds a profile with a Quick Connect code instead of its password: the code
 * is approved where that user is signed in. What the approval answers with is
 * saved as the profile's, and the app then switches to it as to any other.
 *
 * The protection is picked before the code, as nothing may be left to answer
 * once the server has opened the session: turned down then, it would stay
 * valid with nobody to end it.
 */
export const useAddProfileByQuickConnect = ({ onAdded, onError }: Options) => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { otherUserClient, loginWithSavedCredential } = useJellyfin();
  const keepCurrentProfile = useKeepCurrentProfile();
  const [code, setCode] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const protectionRef = useRef<Protection>({ securityType: "none" });
  // Closed while a new code is on its way: that one is not shown.
  const startRef = useRef(0);

  const serverUrl = api?.basePath;
  const serverName = findSavedServer(getPreviousServers(), serverUrl)?.name;

  const { initiateQuickConnect, stopQuickConnectPolling, quickConnectStatus } =
    useQuickConnect({
      ...otherUserClient,
      onAuthenticated: async ({ AccessToken, User }, { basePath }) => {
        const userId = User.Id;
        if (!userId) return;
        setCode(null);
        try {
          // Approved by the user signed in here already: the server gave them
          // a new token in place of the one in use, so it is taken over, with
          // the protection their profile has.
          const isCurrent = userId === user?.Id;
          const saved = isCurrent
            ? await getAccountCredential(basePath, userId)
            : null;
          if (!isCurrent) await keepCurrentProfile();
          const { securityType, pinHash } = isCurrent
            ? (saved ?? { securityType: "none" as const, pinHash: undefined })
            : protectionRef.current;
          await saveAccountCredential({
            serverUrl: basePath,
            serverName: serverName ?? "",
            token: AccessToken,
            userId,
            username: User.Name ?? "",
            savedAt: saved?.savedAt ?? Date.now(),
            securityType,
            pinHash,
            primaryImageTag: User.PrimaryImageTag ?? undefined,
          });
          await loginWithSavedCredential(basePath, userId);
          if (isCurrent)
            onError(t("profiles.quick_connect_same_user", { name: User.Name }));
          else onAdded();
        } catch (e) {
          onError(
            e instanceof Error ? e.message : t("login.connection_failed"),
          );
        }
      },
    });

  const newCode = async () => {
    const start = ++startRef.current;
    setStarting(true);
    try {
      const issued = await initiateQuickConnect();
      if (start !== startRef.current) {
        stopQuickConnectPolling();
        return;
      }
      if (issued) setCode(issued);
    } catch (e) {
      if (start !== startRef.current) return;
      setCode(null);
      // Jellyfin refuses to start one with a 401 while it is turned off.
      onError(
        axios.isAxiosError(e) && e.response?.status === 401
          ? t("companion_login.error_quick_connect_disabled", {
              server: serverName || serverUrl,
            })
          : t("login.failed_to_initiate_quick_connect"),
      );
    } finally {
      setStarting(false);
    }
  };

  return {
    code,
    status: quickConnectStatus,
    starting,
    serverName: serverName || serverUrl || "",
    newCode,
    /** Picks the protection and asks for the first code. */
    start: async (securityType: AccountSecurityType, pinCode?: string) => {
      // Without its hash a profile with a PIN could never be opened again.
      if (securityType === "pin" && !pinCode) {
        onError(t("save_account.not_saved"));
        return;
      }
      protectionRef.current = {
        securityType,
        pinHash:
          securityType === "pin" && pinCode
            ? await hashPIN(pinCode)
            : undefined,
      };
      await newCode();
    },
    /** Hides the code; approved after that, it still adds the profile. */
    hideCode: () => {
      if (starting) startRef.current++;
      setCode(null);
    },
  };
};
