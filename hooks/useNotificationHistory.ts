import { useQuery } from "@tanstack/react-query";
import { atom, useAtom, useAtomValue } from "jotai";
import { useCallback } from "react";
import { Platform } from "react-native";
import {
  NOTIFICATION_CENTER_SEEN_KEY,
  PUSH_HISTORY_QUERY,
  PUSH_HISTORY_STALE_MS,
} from "@/constants/Notifications";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { storage } from "@/utils/mmkv";
import {
  getNotificationHistory,
  markNotificationHistorySeen,
  unreadCount,
} from "@/utils/notificationHistory";
import { readPluginRoute, retryPluginRead } from "@/utils/pluginReads";

// The bell and the list share it, so opening the list puts the bell out at once.
const seenAtAtom = atom<Record<string, number>>({});

/**
 * What the push-notifications plugin sent the person, for the notification center, and
 * what of it is new since they last looked. `available` is false on a server without the
 * plugin's list (an older build answers 404), where the center stays hidden; TV has none.
 */
export const useNotificationHistory = () => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const seenKey = `${NOTIFICATION_CENTER_SEEN_KEY}.${api?.basePath}.${user?.Id}`;
  const [seenAt, setSeenAt] = useAtom(seenAtAtom);

  const query = useQuery({
    queryKey: [PUSH_HISTORY_QUERY, api?.basePath, user?.Id],
    queryFn: () => readPluginRoute(() => getNotificationHistory(api!)),
    enabled: !!api && !!user?.Id && !Platform.isTV,
    staleTime: PUSH_HISTORY_STALE_MS,
    retry: retryPluginRead,
  });

  const lastSeen = seenAt[seenKey] ?? storage.getNumber(seenKey);

  const markSeen = useCallback(() => {
    const now = Date.now();
    storage.set(seenKey, now);
    setSeenAt((current) => ({ ...current, [seenKey]: now }));
    // The plugin counts the app icon's number from the last visit it knows of.
    if (api) void markNotificationHistorySeen(api);
  }, [api, seenKey, setSeenAt]);

  return {
    entries: query.data,
    available: query.data !== undefined,
    isLoading: query.isLoading,
    error: query.error,
    isRefetching: query.isRefetching,
    refetch: query.refetch,
    lastSeen,
    unread: unreadCount(query.data, lastSeen),
    markSeen,
  };
};
