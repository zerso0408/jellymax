import { useTranslation } from "react-i18next";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { ServerAdminScroll } from "@/components/server-admin/ServerAdminScroll";
import { ServerListState } from "@/components/server-admin/ServerListState";
import useRouter from "@/hooks/useAppRouter";
import { useServerLogFiles } from "@/hooks/useServerLogs";
import { formatServerDate } from "@/utils/jellyfin/serverAdmin";

/** The server's log files; a tap opens one. */
export const ServerLogsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { data: files, isError } = useServerLogFiles();

  if (!files?.length)
    return (
      <ServerAdminScroll>
        <ServerListState
          message={
            files
              ? t("server_admin.no_logs")
              : isError
                ? t("server_admin.logs_unavailable")
                : undefined
          }
        />
      </ServerAdminScroll>
    );

  return (
    <ServerAdminScroll>
      <ListGroup>
        {files.map((file) => (
          <ListItem
            key={file.Name}
            title={file.Name}
            subtitle={[
              file.DateModified &&
                formatServerDate(file.DateModified, i18n.language),
              (file.Size ?? 0).bytesToReadable(1),
            ]
              .filter(Boolean)
              .join(" · ")}
            showArrow
            onPress={() =>
              router.push({
                pathname: "/(auth)/(tabs)/(more)/server/logs/[name]",
                params: { name: file.Name },
              })
            }
          />
        ))}
      </ListGroup>
    </ServerAdminScroll>
  );
};
