import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client";
import { type FC, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { SyncPlayPlayerButton } from "@/components/syncplay/SyncPlayPlayerButton";
import { useSettings } from "@/utils/atoms/settings";
import { isFullscreen, toggleFullscreen } from "@/utils/desktop/fullscreen";
import { isTauri } from "@/utils/desktop/tauri";
import { formatTimeString } from "@/utils/time";
import DropdownView, { type PlayerMenuSection } from "./dropdown/DropdownView";
import { finishTime } from "./TimeDisplay";
import type { PlaybackSpeedScope } from "./utils/playback-speed-settings";
import { WebBarButton, WebBarIcon } from "./WebBarButton";
import { WebEpisodePanel } from "./WebEpisodePanel";
import { WebVolumeControl } from "./WebVolumeControl";

/** While the player waits: the bar's buttons stay, so this stands alone. */
export const WebBufferingIndicator = () => (
  <View
    pointerEvents='none'
    style={{
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    <Loader size='large' />
  </View>
);

// The desktop app's video is mpv's, which has no window of its own to give.
const canPictureInPicture = () =>
  !isTauri() && document.pictureInPictureEnabled === true;

const useFullscreenState = () => {
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const read = () => void isFullscreen().then(setFullscreen);
    read();
    // The desktop app fills the screen with its window, which only resizes.
    window.addEventListener("resize", read);
    document.addEventListener("fullscreenchange", read);
    return () => {
      window.removeEventListener("resize", read);
      document.removeEventListener("fullscreenchange", read);
    };
  }, []);
  return fullscreen;
};

interface Props {
  item: BaseItemDto;
  isPlaying: boolean;
  togglePlay: () => void;
  currentTime: number;
  durationMs: number;
  remainingTime: number;
  onSkipBackward: () => void;
  onSkipForward: () => void;
  /** Absent where there is nothing to go to. */
  onPreviousItem?: () => void;
  onNextItem?: () => void;
  onPreviousChapter?: () => void;
  onNextChapter?: () => void;
  /** Absent on a title without chapters. */
  onOpenChapters?: () => void;
  onPickEpisode: (episode: BaseItemDto) => void;
  inGroup: boolean;
  startPictureInPicture?: () => Promise<void>;
  isZoomedToFill: boolean;
  onZoomToggle?: () => void;
  playbackSpeed: number;
  setPlaybackSpeed?: (speed: number, scope: PlaybackSpeedScope) => void;
  subtitleDelay: number;
  onSubtitleDelayChange?: (seconds: number) => void;
  showTechnicalInfo: boolean;
  onToggleTechnicalInfo?: () => void;
}

/**
 * The player's buttons in a browser and the desktop app, in one row under the
 * timeline as desktop players have them, rather than over the picture.
 */
export const WebControlBar: FC<Props> = ({
  item,
  isPlaying,
  togglePlay,
  currentTime,
  durationMs,
  remainingTime,
  onSkipBackward,
  onSkipForward,
  onPreviousItem,
  onNextItem,
  onPreviousChapter,
  onNextChapter,
  onOpenChapters,
  onPickEpisode,
  inGroup,
  startPictureInPicture,
  isZoomedToFill,
  onZoomToggle,
  playbackSpeed,
  setPlaybackSpeed,
  subtitleDelay,
  onSubtitleDelayChange,
  showTechnicalInfo,
  onToggleTechnicalInfo,
}) => {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const fullscreen = useFullscreenState();
  const [episodesOpen, setEpisodesOpen] = useState(false);

  const menu = (
    section: PlayerMenuSection,
    icon: React.ComponentProps<typeof WebBarIcon>["icon"],
    label: string,
  ) => (
    <DropdownView
      section={section}
      accessibilityLabel={label}
      trigger={<WebBarIcon icon={icon} label={label} />}
      isZoomedToFill={isZoomedToFill}
      onZoomToggle={onZoomToggle}
      playbackSpeed={playbackSpeed}
      setPlaybackSpeed={setPlaybackSpeed}
      subtitleDelay={subtitleDelay}
      onSubtitleDelayChange={onSubtitleDelayChange}
      showTechnicalInfo={showTechnicalInfo}
      onToggleTechnicalInfo={onToggleTechnicalInfo}
    />
  );

  return (
    <View
      testID='web-control-bar'
      style={{
        flexDirection: "row",
        // A narrow window takes a second row rather than cutting buttons off.
        flexWrap: "wrap",
        alignItems: "center",
        marginTop: 8,
      }}
    >
      <WebBarButton
        icon={isPlaying ? "pause" : "play-arrow"}
        size={34}
        label={isPlaying ? t("music.pause") : t("music.play")}
        onPress={togglePlay}
      />
      {(onPreviousItem || onNextItem) && (
        <WebBarButton
          icon='skip-previous'
          label={t("remote.previous")}
          onPress={onPreviousItem}
        />
      )}
      <WebBarButton
        icon='refresh'
        mirrored
        size={30}
        count={settings.rewindSkipTime}
        label={t("remote.back_seconds", { seconds: settings.rewindSkipTime })}
        onPress={onSkipBackward}
      />
      <WebBarButton
        icon='refresh'
        size={30}
        count={settings.forwardSkipTime}
        label={t("remote.forward_seconds", {
          seconds: settings.forwardSkipTime,
        })}
        onPress={onSkipForward}
      />
      {(onPreviousItem || onNextItem) && (
        <WebBarButton
          icon='skip-next'
          label={t("remote.next")}
          onPress={onNextItem}
        />
      )}
      <WebVolumeControl />
      <Text className='text-sm text-neutral-200'>
        {`${formatTimeString(currentTime, "ms")} / ${formatTimeString(durationMs, "ms")}`}
      </Text>
      <Text className='text-xs text-neutral-400 ml-3'>
        {t("player.ends_at", { time: finishTime(remainingTime) })}
      </Text>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          marginLeft: "auto",
        }}
      >
        {onOpenChapters && (
          <>
            <WebBarButton
              icon='fast-rewind'
              label={t("audiobooks.previous_chapter")}
              onPress={onPreviousChapter}
            />
            <WebBarButton
              icon='bookmarks'
              size={22}
              label={t("chapters.title")}
              onPress={onOpenChapters}
            />
            <WebBarButton
              icon='fast-forward'
              label={t("audiobooks.next_chapter")}
              onPress={onNextChapter}
            />
          </>
        )}
        {inGroup && <SyncPlayPlayerButton />}
        {item.Type === "Episode" && (
          <WebBarButton
            testID='web-player-episodes'
            icon='video-library'
            size={24}
            label={t("common.episodes")}
            onPress={() => setEpisodesOpen(true)}
          />
        )}
        {menu("quality", "high-quality", t("player.menu.quality"))}
        {menu("audio", "audiotrack", t("player.menu.audio"))}
        {menu("subtitles", "subtitles", t("player.menu.subtitles"))}
        {menu("more", "more-horiz", t("player.menu.playback_options"))}
        {startPictureInPicture && canPictureInPicture() && (
          <WebBarButton
            icon='picture-in-picture-alt'
            size={24}
            label={t("player.picture_in_picture")}
            onPress={() => void startPictureInPicture()}
          />
        )}
        <WebBarButton
          icon={fullscreen ? "fullscreen-exit" : "fullscreen"}
          size={30}
          label={
            fullscreen ? t("player.exit_fullscreen") : t("player.fullscreen")
          }
          onPress={() => void toggleFullscreen()}
        />
      </View>
      {episodesOpen && (
        <WebEpisodePanel
          item={item}
          onClose={() => setEpisodesOpen(false)}
          onPick={onPickEpisode}
        />
      )}
    </View>
  );
};
