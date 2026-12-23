import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  RefreshControl,
  SectionList,
  View,
} from "react-native";
import { Text } from "@/components/common/Text";
import { useNotificationHistory } from "@/hooks/useNotificationHistory";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { groupByDay, type NotificationDay } from "@/utils/notificationHistory";
import { notificationRoute } from "@/utils/notificationRoute";
import { NotificationRow } from "./NotificationRow";

interface Props {
  /** Goes where the notification leads. */
  onOpen: (route: string) => void;
  /** As high as what it holds, where the page fills the screen. */
  inDialog?: boolean;
}

/**
 * What the server's push-notifications plugin sent the person, by day: new episodes, their
 * Seerr requests, titles from their watchlist, and for administrators new requests. A tap
 * opens what the notification would have; the dot marks what arrived since the last visit.
 */
export const NotificationList: React.FC<Props> = ({ onOpen, inDialog }) => {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { entries, isLoading, isRefetching, refetch, lastSeen, markSeen } =
    useNotificationHistory();

  // The dots compare against the visit before this one; the bell goes out at once.
  const [seenBefore] = useState(() => lastSeen ?? 0);
  useEffect(() => {
    if (entries) markSeen();
  }, [entries, markSeen]);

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
      <View
        className={
          inDialog ? "items-center py-16" : "flex-1 items-center justify-center"
        }
      >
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
            onPress={route ? () => onOpen(route) : undefined}
          />
        );
      }}
      ListEmptyComponent={
        <View
          testID='notification-center-empty'
          className={`flex items-center px-10 ${inDialog ? "py-10" : "pt-24"}`}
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
