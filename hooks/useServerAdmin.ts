import type { TaskInfo } from "@jellyfin/sdk/lib/generated-client/models";
import { getScheduledTaskApi } from "@jellyfin/sdk/lib/utils/api/scheduled-task-api";
import { getSystemApi } from "@jellyfin/sdk/lib/utils/api/system-api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { useAtomValue } from "jotai";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner-native";
import {
  SERVER_INFO_POLL_MS,
  TASKS_POLL_IDLE_MS,
  TASKS_POLL_RUNNING_MS,
} from "@/constants/ServerAdmin";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { isTaskActive, serverDisks } from "@/utils/jellyfin/serverAdmin";
import { writeErrorLog } from "@/utils/log";

/**
 * The api for an administrator on the page in front, else null. The server
 * refuses these requests to anyone else, and a page under another one has no
 * reader for its polls.
 */
export const useAdminApi = () => {
  const api = useAtomValue(apiAtom);
  const isAdmin = !!useAtomValue(userAtom)?.Policy?.IsAdministrator;
  const isFocused = useIsFocused();
  return { api, isAdmin, enabled: !!api && isAdmin && isFocused };
};

/** The server's name, version and whether it waits for a restart. */
export const useServerInfo = () => {
  const { api, enabled } = useAdminApi();
  return useQuery({
    queryKey: ["server-admin", "info", api?.basePath],
    queryFn: async () => (await getSystemApi(api!).getSystemInfo()).data,
    enabled,
    refetchInterval: SERVER_INFO_POLL_MS,
    // The next poll is the retry, and the page says at once that the server
    // does not answer.
    retry: false,
    gcTime: 0,
  });
};

/** The server's disks; none on a server before 10.11, which cannot tell. */
export const useServerDisks = () => {
  const { api, enabled } = useAdminApi();
  return useQuery({
    queryKey: ["server-admin", "disks", api?.basePath],
    queryFn: async () =>
      serverDisks((await getSystemApi(api!).getSystemStorage()).data),
    enabled,
    retry: false,
    gcTime: 0,
  });
};

/** The scheduled tasks, polled faster while one runs. */
export const useServerTasks = () => {
  const { api, enabled } = useAdminApi();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["server-admin", "tasks", api?.basePath],
    queryFn: async () => {
      const { data } = await getScheduledTaskApi(api!).getTasks({
        isHidden: false,
      });
      // A reverse proxy can answer with an HTML page, which axios passes on.
      return Array.isArray(data) ? data : [];
    },
    enabled,
    refetchInterval: ({ state }) =>
      state.data?.some(isTaskActive)
        ? TASKS_POLL_RUNNING_MS
        : TASKS_POLL_IDLE_MS,
    gcTime: 0,
  });

  /** Starts an idle task, stops a running one. */
  const toggleTask = useCallback(
    async (task: TaskInfo) => {
      if (!api || !task.Id) return;
      const tasks = getScheduledTaskApi(api);
      try {
        if (isTaskActive(task)) await tasks.stopTask({ taskId: task.Id });
        else await tasks.startTask({ taskId: task.Id });
      } catch (error) {
        writeErrorLog("Starting or stopping a server task failed", error);
        toast.error(t("server_admin.task_failed"));
      }
      await queryClient.invalidateQueries({
        queryKey: ["server-admin", "tasks"],
      });
    },
    [api, queryClient, t],
  );

  return { ...query, toggleTask };
};

/** Restarts the server or shuts it down. The caller asks first. */
export const useServerPower = () => {
  const { api, isAdmin } = useAdminApi();
  const { t } = useTranslation();

  return useCallback(
    async (action: "restart" | "shutdown") => {
      if (!api || !isAdmin) return;
      const system = getSystemApi(api);
      try {
        if (action === "restart") {
          await system.restartApplication();
          toast.success(t("server_admin.restarting"));
        } else {
          await system.shutdownApplication();
          toast.success(t("server_admin.shutting_down"));
        }
      } catch (error) {
        writeErrorLog(`Server ${action} failed`, error);
        toast.error(t("server_admin.power_failed"));
      }
    },
    [api, isAdmin, t],
  );
};
