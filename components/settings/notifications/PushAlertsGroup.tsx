import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { SettingSwitch } from "@/components/common/SettingSwitch";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { usePushPreferences } from "@/hooks/usePushPreferences";

/** A switch of this group that another plugin has a twin of. */
export type PushTwinSwitch = "requests" | "newRequests";

/**
 * The messages of the server's push-notifications plugin: a new episode of a show the person
 * watches, what happens to their Seerr requests, a title from their watchlist arriving, and for
 * administrators someone else's request. Nothing on a server without the plugin, or where it
 * sends none of them.
 */
export const PushAlertsGroup: React.FC<{
  /** Told when a switch with a twin elsewhere is flipped, so the twin can follow. */
  onTwinChange?: (twin: PushTwinSwitch, on: boolean) => void;
}> = ({ onTwinChange }) => {
  const { t } = useTranslation();
  const { preferences, update } = usePushPreferences();
  if (
    !preferences ||
    (!preferences.episodesAvailable &&
      !preferences.requestsAvailable &&
      !preferences.newRequestsAvailable &&
      !preferences.watchlistAvailable)
  )
    return null;

  return (
    <View className='mb-4' testID='push-alerts'>
      <ListGroup title={t("home.settings.notifications.groups.push_alerts")}>
        {preferences.episodesAvailable && (
          <ListItem
            title={t("home.settings.notifications.push_alerts.episodes")}
            subtitle={t(
              "home.settings.notifications.push_alerts.episodes_help",
            )}
          >
            <SettingSwitch
              testID='push-alerts-episodes'
              value={preferences.episodes}
              onValueChange={(on) => void update({ episodes: on })}
            />
          </ListItem>
        )}
        {preferences.requestsAvailable && (
          <ListItem
            title={t("home.settings.notifications.push_alerts.requests")}
            subtitle={t(
              "home.settings.notifications.push_alerts.requests_help",
            )}
          >
            <SettingSwitch
              testID='push-alerts-requests'
              value={preferences.requests}
              onValueChange={(on) => {
                void update({ requests: on });
                onTwinChange?.("requests", on);
              }}
            />
          </ListItem>
        )}
        {preferences.watchlistAvailable && (
          <ListItem
            title={t("home.settings.notifications.push_alerts.watchlist")}
            subtitle={t(
              "home.settings.notifications.push_alerts.watchlist_help",
            )}
          >
            <SettingSwitch
              testID='push-alerts-watchlist'
              value={preferences.watchlist}
              onValueChange={(on) => void update({ watchlist: on })}
            />
          </ListItem>
        )}
        {preferences.newRequestsAvailable && (
          <ListItem
            title={t("home.settings.notifications.push_alerts.new_requests")}
            subtitle={t(
              "home.settings.notifications.push_alerts.new_requests_help",
            )}
          >
            <SettingSwitch
              testID='push-alerts-new-requests'
              value={preferences.newRequests}
              onValueChange={(on) => {
                void update({ newRequests: on });
                onTwinChange?.("newRequests", on);
              }}
            />
          </ListItem>
        )}
      </ListGroup>
    </View>
  );
};
