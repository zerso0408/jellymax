import { Ionicons } from "@expo/vector-icons";
import {
  GeneralCommandType,
  type MediaStream,
  type SessionInfoDto,
} from "@jellyfin/sdk/lib/generated-client/models";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { Slider } from "react-native-awesome-slider";
import { useSharedValue } from "react-native-reanimated";
import { GlassSurface, hasLiquidGlass } from "@/components/common/GlassSurface";
import { ItemImage } from "@/components/common/ItemImage";
import { Text } from "@/components/common/Text";
import { PlatformDropdown } from "@/components/PlatformDropdown";
import { Colors } from "@/constants/Colors";
import { useRemoteCommands } from "@/hooks/useRemoteSessions";
import { useSettings } from "@/utils/atoms/settings";
import { sessionSupportsCommand } from "@/utils/jellyfin/playbackModes";
import {
  nextRemotePosition,
  type RemotePosition,
  remotePositionTicks,
  remoteTitleLines,
} from "@/utils/jellyfin/remoteSessions";
import { formatTimeString, secondsToTicks } from "@/utils/time";

/** The poster on the remote, in points. */
const POSTER_WIDTH = 150;
const POSTER_HEIGHT = 225;
/** The pill holding volume, tracks and stop on Liquid Glass. */
const SECONDARY_BAR_HEIGHT = 52;

/**
 * Volume, tracks and stop, in a glass pill on Liquid Glass as on the
 * sessions page: loose under the transport they read as stray icons.
 */
const SecondaryControls: React.FC<{ children: React.ReactNode }> = ({
  children,
}) =>
  hasLiquidGlass ? (
    <GlassSurface
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        height: SECONDARY_BAR_HEIGHT,
        borderRadius: SECONDARY_BAR_HEIGHT / 2,
        paddingHorizontal: 8,
        marginTop: 8,
      }}
    >
      {children}
    </GlassSurface>
  ) : (
    <View className='flex flex-row items-center justify-center'>
      {children}
    </View>
  );

interface ControlProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  size?: number;
  color?: string;
  onPress: () => void;
}

const Control: React.FC<ControlProps> = ({
  icon,
  label,
  size = 28,
  color = "white",
  onPress,
}) => (
  <TouchableOpacity
    accessibilityRole='button'
    accessibilityLabel={label}
    onPress={onPress}
    className='p-3 items-center justify-center'
  >
    <Ionicons name={icon} size={size} color={color} />
  </TouchableOpacity>
);

/** The position counted on between two reports, and a way to set it at once. */
const useRemotePosition = (session: SessionInfoDto) => {
  const [position, setPosition] = useState<RemotePosition>(() =>
    nextRemotePosition(null, session, Date.now()),
  );
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setNow(Date.now());
    setPosition((previous) =>
      nextRemotePosition(previous, session, Date.now()),
    );
  }, [session]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return {
    ticks: remotePositionTicks(
      position,
      Math.max(now, position.at),
      session.NowPlayingItem?.RunTimeTicks,
    ),
    jumpTo: (ticks: number) =>
      setPosition((previous) => ({ ...previous, ticks, at: Date.now() })),
  };
};

/** What a device plays, and the buttons for it. */
export const RemoteNowPlaying: React.FC<{ session: SessionInfoDto }> = ({
  session,
}) => {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const commands = useRemoteCommands();
  const { ticks, jumpTo } = useRemotePosition(session);
  const [sliding, setSliding] = useState(false);

  const item = session.NowPlayingItem!;
  const runtime = item.RunTimeTicks ?? 0;
  const paused = !!session.PlayState?.IsPaused;
  const canSeek = !!session.PlayState?.CanSeek && runtime > 0;
  const { title, subtitle } = remoteTitleLines(item);

  const progress = useSharedValue(0);
  const minimum = useSharedValue(0);
  const maximum = useSharedValue(1);
  useEffect(() => {
    if (!sliding && runtime > 0) progress.set(Math.min(1, ticks / runtime));
  }, [progress, sliding, ticks, runtime]);

  const seekTo = (target: number) => {
    const inside = Math.max(0, Math.min(target, runtime));
    jumpTo(inside);
    void commands.seek(session, inside);
  };

  const streams = (type: MediaStream["Type"]) =>
    (item.MediaStreams ?? []).filter(
      (stream) => stream.Type === type && stream.Index != null,
    );
  const trackOption = (
    stream: MediaStream,
    current: number | null | undefined,
    pick: (index: number) => void,
  ) => ({
    type: "radio" as const,
    label:
      stream.DisplayTitle ||
      stream.Language ||
      `${t("common.track")} ${stream.Index}`,
    value: stream.Index,
    selected: stream.Index === current,
    onPress: () => pick(stream.Index!),
  });

  const audio = streams("Audio");
  const subtitles = streams("Subtitle");
  const audioIndex = session.PlayState?.AudioStreamIndex;
  const subtitleIndex = session.PlayState?.SubtitleStreamIndex;
  const supports = (command: GeneralCommandType) =>
    sessionSupportsCommand(session, command);
  const showAudio =
    audio.length > 1 && supports(GeneralCommandType.SetAudioStreamIndex);
  const showSubtitles =
    subtitles.length > 0 && supports(GeneralCommandType.SetSubtitleStreamIndex);

  return (
    <View className='items-center'>
      <View
        className='rounded-xl overflow-hidden'
        // Clear of the header's title, which it touched.
        style={{ width: POSTER_WIDTH, height: POSTER_HEIGHT, marginTop: 16 }}
      >
        <ItemImage
          item={item}
          kind='poster'
          width={POSTER_WIDTH}
          height={POSTER_HEIGHT}
          contentFit='cover'
          style={{ width: "100%", height: "100%" }}
        />
      </View>
      <Text numberOfLines={2} className='mt-4 text-xl font-bold text-center'>
        {title}
      </Text>
      {!!subtitle && (
        <Text numberOfLines={2} className='mt-1 text-center text-[#9899A1]'>
          {subtitle}
        </Text>
      )}

      {canSeek && (
        <View className='w-full mt-5'>
          <Slider
            progress={progress}
            minimumValue={minimum}
            maximumValue={maximum}
            onSlidingStart={() => setSliding(true)}
            onSlidingComplete={(value) => {
              setSliding(false);
              seekTo(value * runtime);
            }}
            renderBubble={() => null}
            renderMark={() => null}
            thumbWidth={16}
            sliderHeight={4}
            theme={{
              minimumTrackTintColor: Colors.primary,
              maximumTrackTintColor: "#3D3C40",
            }}
          />
          <View className='flex flex-row justify-between mt-3'>
            <Text className='text-xs text-[#9899A1]'>
              {formatTimeString(ticks, "tick")}
            </Text>
            <Text className='text-xs text-[#9899A1]'>
              {`-${formatTimeString(runtime - ticks, "tick")}`}
            </Text>
          </View>
        </View>
      )}

      <View className='flex flex-row items-center justify-center mt-2'>
        <Control
          icon='play-skip-back'
          label={t("remote.previous")}
          onPress={() => void commands.previous(session)}
        />
        {canSeek && (
          <Control
            icon='play-back'
            label={t("remote.back_seconds", {
              seconds: settings.rewindSkipTime,
            })}
            onPress={() =>
              seekTo(ticks - secondsToTicks(settings.rewindSkipTime))
            }
          />
        )}
        <Control
          icon={paused ? "play-circle" : "pause-circle"}
          label={paused ? t("common.play") : t("remote.pause")}
          size={64}
          onPress={() => void commands.setPaused(session, !paused)}
        />
        {canSeek && (
          <Control
            icon='play-forward'
            label={t("remote.forward_seconds", {
              seconds: settings.forwardSkipTime,
            })}
            onPress={() =>
              seekTo(ticks + secondsToTicks(settings.forwardSkipTime))
            }
          />
        )}
        <Control
          icon='play-skip-forward'
          label={t("remote.next")}
          onPress={() => void commands.next(session)}
        />
      </View>

      <SecondaryControls>
        {supports(GeneralCommandType.VolumeDown) && (
          <Control
            icon='volume-low'
            label={t("remote.volume_down")}
            size={24}
            onPress={() => void commands.volumeDown(session)}
          />
        )}
        {supports(GeneralCommandType.ToggleMute) && (
          <Control
            icon='volume-mute'
            label={t("remote.mute")}
            size={24}
            color={session.PlayState?.IsMuted ? Colors.primary : "white"}
            onPress={() => void commands.toggleMute(session)}
          />
        )}
        {supports(GeneralCommandType.VolumeUp) && (
          <Control
            icon='volume-high'
            label={t("remote.volume_up")}
            size={24}
            onPress={() => void commands.volumeUp(session)}
          />
        )}
        {showAudio && (
          <PlatformDropdown
            title={t("common.audio")}
            accessibilityLabel={t("common.audio")}
            groups={[
              {
                options: audio.map((stream) =>
                  trackOption(
                    stream,
                    audioIndex,
                    (index) => void commands.setAudio(session, index),
                  ),
                ),
              },
            ]}
            trigger={
              <View className='p-3'>
                <Ionicons name='musical-notes' size={24} color='white' />
              </View>
            }
          />
        )}
        {showSubtitles && (
          <PlatformDropdown
            title={t("common.subtitle")}
            accessibilityLabel={t("common.subtitle")}
            groups={[
              {
                options: [
                  {
                    type: "radio",
                    label: t("common.none"),
                    value: -1,
                    selected: (subtitleIndex ?? -1) < 0,
                    onPress: () => void commands.setSubtitle(session, -1),
                  },
                  ...subtitles.map((stream) =>
                    trackOption(
                      stream,
                      subtitleIndex,
                      (index) => void commands.setSubtitle(session, index),
                    ),
                  ),
                ],
              },
            ]}
            trigger={
              <View className='p-3'>
                <Ionicons name='chatbox-ellipses' size={24} color='white' />
              </View>
            }
          />
        )}
        <Control
          icon='stop'
          label={t("common.stop")}
          size={24}
          onPress={() => void commands.stop(session)}
        />
      </SecondaryControls>
    </View>
  );
};
