import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { SettingSwitch } from "@/components/common/SettingSwitch";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { ServerAdminList } from "@/components/server-admin/ServerAdminList";
import { ServerListState } from "@/components/server-admin/ServerListState";
import { LOG_ENTRIES_SHOWN, LOG_FILE_MAX_BYTES } from "@/constants/ServerAdmin";
import { useServerLog, useServerLogFiles } from "@/hooks/useServerLogs";
import {
  isProblem,
  type ServerLogEntry,
  type ServerLogLevel,
} from "@/utils/jellyfin/serverLog";

const LEVEL_CLASS: Record<ServerLogLevel, string> = {
  debug: "text-neutral-500",
  info: "text-blue-400",
  warning: "text-yellow-500",
  error: "text-red-500",
};

const LogRow: React.FC<{ entry: ServerLogEntry }> = ({ entry }) => (
  <View className='bg-neutral-900 rounded-xl px-3 py-2'>
    <Text className={`text-[11px] ${LEVEL_CLASS[entry.level]}`}>
      {[entry.level.toUpperCase(), entry.time].filter(Boolean).join(" · ")}
    </Text>
    <Text selectable className='text-xs mt-0.5'>
      {entry.text}
    </Text>
  </View>
);

/** One log file, newest entry first, or only its warnings and errors. */
export const ServerLogPage: React.FC<{ name: string }> = ({ name }) => {
  const { t } = useTranslation();
  const [onlyProblems, setOnlyProblems] = useState(false);
  const { data: files, isError: filesFailed } = useServerLogFiles();
  const file = files?.find(({ Name }) => Name === name);
  const size = file?.Size ?? 0;
  const tooLarge = size > LOG_FILE_MAX_BYTES;
  const {
    data: entries,
    isError,
    isRefetching,
    refetch,
  } = useServerLog(name, !!files && !tooLarge);

  const shown = useMemo(
    () =>
      (onlyProblems ? entries?.filter(isProblem) : entries)?.slice(
        0,
        LOG_ENTRIES_SHOWN,
      ),
    [entries, onlyProblems],
  );

  const message = () => {
    if (tooLarge)
      return t("server_admin.log_too_large", {
        size: size.bytesToReadable(1),
      });
    if (isError || filesFailed) return t("server_admin.logs_unavailable");
    if (!entries) return undefined;
    return entries.length > 0
      ? t("server_admin.no_problems")
      : t("server_admin.log_empty");
  };

  return (
    <ServerAdminList
      data={shown}
      keyExtractor={(entry) => String(entry.id)}
      renderItem={({ item }) => <LogRow entry={item} />}
      refreshing={isRefetching}
      onRefresh={() => void refetch()}
      ListHeaderComponent={
        entries?.length ? (
          <ListGroup>
            <ListItem title={t("server_admin.only_problems")}>
              <SettingSwitch
                accessibilityLabel={t("server_admin.only_problems")}
                value={onlyProblems}
                onValueChange={setOnlyProblems}
              />
            </ListItem>
          </ListGroup>
        ) : undefined
      }
      ListEmptyComponent={<ServerListState message={message()} />}
    />
  );
};
