import { Stack, useIsFocused } from "expo-router";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { RemoteNowPlaying } from "@/components/remote/RemoteNowPlaying";
import { RemoteTitlePicker } from "@/components/remote/RemoteTitlePicker";
import { ServerAdminScroll } from "@/components/server-admin/ServerAdminScroll";
import { ServerListState } from "@/components/server-admin/ServerListState";
import { useRemoteSessions } from "@/hooks/useRemoteSessions";

/** The remote for one device: what it plays, and what to play instead. */
export const RemoteControlPage: React.FC<{ sessionId: string }> = ({
  sessionId,
}) => {
  const { t } = useTranslation();
  const { data: sessions, isError } = useRemoteSessions(useIsFocused());
  const session = sessions?.find(({ Id }) => Id === sessionId);

  if (!session)
    return (
      <ServerAdminScroll>
        <ServerListState
          message={
            sessions
              ? t("remote.device_gone")
              : isError
                ? t("remote.devices_unavailable")
                : undefined
          }
        />
      </ServerAdminScroll>
    );

  return (
    <ServerAdminScroll>
      <Stack.Screen options={{ title: session.DeviceName ?? "" }} />
      {session.NowPlayingItem ? (
        // Another title starts from its own position, not the last one's.
        <RemoteNowPlaying key={session.NowPlayingItem.Id} session={session} />
      ) : (
        <Text className='text-center text-neutral-500 my-6'>
          {t("remote.nothing_playing")}
        </Text>
      )}
      <View className='mt-4'>
        <RemoteTitlePicker session={session} />
      </View>
    </ServerAdminScroll>
  );
};
