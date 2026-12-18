import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "expo-router";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { ServerAdminScroll } from "@/components/server-admin/ServerAdminScroll";
import { ServerDiskRow } from "@/components/server-admin/ServerDiskRow";
import { ServerTaskRow } from "@/components/server-admin/ServerTaskRow";
import { Colors } from "@/constants/Colors";
import {
  LIBRARY_SCAN_TASK_KEY,
  SERVER_INFO_POLL_MS,
} from "@/constants/ServerAdmin";
import useRouter from "@/hooks/useAppRouter";
import { useConfirmDelete } from "@/hooks/useConfirmDelete";
import {
  useServerDisks,
  useServerInfo,
  useServerPower,
  useServerTasks,
} from "@/hooks/useServerAdmin";
import { useSessions } from "@/hooks/useSessions";
import { isTaskActive } from "@/utils/jellyfin/serverAdmin";

const ACTIVE_SESSION_SECONDS = 360;

/**
 * Managing the server from the phone, for administrators: its state, its
 * disks, its tasks, and restarting it.
 */
export const ServerAdminPage: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const confirm = useConfirmDelete();
  const isFocused = useIsFocused();
  const { data: info, isError: unreachable } = useServerInfo();
  const { data: disks } = useServerDisks();
  const { data: tasks, toggleTask } = useServerTasks();
  const { sessions } = useSessions({
    refetchInterval: SERVER_INFO_POLL_MS,
    activeWithinSeconds: ACTIVE_SESSION_SECONDS,
    enabled: isFocused,
  });
  const power = useServerPower();

  const streams = sessions?.length ?? 0;
  const scan = tasks?.find((task) => task.Key === LIBRARY_SCAN_TASK_KEY);
  const otherRunning = (tasks ?? []).filter(
    (task) => isTaskActive(task) && task !== scan,
  );

  const confirmPower = (action: "restart" | "shutdown") =>
    confirm({
      title: t(`server_admin.${action}_confirm`),
      message: [
        t(`server_admin.${action}_confirm_desc`),
        streams > 0 && t("server_admin.streams_will_stop", { count: streams }),
      ]
        .filter(Boolean)
        .join("\n\n"),
      confirmLabel: t(`server_admin.${action}`),
      onConfirm: () => power(action),
    });

  return (
    <ServerAdminScroll>
      <View className='flex flex-row items-center rounded-xl bg-neutral-900 p-4'>
        <Ionicons name='server' size={32} color={Colors.primary} />
        <View className='ml-4 flex-1'>
          <Text className='text-xl font-semibold' numberOfLines={1}>
            {info?.ServerName ?? t("server_admin.title")}
          </Text>
          {info?.Version && (
            <Text className='text-sm text-neutral-400'>
              {`Jellyfin ${info.Version}`}
            </Text>
          )}
          {(info || unreachable) && (
            <View className='flex flex-row items-center mt-0.5'>
              <View
                className='w-2 h-2 rounded-full mr-1.5'
                style={{
                  backgroundColor: unreachable ? Colors.live : Colors.watched,
                }}
              />
              <Text className='text-sm text-neutral-400'>
                {t(
                  unreachable
                    ? "server_admin.unreachable"
                    : "server_admin.online",
                )}
              </Text>
            </View>
          )}
        </View>
      </View>

      {info?.HasPendingRestart && !unreachable && (
        <ListGroup>
          <ListItem
            icon='alert-circle'
            title={t("server_admin.restart_pending")}
            subtitle={t("server_admin.restart_pending_desc")}
          />
        </ListGroup>
      )}

      <ListGroup title={t("server_admin.activity")}>
        <ListItem
          icon='play-circle'
          title={t("server_admin.active_streams")}
          showArrow
          onPress={() => router.push("/(auth)/(tabs)/(more)/sessions")}
        >
          <Text className='text-[#9899A1]'>{streams}</Text>
        </ListItem>
      </ListGroup>

      <ListGroup title={t("server_admin.task_group")}>
        {scan && <ServerTaskRow task={scan} onToggle={toggleTask} />}
        {otherRunning.map((task) => (
          <ServerTaskRow key={task.Id} task={task} onToggle={toggleTask} />
        ))}
        <ListItem
          icon='time'
          title={t("server_admin.tasks")}
          showArrow
          onPress={() => router.push("/(auth)/(tabs)/(more)/server/tasks")}
        />
      </ListGroup>

      <ListGroup title={t("server_admin.access")}>
        <ListItem
          icon='people'
          title={t("server_admin.users")}
          showArrow
          onPress={() => router.push("/(auth)/(tabs)/(more)/server/users")}
        />
        <ListItem
          icon='phone-portrait'
          title={t("server_admin.devices")}
          showArrow
          onPress={() => router.push("/(auth)/(tabs)/(more)/server/devices")}
        />
      </ListGroup>

      <ListGroup title={t("server_admin.logs_group")}>
        <ListItem
          icon='list'
          title={t("server_admin.activity_log")}
          showArrow
          onPress={() => router.push("/(auth)/(tabs)/(more)/server/activity")}
        />
        <ListItem
          icon='document-text'
          title={t("server_admin.server_logs")}
          showArrow
          onPress={() => router.push("/(auth)/(tabs)/(more)/server/logs")}
        />
      </ListGroup>

      {!!disks?.length && (
        <ListGroup title={t("server_admin.storage")}>
          {disks.map((disk) => (
            <ServerDiskRow key={disk.id} disk={disk} />
          ))}
        </ListGroup>
      )}

      <ListGroup>
        <ListItem
          title={t("server_admin.restart")}
          textColor='red'
          disabled={!info || unreachable}
          onPress={() => confirmPower("restart")}
        />
        <ListItem
          title={t("server_admin.shutdown")}
          textColor='red'
          disabled={!info || unreachable}
          onPress={() => confirmPower("shutdown")}
        />
      </ListGroup>
    </ServerAdminScroll>
  );
};
