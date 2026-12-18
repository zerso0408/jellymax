import { useIsFocused } from "expo-router";
import { useTranslation } from "react-i18next";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { ServerAdminScroll } from "@/components/server-admin/ServerAdminScroll";
import { ServerListState } from "@/components/server-admin/ServerListState";
import useRouter from "@/hooks/useAppRouter";
import { useRemoteSessions } from "@/hooks/useRemoteSessions";
import { remoteTitleLines } from "@/utils/jellyfin/remoteSessions";

/** The devices this phone can control; a tap opens the remote for one. */
export const RemoteDevicesPage: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: sessions, isError } = useRemoteSessions(useIsFocused());

  if (!sessions?.length)
    return (
      <ServerAdminScroll>
        <ServerListState
          message={
            sessions
              ? t("remote.no_devices")
              : isError
                ? t("remote.devices_unavailable")
                : undefined
          }
        />
      </ServerAdminScroll>
    );

  return (
    <ServerAdminScroll>
      <ListGroup>
        {sessions.map((session) => {
          const playing = session.NowPlayingItem;
          return (
            <ListItem
              key={session.Id}
              icon={playing ? "play-circle" : "tv"}
              title={session.DeviceName}
              subtitle={
                playing
                  ? Object.values(remoteTitleLines(playing))
                      .filter(Boolean)
                      .join(" · ")
                  : [session.Client, session.UserName]
                      .filter(Boolean)
                      .join(" · ")
              }
              showArrow
              onPress={() =>
                router.push({
                  pathname: "/(auth)/(tabs)/(more)/remote/[sessionId]",
                  params: { sessionId: session.Id! },
                })
              }
            />
          );
        })}
      </ListGroup>
    </ServerAdminScroll>
  );
};
