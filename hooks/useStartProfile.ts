import { useAtomValue } from "jotai";
import { useEffect } from "react";
import { Platform } from "react-native";
import { PROFILE_SELECT_ROUTE } from "@/constants/Profiles";
import useRouter from "@/hooks/useAppRouter";
import { useKidsMode } from "@/hooks/useKidsMode";
import { useJellyfin } from "@/providers/JellyfinProvider";
import { apiAtom, userAtom, userIdRestoredAtLaunch } from "@/utils/atoms/api";
import { writeToLog } from "@/utils/log";
import { findSavedServer, toProfiles } from "@/utils/profiles";
import { getPreviousServers } from "@/utils/secureCredentials";
import { getStartProfileChoice, startAction } from "@/utils/startProfile";

// Once per app run: the home mounts again after a profile switch, and the
// choice is about the launch, not every visit.
let handled = false;

/** For specs: a fresh app run. */
export const resetStartProfileForTests = () => {
  handled = false;
};

/**
 * Applies the start profile choice to the session restored at launch: shows
 * the picker over the home, or opens the profile chosen to start with. Not
 * for a session signed in during the run, whose profile was just picked, nor
 * on TV, which has no picker yet. Mounted in the phone home, which every
 * launch opens.
 */
export const useStartProfile = () => {
  const router = useRouter();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const kidsMode = useKidsMode();
  const { loginWithSavedCredential } = useJellyfin();

  useEffect(() => {
    if (handled || Platform.isTV) return;
    if (!userIdRestoredAtLaunch || !api?.basePath || !user?.Id) return;
    handled = true;
    if (user.Id !== userIdRestoredAtLaunch) return;

    const serverUrl = api.basePath;
    const server = findSavedServer(getPreviousServers(), serverUrl);
    const action = startAction(
      getStartProfileChoice(serverUrl),
      toProfiles(server?.accounts ?? [], user),
      kidsMode,
    );
    if (action.kind === "ask") {
      router.push(PROFILE_SELECT_ROUTE);
    } else if (action.kind === "switch") {
      // Failed (session expired, server away): the picker says nothing of
      // why, but it lets the user pick another one or try again.
      loginWithSavedCredential(serverUrl, action.userId).catch((error) => {
        writeToLog(
          "WARN",
          `Start profile not opened: ${error instanceof Error ? error.message : error}`,
        );
        router.push(PROFILE_SELECT_ROUTE);
      });
    }
  }, [api?.basePath, user, kidsMode, router, loginWithSavedCredential]);
};
