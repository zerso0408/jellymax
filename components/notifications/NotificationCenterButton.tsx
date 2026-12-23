import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { HeaderButton } from "@/components/common/HeaderButton";
import { HeaderIcon } from "@/components/common/HeaderIcon";
import { Colors } from "@/constants/Colors";
import { NOTIFICATION_CENTER_ROUTE } from "@/constants/Notifications";
import useRouter from "@/hooks/useAppRouter";
import { useNotificationHistory } from "@/hooks/useNotificationHistory";
import { useGlobalModal } from "@/providers/GlobalModalProvider";
import { NotificationDialog } from "./NotificationDialog";

/**
 * The bell in Home's header, between SyncPlay and the profile, lit while something arrived since the list was last opened. It opens
 * the list as a page, and in the browser and the desktop app as a dialog.
 * Nothing on a server whose push-notifications plugin keeps no list for the person.
 */
export const NotificationCenterButton: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const { showModal, hideModal } = useGlobalModal();
  const { available, unread } = useNotificationHistory();
  if (!available) return null;

  return (
    <HeaderButton
      testID='notification-center-button'
      accessibilityRole='button'
      accessibilityLabel={
        unread > 0
          ? t("notification_center.unread", { count: unread })
          : t("notification_center.title")
      }
      onPress={() =>
        Platform.OS === "web"
          ? showModal(<NotificationDialog onClose={hideModal} />)
          : router.push(NOTIFICATION_CENTER_ROUTE)
      }
    >
      <HeaderIcon
        name={unread > 0 ? "notificationsUnread" : "notifications"}
        tintColor={unread > 0 ? Colors.primary : "white"}
      />
    </HeaderButton>
  );
};
