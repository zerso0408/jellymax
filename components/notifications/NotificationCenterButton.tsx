import { useTranslation } from "react-i18next";
import { HeaderButton } from "@/components/common/HeaderButton";
import { HeaderIcon } from "@/components/common/HeaderIcon";
import { Colors } from "@/constants/Colors";
import { NOTIFICATION_CENTER_ROUTE } from "@/constants/Notifications";
import useRouter from "@/hooks/useAppRouter";
import { useNotificationHistory } from "@/hooks/useNotificationHistory";

/**
 * The bell in Home's header, lit while something arrived since the list was last opened.
 * Nothing on a server whose push-notifications plugin keeps no list for the person.
 */
export const NotificationCenterButton: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const { available, unread } = useNotificationHistory();
  if (!available) return null;

  return (
    <HeaderButton
      placement='left'
      testID='notification-center-button'
      accessibilityRole='button'
      accessibilityLabel={
        unread > 0
          ? t("notification_center.unread", { count: unread })
          : t("notification_center.title")
      }
      onPress={() => router.push(NOTIFICATION_CENTER_ROUTE)}
    >
      <HeaderIcon
        name={unread > 0 ? "notificationsUnread" : "notifications"}
        tintColor={unread > 0 ? Colors.primary : "white"}
      />
    </HeaderButton>
  );
};
