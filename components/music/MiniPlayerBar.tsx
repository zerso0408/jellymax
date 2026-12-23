import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useAtom } from "jotai";
import React, { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { GlassSurface } from "@/components/common/GlassSurface";
import { Text } from "@/components/common/Text";
import { ArtworkImage } from "@/components/music/ArtworkImage";
import { WebVolumeControl } from "@/components/video-player/controls/WebVolumeControl";
import { DEFAULT_AUDIOBOOK_SKIP_BACK_SECONDS } from "@/constants/Audiobooks";
import { Colors } from "@/constants/Colors";
import {
  WEB_MINI_PLAYER_ARTWORK,
  WEB_MINI_PLAYER_HEIGHT,
  WEB_MINI_PLAYER_MARGIN,
  WEB_MINI_PLAYER_MAX_WIDTH,
  WEB_MINI_PLAYER_VOLUME_MIN_WINDOW,
} from "@/constants/WebAudioPlayers";
import useRouter from "@/hooks/useAppRouter";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import {
  useAudiobookPlayer,
  useAudiobookProgress,
} from "@/providers/AudiobookPlayerProvider";
import { apiAtom } from "@/providers/JellyfinProvider";
import { useMusicPlayer } from "@/providers/MusicPlayerProvider";
import { useSettings } from "@/utils/atoms/settings";
import { authorLine, chapterDisplayTitle } from "@/utils/audiobooks/books";
import { audiobookCoverUrl } from "@/utils/audiobooks/images";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";

const HORIZONTAL_MARGIN = Platform.OS === "android" ? 12 : 20;
const BOTTOM_TAB_HEIGHT = Platform.OS === "android" ? 56 : 52;
const isWeb = Platform.OS === "web";
const BAR_HEIGHT = isWeb
  ? WEB_MINI_PLAYER_HEIGHT
  : Platform.OS === "android"
    ? 58
    : 50;

// Layout points, shared by the box and the image request sized from it.
const ARTWORK_SIZE = isWeb ? WEB_MINI_PLAYER_ARTWORK : 32;

// Gesture thresholds
const VELOCITY_THRESHOLD = 1000;

// Logarithmic slowdown - never stops, just gets progressively slower
const rubberBand = (distance: number, scale: number = 8): number => {
  "worklet";
  const absDistance = Math.abs(distance);
  const sign = distance < 0 ? -1 : 1;
  // Logarithmic: keeps growing but slower and slower
  return sign * scale * Math.log(1 + absDistance / scale);
};

export const MiniPlayerBar: React.FC = () => {
  const [api] = useAtom(apiAtom);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const music = useMusicPlayer();
  const audiobook = useAudiobookPlayer();
  const { chapterIndex, ...bookProgress } = useAudiobookProgress();
  const { width: windowWidth } = useWindowDimensions();
  const { settings } = useSettings();
  const { t } = useTranslation();

  // The bar shows whichever player has something loaded: one book or one
  // queue at a time, since they share the native player. A book wins when
  // both have restored something after a restart.
  const book = audiobook.book;
  const currentTrack = book ? null : music.currentTrack;
  const isPlaying = book ? audiobook.isPlaying : music.isPlaying;
  const isLoading = book ? audiobook.isLoading : music.isLoading;
  const { progress, duration } = music;
  const togglePlayPause = book
    ? audiobook.togglePlayPause
    : music.togglePlayPause;
  const next = book ? audiobook.skipBackward : music.next;
  const stop = book ? audiobook.stop : music.stop;
  const skipBackSeconds =
    settings?.audiobookSkipBackSeconds ?? DEFAULT_AUDIOBOOK_SKIP_BACK_SECONDS;

  // Gesture state
  const translateY = useSharedValue(0);

  const imageUrl = useMemo(
    () =>
      book
        ? audiobookCoverUrl(api, book, 120)
        : getItemImageUrl(api, currentTrack, "album", {
            width: ARTWORK_SIZE,
            height: ARTWORK_SIZE,
          }),
    [api, currentTrack, book],
  );

  const heard = book
    ? bookProgress.position / bookProgress.duration
    : progress / duration;
  const heardShare = Number.isFinite(heard)
    ? Math.min(Math.max(heard, 0), 1)
    : 0;

  const handlePress = useCallback(() => {
    router.push(book ? "/(auth)/audiobook-player" : "/(auth)/now-playing");
  }, [router, book]);

  const handlePlayPause = useCallback(
    (e: any) => {
      e.stopPropagation();
      togglePlayPause();
    },
    [togglePlayPause],
  );

  const handleNext = useCallback(
    (e: any) => {
      e.stopPropagation();
      next();
    },
    [next],
  );

  const handleDismiss = useCallback(() => {
    stop();
  }, [stop]);

  // Pan gesture for swipe up (open modal) and swipe down (dismiss)
  const panGesture = Gesture.Pan()
    .activeOffsetY([-15, 15])
    .onUpdate((event) => {
      // Logarithmic slowdown - keeps moving but progressively slower
      translateY.value = rubberBand(event.translationY, 6);
    })
    .onEnd((event) => {
      const velocity = event.velocityY;
      const currentPosition = translateY.value;

      // Swipe up - open modal (check position OR velocity)
      if (currentPosition < -16 || velocity < -VELOCITY_THRESHOLD) {
        // Slow return animation - won't jank with navigation
        translateY.value = withTiming(0, {
          duration: 600,
          easing: Easing.out(Easing.cubic),
        });
        runOnJS(handlePress)();
        return;
      }
      // Swipe down - stop playback and dismiss (check position OR velocity)
      if (currentPosition > 16 || velocity > VELOCITY_THRESHOLD) {
        // No need to reset - component will unmount
        runOnJS(handleDismiss)();
        return;
      }

      // Only animate back if no action was triggered
      translateY.value = withTiming(0, {
        duration: 200,
        easing: Easing.out(Easing.cubic),
      });
    });

  // Animated styles for the container
  const animatedContainerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  // Animated styles for the inner bar
  const animatedBarStyle = useAnimatedStyle(() => ({
    height: interpolate(
      translateY.value,
      [-50, 0, 50],
      [BAR_HEIGHT + 12, BAR_HEIGHT, BAR_HEIGHT],
      Extrapolation.EXTEND,
    ),
    opacity: interpolate(
      translateY.value,
      [0, 30],
      [1, 0.6],
      Extrapolation.CLAMP,
    ),
  }));

  if (!currentTrack && !book) return null;

  const title = book ? book.title : currentTrack?.Name;
  const chapter = book ? audiobook.chapters[chapterIndex] : undefined;
  const subtitle = book
    ? chapter && audiobook.chapters.length > 1
      ? chapterDisplayTitle(chapter, chapterIndex, (number) =>
          t("chapters.chapter_number", { number }),
        )
      : authorLine(book)
    : currentTrack?.Artists?.join(", ") || currentTrack?.AlbumArtist;

  const content = (
    <>
      {/* Tappable area: Album art + Track info */}
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.7}
        style={styles.tappableArea}
      >
        {/* Album art */}
        <View style={styles.albumArt}>
          {imageUrl ? (
            <ArtworkImage
              source={{ uri: imageUrl }}
              style={styles.albumImage}
              contentFit='cover'
              cachePolicy='memory-disk'
            />
          ) : (
            <View style={styles.albumPlaceholder}>
              <Ionicons
                name={book ? "book" : "musical-note"}
                size={20}
                color='#888'
              />
            </View>
          )}
        </View>

        {/* Track info */}
        <View style={styles.trackInfo}>
          <Text numberOfLines={1} style={styles.trackTitle}>
            {title}
          </Text>
          <Text numberOfLines={1} style={styles.artistName}>
            {subtitle}
          </Text>
        </View>
      </TouchableOpacity>

      {/* Controls */}
      <View style={styles.controls}>
        {isLoading ? (
          <ActivityIndicator size='small' color='white' style={styles.loader} />
        ) : (
          <>
            <TouchableOpacity
              onPress={handlePlayPause}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.controlButton}
              accessibilityRole='button'
              accessibilityLabel={
                book
                  ? t(isPlaying ? "audiobooks.pause" : "audiobooks.play")
                  : t(isPlaying ? "music.pause" : "music.play")
              }
            >
              <Ionicons
                name={isPlaying ? "pause" : "play"}
                size={26}
                color='white'
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleNext}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.controlButton}
              accessibilityRole='button'
              accessibilityLabel={
                book
                  ? t("audiobooks.skip_back_seconds", {
                      seconds: skipBackSeconds,
                    })
                  : t("music.next_track")
              }
            >
              {book ? (
                <MaterialCommunityIcons
                  name={
                    `rewind-${skipBackSeconds}` in
                    MaterialCommunityIcons.glyphMap
                      ? (`rewind-${skipBackSeconds}` as "rewind")
                      : "rewind"
                  }
                  size={24}
                  color='white'
                />
              ) : (
                <Ionicons name='play-forward' size={22} color='white' />
              )}
            </TouchableOpacity>
          </>
        )}
      </View>

      {isWeb && windowWidth >= WEB_MINI_PLAYER_VOLUME_MIN_WINDOW && (
        <WebVolumeControl />
      )}
      {/* Ends playback: a mouse has no swipe down to end it with, and on a
          touch screen the swipe is found by few. */}
      <TouchableOpacity
        testID='mini-player-close'
        onPress={handleDismiss}
        style={styles.controlButton}
        accessibilityRole='button'
        accessibilityLabel={t("common.stop")}
      >
        <Ionicons name='close' size={22} color='#a3a3a3' />
      </TouchableOpacity>
      {isWeb && (
        <View pointerEvents='none' style={styles.webProgress}>
          <View
            style={{
              width: `${heardShare * 100}%`,
              height: "100%",
              backgroundColor: Colors.primary,
            }}
          />
        </View>
      )}
    </>
  );

  const webWidth = Math.min(
    WEB_MINI_PLAYER_MAX_WIDTH,
    windowWidth - WEB_MINI_PLAYER_MARGIN * 2,
  );
  const bar = (
    <Animated.View
      style={[
        styles.container,
        {
          bottom:
            BOTTOM_TAB_HEIGHT +
            insets.bottom +
            (Platform.OS === "android" ? 32 : 4),
        },
        isWeb && {
          left: (windowWidth - webWidth) / 2,
          right: undefined,
          width: webWidth,
          bottom: WEB_MINI_PLAYER_MARGIN,
        },
        animatedContainerStyle,
      ]}
    >
      <Animated.View
        style={[
          styles.touchable,
          isWeb && { borderRadius: 14 },
          animatedBarStyle,
        ]}
      >
        {Platform.OS === "ios" && !Platform.isTV ? (
          <GlassSurface style={styles.blurContainer}>
            <View
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                paddingRight: 10,
                paddingLeft: 20,
              }}
            >
              {content}
            </View>
          </GlassSurface>
        ) : (
          <View style={styles.androidContainer}>{content}</View>
        )}
      </Animated.View>
    </Animated.View>
  );

  // The swipes are a finger's: a mouse has the close button.
  if (isWeb) return bar;
  return <GestureDetector gesture={panGesture}>{bar}</GestureDetector>;
};

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: HORIZONTAL_MARGIN,
    right: HORIZONTAL_MARGIN,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  touchable: {
    borderRadius: 50,
    overflow: "hidden",
  },
  webProgress: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
  },
  blurContainer: {
    flex: 1,
  },
  androidContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "rgba(28, 28, 30, 0.97)",
    borderRadius: 14,
    borderWidth: 0.5,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  tappableArea: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  albumArt: {
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "#333",
  },
  albumImage: {
    width: "100%",
    height: "100%",
  },
  albumPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2a2a2a",
  },
  trackInfo: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
    justifyContent: "center",
  },
  trackTitle: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
  },
  artistName: {
    color: "rgba(255, 255, 255, 0.6)",
    fontSize: 12,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
  },
  controlButton: {
    padding: 8,
  },
  loader: {
    marginHorizontal: 16,
  },
  progressContainer: {
    position: "absolute",
    bottom: 0,
    left: 10,
    right: 10,
    height: 3,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 1.5,
  },
  progressFill: {
    height: "100%",
    backgroundColor: "white",
    borderRadius: 1.5,
  },
});
