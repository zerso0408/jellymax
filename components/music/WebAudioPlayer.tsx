import { Ionicons } from "@expo/vector-icons";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Platform,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { Text } from "@/components/common/Text";
import { CoverBackdrop } from "@/components/music/CoverBackdrop";
import { WebBarButton } from "@/components/video-player/controls/WebBarButton";
import { WebVolumeControl } from "@/components/video-player/controls/WebVolumeControl";
import {
  WEB_AUDIO_MAX_WIDTH,
  WEB_AUDIO_ONE_ROW_BAR_MIN_WINDOW,
  WEB_PLAYER_COVER_MAX,
  WEB_PLAYER_COVER_TEXT_HEIGHT,
  WEB_PLAYER_PANEL_MAX_WIDTH,
} from "@/constants/WebAudioPlayers";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";

const PAGE_PADDING = 32;
const PAGE_BACKGROUND = "#0b0b0b";

export interface WebAudioPlayerProps {
  onClose: () => void;
  /** Ends playback and closes; closing alone leaves the mini player. */
  onStop: () => void;
  /** Kept clear at the top right for the desktop app's window buttons. */
  chromeRight: number;
  backdropUri: string | null | undefined;
  renderCover: (size: number) => ReactNode;
  title: string;
  subtitle?: string | null;
  detail?: string | null;
  stats: ReactNode;
  /** Beside the cover: the chapters, the queue. */
  panel: ReactNode;
  /** Over the timeline: the chapter playing. */
  caption?: string;
  timeline: ReactNode;
  transport: ReactNode;
  /** At the bar's start. */
  extras: ReactNode;
}

/**
 * The music and the audiobook player in a browser or desktop window, and on an
 * iPad: the cover on the left, a list beside it, and every control in one bar
 * at the bottom, where it stays whatever the window's height.
 */
export const WebAudioPlayer: React.FC<WebAudioPlayerProps> = ({
  onClose,
  onStop,
  chromeRight,
  backdropUri,
  renderCover,
  title,
  subtitle,
  detail,
  stats,
  panel,
  caption,
  timeline,
  transport,
  extras,
}) => {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  // A browser window has no safe area; the iPad's full screen has the
  // status bar above and the home indicator below.
  const insets = useSafeAreaInsets();
  const oneRow = width >= WEB_AUDIO_ONE_ROW_BAR_MIN_WINDOW;
  const volumeAndStop = (
    <>
      {Platform.OS === "web" ? <WebVolumeControl /> : <DeviceVolume />}
      <WebBarButton
        testID='web-audio-stop'
        icon='stop'
        label={t("common.stop")}
        onPress={onStop}
      />
    </>
  );
  // The room the cover has depends on the bar under it, so it is measured.
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const coverSize = Math.max(
    120,
    Math.min(
      WEB_PLAYER_COVER_MAX,
      room.width,
      room.height - WEB_PLAYER_COVER_TEXT_HEIGHT,
    ),
  );

  return (
    <View style={{ flex: 1, backgroundColor: PAGE_BACKGROUND }}>
      <CoverBackdrop uri={backdropUri} fadeTo={PAGE_BACKGROUND} />

      <View
        className='flex-row items-center px-4'
        style={{ height: 52, marginTop: insets.top, marginRight: chromeRight }}
      >
        <TouchableOpacity
          onPress={onClose}
          className='p-2'
          accessibilityRole='button'
          accessibilityLabel={t("common.close")}
        >
          <Ionicons name='chevron-down' size={26} color='white' />
        </TouchableOpacity>
      </View>

      <View
        className='flex-1 flex-row self-center'
        style={{
          width: Math.min(width, WEB_AUDIO_MAX_WIDTH),
          paddingHorizontal: PAGE_PADDING,
          paddingBottom: 20,
          gap: 40,
          minHeight: 0,
        }}
      >
        <View
          testID='web-audio-cover-column'
          className='flex-1 items-center justify-center'
          style={{ minWidth: 0 }}
          onLayout={(event) => {
            const { width: w, height: h } = event.nativeEvent.layout;
            setRoom({ width: w, height: h });
          }}
        >
          {room.width > 0 && (
            <>
              <View style={{ boxShadow: "0 16px 48px rgba(0,0,0,0.6)" }}>
                {renderCover(coverSize)}
              </View>
              <Text
                numberOfLines={2}
                className='text-white text-2xl font-bold text-center mt-6'
              >
                {title}
              </Text>
              {!!subtitle && (
                <Text
                  numberOfLines={1}
                  className='text-neutral-300 text-base text-center mt-1'
                >
                  {subtitle}
                </Text>
              )}
              {!!detail && (
                <Text
                  numberOfLines={1}
                  className='text-neutral-400 text-sm text-center mt-1'
                >
                  {detail}
                </Text>
              )}
              {stats}
            </>
          )}
        </View>

        <View
          className='rounded-2xl overflow-hidden'
          style={{
            width: "46%",
            maxWidth: WEB_PLAYER_PANEL_MAX_WIDTH,
            backgroundColor: "rgba(0,0,0,0.35)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.08)",
          }}
        >
          {panel}
        </View>
      </View>

      <View
        style={{
          borderTopWidth: 1,
          borderColor: "rgba(255,255,255,0.08)",
          backgroundColor: "rgba(0,0,0,0.35)",
        }}
      >
        <View
          className='self-center'
          style={{
            width: Math.min(width, WEB_AUDIO_MAX_WIDTH),
            paddingHorizontal: PAGE_PADDING,
            paddingTop: 14,
            paddingBottom: 14 + insets.bottom,
          }}
        >
          {!!caption && (
            <Text
              numberOfLines={1}
              className='text-neutral-300 text-sm text-center mb-2'
            >
              {caption}
            </Text>
          )}
          {timeline}
          {oneRow ? (
            <View className='flex-row items-center mt-2'>
              <View className='flex-1 flex-row items-center' style={{ gap: 8 }}>
                {extras}
              </View>
              {transport}
              <View className='flex-1 flex-row items-center justify-end'>
                {volumeAndStop}
              </View>
            </View>
          ) : (
            <>
              <View className='flex-row items-center justify-center mt-2'>
                {transport}
              </View>
              <View
                testID='web-audio-second-row'
                className='flex-row items-center justify-between mt-1'
              >
                <View className='flex-row items-center' style={{ gap: 8 }}>
                  {extras}
                </View>
                <View className='flex-row items-center'>{volumeAndStop}</View>
              </View>
            </>
          )}
        </View>
      </View>
    </View>
  );
};

// Loaded only on a device: through the output button it reaches the Cast and
// download modules, which a browser has none of.
const DeviceVolume = () => {
  const { DeviceVolumeControl } =
    require("@/components/music/DeviceVolumeControl") as typeof import("@/components/music/DeviceVolumeControl");
  return <DeviceVolumeControl />;
};

/** The slider between the time played and the time left. */
export const WebAudioTimeline: React.FC<{
  played: string;
  left: string;
  children: ReactNode;
}> = ({ played, left, children }) => (
  <View className='flex-row items-center' style={{ gap: 12 }}>
    <Text className='text-neutral-400 text-xs text-right' style={{ width: 52 }}>
      {played}
    </Text>
    <View className='flex-1'>{children}</View>
    <Text className='text-neutral-400 text-xs' style={{ width: 52 }}>
      {left}
    </Text>
  </View>
);
