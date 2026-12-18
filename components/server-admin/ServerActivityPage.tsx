import type { ActivityLogEntry } from "@jellyfin/sdk/lib/generated-client/models";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { ServerAdminList } from "@/components/server-admin/ServerAdminList";
import { ServerListState } from "@/components/server-admin/ServerListState";
import { useActivityLog } from "@/hooks/useServerLogs";
import { formatServerDate } from "@/utils/jellyfin/serverAdmin";

const severityClass = (severity: ActivityLogEntry["Severity"]): string => {
  if (severity === "Error" || severity === "Critical") return "text-red-500";
  if (severity === "Warning") return "text-yellow-500";
  return "text-white";
};

const ActivityRow: React.FC<{ entry: ActivityLogEntry }> = ({ entry }) => {
  const { i18n } = useTranslation();
  const details = entry.ShortOverview || entry.Overview;

  return (
    <View className='bg-neutral-900 rounded-xl px-4 py-3'>
      <Text className={severityClass(entry.Severity)}>{entry.Name}</Text>
      {!!details && (
        <Text className='text-[12px] mt-0.5 text-[#9899A1]'>{details}</Text>
      )}
      {entry.Date && (
        <Text className='text-[12px] mt-0.5 text-neutral-500'>
          {formatServerDate(entry.Date, i18n.language)}
        </Text>
      )}
    </View>
  );
};

/** What happened on the server: sign-ins, playback, installs, failures. */
export const ServerActivityPage: React.FC = () => {
  const { t } = useTranslation();
  const {
    data: entries,
    isError,
    isRefetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useActivityLog();

  return (
    <ServerAdminList
      data={entries}
      keyExtractor={(entry) => String(entry.Id)}
      renderItem={({ item }) => <ActivityRow entry={item} />}
      onEndReached={() => {
        if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
      }}
      refreshing={isRefetching && !isFetchingNextPage}
      onRefresh={() => void refetch()}
      ListFooterComponent={isFetchingNextPage ? <Loader /> : undefined}
      ListEmptyComponent={
        <ServerListState
          message={
            entries
              ? t("server_admin.no_activity")
              : isError
                ? t("server_admin.activity_unavailable")
                : undefined
          }
        />
      }
    />
  );
};
