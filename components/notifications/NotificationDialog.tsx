import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { WebDialogHeader } from "@/components/common/WebDialogHeader";
import { HOME_NOTIFICATIONS_SETTINGS_ROUTE } from "@/constants/Notifications";
import { WEB_DIALOG_LIST_MAX_HEIGHT } from "@/constants/WebDialog";
import useRouter from "@/hooks/useAppRouter";
import { NotificationList } from "./NotificationList";

interface Props {
  onClose: () => void;
}

/**
 * The notifications over the page in the browser and the desktop app, where a
 * short list filled a whole window. It makes way for whatever is opened from it.
 */
export const NotificationDialog: React.FC<Props> = ({ onClose }) => {
  const { t } = useTranslation();
  const router = useRouter();
  const open = (route: string) => {
    onClose();
    router.push(route as never);
  };

  return (
    <View
      testID='notification-dialog'
      style={{ flexShrink: 1, maxHeight: WEB_DIALOG_LIST_MAX_HEIGHT }}
    >
      <WebDialogHeader title={t("notification_center.title")} onClose={onClose}>
        <TouchableOpacity
          testID='notification-center-settings'
          accessibilityRole='button'
          accessibilityLabel={t("notification_center.settings")}
          onPress={() => open(HOME_NOTIFICATIONS_SETTINGS_ROUTE)}
          className='p-2'
        >
          <Ionicons name='settings-outline' size={20} color='white' />
        </TouchableOpacity>
      </WebDialogHeader>
      <NotificationList inDialog onOpen={open} />
    </View>
  );
};
