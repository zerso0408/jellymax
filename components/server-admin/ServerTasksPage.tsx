import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ListGroup } from "@/components/list/ListGroup";
import { ServerAdminScroll } from "@/components/server-admin/ServerAdminScroll";
import { ServerListState } from "@/components/server-admin/ServerListState";
import { ServerTaskRow } from "@/components/server-admin/ServerTaskRow";
import { useServerTasks } from "@/hooks/useServerAdmin";
import { groupTasksByCategory } from "@/utils/jellyfin/serverAdmin";

/** Every scheduled task of the server, under the server's categories. */
export const ServerTasksPage: React.FC = () => {
  const { t } = useTranslation();
  const { data: tasks, isError, toggleTask } = useServerTasks();
  const groups = useMemo(() => groupTasksByCategory(tasks ?? []), [tasks]);

  return (
    <ServerAdminScroll>
      {!tasks && (
        <ServerListState
          message={isError ? t("server_admin.tasks_unavailable") : undefined}
        />
      )}
      {groups.map(({ category, tasks }) => (
        <ListGroup key={category} title={category}>
          {tasks.map((task) => (
            <ServerTaskRow key={task.Id} task={task} onToggle={toggleTask} />
          ))}
        </ListGroup>
      ))}
    </ServerAdminScroll>
  );
};
