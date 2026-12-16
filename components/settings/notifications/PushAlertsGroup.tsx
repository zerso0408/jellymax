import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { SettingSwitch } from "@/components/common/SettingSwitch";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { usePushPreferences } from "@/hooks/usePushPreferences";

/**
 * The messages of the server's push-notifications plugin: a new episode of a show the person
 * watches, and their Seerr request arriving. Nothing on a server without the plugin, or where
 * it sends neither.
 */
export const PushAlertsGroup: React.FC = () => {
  const { t } = useTranslation();
  const { preferences, update } = usePushPreferences();
  if (
    !preferences ||
    (!preferences.episodesAvailable && !preferences.requestsAvailable)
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
              onValueChange={(on) => void update({ requests: on })}
            />
          </ListItem>
        )}
      </ListGroup>
    </View>
  );
};
