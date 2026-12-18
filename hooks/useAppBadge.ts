import * as Notifications from "expo-notifications";
import { useAtomValue } from "jotai";
import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { useNotificationHistory } from "@/hooks/useNotificationHistory";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { isNotFound } from "@/utils/pluginReads";

/**
 * Keeps the number on the app icon at the notification center's unread count, the
 * entries the bell on Home lights for. Opening the list takes it to 0.
 *
 * While the app is closed the push-notifications plugin sends the count with each push.
 * The app sets it again when it comes to the front and when a push arrives while it is
 * open, after reading the list anew. Without the plugin's list (signed out, or an older
 * plugin that answers 404) nothing is unread and the icon shows no number. A read that
 * failed otherwise, offline say, leaves the number as it was.
 */
export const useAppBadge = () => {
  const api = useAtomValue(apiAtom);
  const userId = useAtomValue(userAtom)?.Id;
  const { available, unread, isLoading, error, refetch } =
    useNotificationHistory();

  const signedIn = !!api && !!userId;
  const known = !isLoading && (available || !signedIn || isNotFound(error));
  const count = available ? unread : 0;

  useEffect(() => {
    if (Platform.isTV || !known) return;
    Notifications.setBadgeCountAsync(count).catch(() => {
      // Without the permission iOS shows no number anyway.
    });
  }, [known, count]);

  // The listeners are added once; they read whether to ask through this.
  const canRead = useRef(false);
  canRead.current = signedIn && !isNotFound(error);

  useEffect(() => {
    if (Platform.isTV) return;
    const readAgain = () => {
      if (canRead.current) void refetch();
    };
    const received = Notifications.addNotificationReceivedListener(readAgain);
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") readAgain();
    });
    return () => {
      received.remove();
      appState.remove();
    };
  }, [refetch]);
};
