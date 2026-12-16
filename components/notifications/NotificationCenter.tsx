import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  RefreshControl,
  SectionList,
  View,
} from "react-native";
import { HeaderButton } from "@/components/common/HeaderButton";
import { HeaderIcon } from "@/components/common/HeaderIcon";
import { Text } from "@/components/common/Text";
import { HOME_NOTIFICATIONS_SETTINGS_ROUTE } from "@/constants/Notifications";
import useRouter from "@/hooks/useAppRouter";
import { useNotificationHistory } from "@/hooks/useNotificationHistory";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { groupByDay, type NotificationDay } from "@/utils/notificationHistory";
import { notificationRoute } from "@/utils/notificationRoute";
import { NotificationRow } from "./NotificationRow";

/**
 * What the server's push-notifications plugin sent the person, by day: new episodes, their
 * Seerr requests, titles from their watchlist, and for administrators new requests. A tap
 * opens what the notification would have; the dot marks what arrived since the last visit.
 */
export const NotificationCenter: React.FC = () => {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { entries, isLoading, isRefetching, refetch, lastSeen, markSeen } =
    useNotificationHistory();

  // The dots compare against the visit before this one; the bell goes out at once.
  const [seenBefore] = useState(() => lastSeen ?? 0);
  useEffect(() => {
    if (entries) markSeen();
  }, [entries, markSeen]);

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

  const sections = useMemo(
    () => groupByDay(entries ?? [], Date.now()),
    [entries],
  );

  const dayTitle = (day: NotificationDay["day"]) =>
    day === "today"
      ? t("notification_center.today")
      : day === "yesterday"
        ? t("notification_center.yesterday")
        : new Date(day).toLocaleDateString(i18n.language, {
            weekday: "long",
            day: "numeric",
            month: "long",
          });

  if (isLoading)
    return (
      <View className='flex-1 items-center justify-center'>
        <ActivityIndicator />
      </View>
    );

  return (
    <SectionList
      testID='notification-center'
      sections={sections}
      keyExtractor={(entry) => entry.key}
      contentInsetAdjustmentBehavior='automatic'
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      stickySectionHeadersEnabled={false}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
        />
      }
      renderSectionHeader={({ section }) => (
        <Text className='px-4 pt-5 pb-1 text-xs uppercase text-neutral-500'>
          {dayTitle(section.day)}
        </Text>
      )}
      renderItem={({ item }) => {
        const route = notificationRoute(item.data);
        return (
          <NotificationRow
            entry={item}
            when={new Date(item.time).toLocaleTimeString(i18n.language, {
              hour: "2-digit",
              minute: "2-digit",
            })}
            unread={item.time > seenBefore}
            onPress={route ? () => router.push(route as never) : undefined}
          />
        );
      }}
      ListEmptyComponent={
        <View
          testID='notification-center-empty'
          className='flex items-center px-10 pt-24'
        >
          <Ionicons name='notifications-outline' size={64} color='#525252' />
          <Text className='text-xl font-bold mt-4 text-center'>
            {t("notification_center.empty_title")}
          </Text>
          <Text className='text-neutral-400 mt-2 text-center'>
            {t("notification_center.empty_hint")}
          </Text>
        </View>
      }
    />
  );
};
