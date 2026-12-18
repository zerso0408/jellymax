import { Ionicons } from "@expo/vector-icons";
import type { TaskInfo } from "@jellyfin/sdk/lib/generated-client/models";
import { useTranslation } from "react-i18next";
import {
  type StyleProp,
  TouchableOpacity,
  View,
  type ViewStyle,
} from "react-native";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import { formatServerDate, isTaskActive } from "@/utils/jellyfin/serverAdmin";

interface Props {
  task: TaskInfo;
  onToggle: (task: TaskInfo) => void;
  /** Set by the ListGroup around it: the line under the row. */
  style?: StyleProp<ViewStyle>;
}

/** A scheduled task: how it last ended or how far it is, and start or stop. */
export const ServerTaskRow: React.FC<Props> = ({ task, onToggle, style }) => {
  const { t, i18n } = useTranslation();
  const active = isTaskActive(task);
  const cancelling = task.State === "Cancelling";
  const percent = Math.round(task.CurrentProgressPercentage ?? 0);
  const last = task.LastExecutionResult;
  const failed = last?.Status === "Failed";

  const status = () => {
    if (cancelling) return t("server_admin.task_stopping");
    if (active) return t("server_admin.task_running", { percent });
    if (!last?.EndTimeUtc) return t("server_admin.task_never_run");
    const date = formatServerDate(last.EndTimeUtc, i18n.language);
    return failed
      ? t("server_admin.task_last_failed", { date })
      : t("server_admin.task_last_run", { date });
  };

  return (
    <View
      style={style}
      className='flex flex-row items-center bg-neutral-900 py-2 pl-4 min-h-[42px]'
    >
      <View className='flex-1'>
        <Text>{task.Name}</Text>
        <Text
          className={`text-[12px] mt-0.5 ${failed && !active ? "text-red-600" : "text-[#9899A1]"}`}
        >
          {status()}
        </Text>
        {active && (
          <View className='h-1 mt-1.5 rounded-full bg-neutral-700 overflow-hidden'>
            <View
              className='h-1 rounded-full bg-accent-600'
              style={{ width: `${Math.min(percent, 100)}%` }}
            />
          </View>
        )}
      </View>
      <TouchableOpacity
        accessibilityRole='button'
        accessibilityLabel={t(
          active ? "server_admin.stop_task" : "server_admin.start_task",
          { name: task.Name ?? "" },
        )}
        disabled={cancelling}
        onPress={() => onToggle(task)}
        className={`px-4 py-2 ${cancelling ? "opacity-50" : ""}`}
      >
        <Ionicons
          name={active ? "stop-circle" : "play-circle"}
          size={28}
          color={Colors.primary}
        />
      </TouchableOpacity>
    </View>
  );
};
