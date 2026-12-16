import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { toast } from "sonner-native";
import { PUSH_PREFERENCES_QUERY } from "@/constants/Notifications";
import { apiAtom, userAtom } from "@/providers/JellyfinProvider";
import { readPluginRoute, retryPluginRead } from "@/utils/pluginReads";
import {
  getPushPreferences,
  type PushPreferences,
  type PushPreferencesUpdate,
  setPushPreferences,
} from "@/utils/pushPreferences";
import { useOrderedWrites } from "./useOrderedWrites";

/**
 * The person's messages from the push-notifications plugin, changed optimistically. Undefined
 * while it loads and on a server without the plugin's route.
 */
export const usePushPreferences = () => {
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const { t } = useTranslation();
  const key = [PUSH_PREFERENCES_QUERY, api?.basePath, user?.Id] as const;

  const query = useQuery({
    queryKey: key,
    queryFn: () => readPluginRoute(() => getPushPreferences(api!)),
    enabled: !!api && !!user?.Id,
    retry: retryPluginRead,
  });

  // Each write names only what it changes, so a failed one is not covered by the next.
  const apply = useOrderedWrites<PushPreferences>(key, {
    laterCarriesEarlier: false,
    onFailure: () => toast.error(t("home.settings.notifications.save_failed")),
  });

  return {
    preferences: query.data,
    update: (change: PushPreferencesUpdate) =>
      apply(
        (current) => ({ ...(current as PushPreferences), ...change }),
        () => setPushPreferences(api!, change),
      ),
  };
};
