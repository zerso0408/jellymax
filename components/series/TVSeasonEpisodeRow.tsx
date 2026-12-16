import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtomValue } from "jotai";
import React, { useMemo } from "react";
import { Animated, Pressable, View } from "react-native";
import { ProgressBar } from "@/components/common/ProgressBar";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { useTVFocusAnimation } from "@/components/tv/hooks/useTVFocusAnimation";
import { TVPosterPill } from "@/components/tv/TVPosterPill";
import { WatchedIndicator } from "@/components/WatchedIndicator";
import { TV_FOCUS_RING, TV_SKELETON } from "@/constants/Colors";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { apiAtom } from "@/providers/JellyfinProvider";
import { resolveItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { scaleSize } from "@/utils/scaleSize";
import { runtimeTicksToMinutes } from "@/utils/time";

const THUMB_WIDTH = scaleSize(360);
const THUMB_HEIGHT = THUMB_WIDTH * (9 / 16);

interface TVSeasonEpisodeRowProps {
  episode: BaseItemDto;
  onPress: (episode: BaseItemDto) => void;
  onLongPress?: (episode: BaseItemDto) => void;
  /** Set for an episode without a file: it says so instead of a runtime. */
  unavailableLabel?: string | null;
}

/**
 * One episode on a TV season page: its still, with the watched check and the
 * progress, then its number and name, runtime and overview, a line each, so a
 * season reads top to bottom like the Apple TV app's.
 */
export const TVSeasonEpisodeRow: React.FC<TVSeasonEpisodeRowProps> = ({
  episode,
  onPress,
  onLongPress,
  unavailableLabel,
}) => {
  const api = useAtomValue(apiAtom);
  const typography = useScaledTVTypography();
  const { focused, handleFocus, handleBlur, animatedStyle } =
    useTVFocusAnimation({ scaleAmount: 1.02 });

  const imageUrl = useMemo(
    () =>
      resolveItemImageUrl(api, episode, "wide", {
        width: THUMB_WIDTH,
        height: THUMB_HEIGHT,
        preferEpisodeImage: true,
      })?.url ?? null,
    [api, episode],
  );

  const title =
    episode.IndexNumber != null
      ? `${episode.IndexNumber}. ${episode.Name ?? ""}`
      : (episode.Name ?? "");
  const runtime = episode.RunTimeTicks
    ? runtimeTicksToMinutes(episode.RunTimeTicks)
    : null;

  return (
    <Pressable
      testID='tv-season-episode-row'
      accessibilityRole='button'
      accessibilityLabel={title}
      onPress={() => onPress(episode)}
      onLongPress={onLongPress ? () => onLongPress(episode) : undefined}
      onFocus={handleFocus}
      onBlur={handleBlur}
    >
      <Animated.View
        style={[
          animatedStyle,
          {
            flexDirection: "row",
            alignItems: "center",
            padding: scaleSize(16),
            borderRadius: scaleSize(20),
            borderWidth: scaleSize(3),
            borderColor: focused ? TV_FOCUS_RING : "transparent",
            backgroundColor: focused
              ? "rgba(255,255,255,0.12)"
              : "rgba(255,255,255,0.04)",
          },
        ]}
      >
        <View
          style={{
            width: THUMB_WIDTH,
            height: THUMB_HEIGHT,
            borderRadius: scaleSize(12),
            overflow: "hidden",
            backgroundColor: TV_SKELETON,
          }}
        >
          {imageUrl && (
            <Image
              source={{ uri: imageUrl }}
              style={{ width: "100%", height: "100%" }}
              contentFit='cover'
            />
          )}
          <WatchedIndicator item={episode} />
          <ProgressBar item={episode} />
          {unavailableLabel && <TVPosterPill label={unavailableLabel} />}
        </View>

        <View style={{ flex: 1, marginLeft: scaleSize(28) }}>
          <Text
            numberOfLines={1}
            style={{
              fontSize: typography.callout,
              fontWeight: "600",
              color: "#FFFFFF",
            }}
          >
            {title}
          </Text>
          {runtime && (
            <Text
              style={{
                fontSize: typography.callout * 0.8,
                color: "rgba(255,255,255,0.6)",
                marginTop: scaleSize(4),
              }}
            >
              {runtime}
            </Text>
          )}
          {!!episode.Overview && (
            <Text
              numberOfLines={2}
              style={{
                fontSize: typography.callout * 0.85,
                color: "rgba(255,255,255,0.75)",
                marginTop: scaleSize(10),
                lineHeight: typography.callout * 1.15,
              }}
            >
              {episode.Overview}
            </Text>
          )}
        </View>
      </Animated.View>
    </Pressable>
  );
};
