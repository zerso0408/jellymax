import { useNavigation } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { HeaderButton } from "@/components/common/HeaderButton";
import { HeaderIcon } from "@/components/common/HeaderIcon";
import { HOME_NOTIFICATIONS_SETTINGS_ROUTE } from "@/constants/Notifications";
import useRouter from "@/hooks/useAppRouter";
import { NotificationList } from "./NotificationList";

/** The notifications as a page, with the way to their settings in its header. */
export const NotificationCenter: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <HeaderButton
          testID='notification-center-settings'
          accessibilityLabel={t("notification_center.settings")}
          onPress={() => router.push(HOME_NOTIFICATIONS_SETTINGS_ROUTE)}
        >
          <HeaderIcon name='settings' />
        </HeaderButton>
      ),
    });
  }, [navigation, router, t]);

  return <NotificationList onOpen={(route) => router.push(route as never)} />;
};
