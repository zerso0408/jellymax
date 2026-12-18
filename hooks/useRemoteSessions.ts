import {
  type BaseItemDto,
  GeneralCommandType,
  PlayCommand,
  PlaystateCommand,
  type SessionInfoDto,
} from "@jellyfin/sdk/lib/generated-client/models";
import {
  getSessionApi,
  getShowApi,
  getUserDataApi,
} from "@jellyfin/sdk/lib/utils/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner-native";
import {
  REMOTE_COMMAND_REFRESH_MS,
  REMOTE_SESSIONS_POLL_MS,
} from "@/constants/RemoteControl";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { remoteControlSessions } from "@/utils/jellyfin/remoteSessions";
import { writeErrorLog } from "@/utils/log";

const REMOTE_SESSIONS_KEY = "remote-sessions";

/**
 * The devices this user may control, polled while `enabled`. The server picks
 * them: one's own for most, everyone's with the right to control others.
 */
export const useRemoteSessions = (enabled: boolean) => {
  const api = useAtomValue(apiAtom);
  const userId = useAtomValue(userAtom)?.Id;

  return useQuery({
    queryKey: [REMOTE_SESSIONS_KEY, api?.basePath, userId],
    queryFn: async () => {
      const { data } = await getSessionApi(api!).getSessions({
        controllableByUserId: userId,
      });
      // A reverse proxy can answer with a page of its own.
      return remoteControlSessions(
        Array.isArray(data) ? data : [],
        api?.deviceInfo.id,
      );
    },
    enabled: enabled && !!api && !!userId,
    refetchInterval: REMOTE_SESSIONS_POLL_MS,
    // The next poll is the retry, and a cached device may be long gone.
    retry: false,
    gcTime: 0,
  });
};

/** What the phone can tell a device. Each resolves to whether it went out. */
export const useRemoteCommands = () => {
  const api = useAtomValue(apiAtom);
  const userId = useAtomValue(userAtom)?.Id;
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  const send = useCallback(
    async (request: () => Promise<unknown>): Promise<boolean> => {
      try {
        await request();
        setTimeout(
          () =>
            void queryClient.invalidateQueries({
              queryKey: [REMOTE_SESSIONS_KEY],
            }),
          REMOTE_COMMAND_REFRESH_MS,
        );
        return true;
      } catch (error) {
        writeErrorLog("A remote control command failed", error);
        toast.error(t("remote.command_failed"));
        return false;
      }
    },
    [queryClient, t],
  );

  return useMemo(() => {
    const playstate = (
      session: SessionInfoDto,
      command: PlaystateCommand,
      seekPositionTicks?: number,
    ) =>
      send(() =>
        getSessionApi(api!).sendPlaystateCommand({
          sessionId: session.Id!,
          command,
          seekPositionTicks,
        }),
      );

    const general = (
      session: SessionInfoDto,
      name: GeneralCommandType,
      args?: Record<string, string>,
    ) =>
      send(() =>
        getSessionApi(api!).sendFullGeneralCommand({
          sessionId: session.Id!,
          generalCommand: { Name: name, Arguments: args },
        }),
      );

    /**
     * The item to send. The server turns a series into all its episodes from
     * the first one on, so the one to watch next is looked up here.
     */
    const itemToPlay = async (item: BaseItemDto): Promise<BaseItemDto> => {
      if (item.Type !== "Series") return item;
      const { data } = await getShowApi(api!).getNextUp({
        userId,
        seriesId: item.Id,
        limit: 1,
      });
      return data.Items?.[0] ?? item;
    };

    /**
     * Where to resume, asked of the server: the item at hand can be as old as
     * the page it is on. Not every client resumes by itself.
     */
    const resumeTicks = async (item: BaseItemDto) => {
      try {
        const { data } = await getUserDataApi(api!).getItemUserData({
          itemId: item.Id!,
          userId,
        });
        return data.PlaybackPositionTicks || undefined;
      } catch {
        return undefined;
      }
    };

    return {
      setPaused: (session: SessionInfoDto, paused: boolean) =>
        playstate(
          session,
          paused ? PlaystateCommand.Pause : PlaystateCommand.Unpause,
        ),
      seek: (session: SessionInfoDto, ticks: number) =>
        playstate(session, PlaystateCommand.Seek, Math.round(ticks)),
      stop: (session: SessionInfoDto) =>
        playstate(session, PlaystateCommand.Stop),
      next: (session: SessionInfoDto) =>
        playstate(session, PlaystateCommand.NextTrack),
      previous: (session: SessionInfoDto) =>
        playstate(session, PlaystateCommand.PreviousTrack),
      toggleMute: (session: SessionInfoDto) =>
        general(session, GeneralCommandType.ToggleMute),
      volumeUp: (session: SessionInfoDto) =>
        general(session, GeneralCommandType.VolumeUp),
      volumeDown: (session: SessionInfoDto) =>
        general(session, GeneralCommandType.VolumeDown),
      setAudio: (session: SessionInfoDto, index: number) =>
        general(session, GeneralCommandType.SetAudioStreamIndex, {
          Index: String(index),
        }),
      setSubtitle: (session: SessionInfoDto, index: number) =>
        general(session, GeneralCommandType.SetSubtitleStreamIndex, {
          Index: String(index),
        }),
      play: (session: SessionInfoDto, item: BaseItemDto) =>
        send(async () => {
          const target = await itemToPlay(item);
          await getSessionApi(api!).play({
            sessionId: session.Id!,
            itemIds: [target.Id!],
            playCommand: PlayCommand.PlayNow,
            startPositionTicks: await resumeTicks(target),
          });
        }),
    };
  }, [api, userId, send]);
};
