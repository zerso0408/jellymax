import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Modal,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  useWindowDimensions,
  View,
} from "react-native";
import { buildItemCards } from "@/components/cards/CardData";
import { Image } from "@/components/common/ServerImage";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { SeasonDropdown } from "@/components/series/SeasonDropdown";
import { Colors, SheetColors } from "@/constants/Colors";
import {
  WEB_PLAYER_EPISODES_MAX_HEIGHT,
  WEB_PLAYER_EPISODES_WIDTH,
} from "@/constants/WebPlayer";
import { runtimeTicksToSeconds } from "@/utils/time";
import { usePlayerEpisodes } from "./hooks/usePlayerEpisodes";

interface Props {
  item: BaseItemDto;
  onClose: () => void;
  onPick: (episode: BaseItemDto) => void;
}

/**
 * The series' episodes in a panel over the bar, while the video plays on: the
 * phones' list takes the whole screen and pauses.
 */
export const WebEpisodePanel: React.FC<Props> = ({ item, onClose, onPick }) => {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const {
    api,
    seasons,
    episodes,
    episodesLoading,
    seasonIndexState,
    selectSeason,
  } = usePlayerEpisodes(item);
  const listRef = useRef<ScrollViewInstance>(null);

  const cards = useMemo(
    () =>
      new Map(
        buildItemCards(episodes ?? [], {
          api,
          kind: "wide",
          useEpisodePoster: true,
        }).map((card) => [card.id, card]),
      ),
    [episodes, api],
  );

  return (
    <Modal transparent visible onRequestClose={onClose}>
      <Pressable
        accessibilityLabel={t("common.close")}
        onPress={onClose}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
      />
      <View
        testID='web-episode-panel'
        style={{
          position: "absolute",
          right: 12,
          bottom: 60,
          width: Math.min(WEB_PLAYER_EPISODES_WIDTH, width - 24),
          height: height * WEB_PLAYER_EPISODES_MAX_HEIGHT,
          backgroundColor: SheetColors.group,
          borderColor: SheetColors.separator,
          borderWidth: 1,
          borderRadius: 14,
          overflow: "hidden",
          boxShadow: "0 16px 40px rgba(0, 0, 0, 0.5)",
        }}
      >
        {seasons && seasons.length > 1 && (
          <View style={{ paddingVertical: 12 }}>
            <SeasonDropdown
              item={item}
              seasons={seasons}
              state={seasonIndexState}
              onSelect={selectSeason}
              variant='tabs'
            />
          </View>
        )}
        {!episodes || episodesLoading ? (
          <View
            style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
          >
            <Loader />
          </View>
        ) : (
          <ScrollView
            ref={listRef}
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 8 }}
          >
            {episodes.map((episode) => (
              <EpisodeRow
                key={episode.Id}
                episode={episode}
                imageUrl={cards.get(episode.Id ?? "")?.imageUrl}
                progress={cards.get(episode.Id ?? "")?.progress}
                playing={episode.Id === item.Id}
                onPlace={(y) =>
                  listRef.current?.scrollTo({ y, animated: false })
                }
                onPress={() => {
                  onClose();
                  if (episode.Id !== item.Id) onPick(episode);
                }}
              />
            ))}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
};

const EpisodeRow: React.FC<{
  episode: BaseItemDto;
  imageUrl?: string | null;
  progress?: number;
  playing: boolean;
  /** Where the playing one stands in the list, to open the list there. */
  onPlace: (y: number) => void;
  onPress: () => void;
}> = ({ episode, imageUrl, progress, playing, onPlace, onPress }) => {
  const [hovered, setHovered] = useState(false);
  const title =
    episode.IndexNumber == null
      ? episode.Name
      : `${episode.IndexNumber}. ${episode.Name ?? ""}`;
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityLabel={title ?? undefined}
      accessibilityState={{ selected: playing }}
      onLayout={
        playing
          ? (event) => onPlace(Math.max(0, event.nativeEvent.layout.y - 8))
          : undefined
      }
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={{
        flexDirection: "row",
        gap: 12,
        padding: 8,
        borderRadius: 10,
        backgroundColor: playing
          ? "rgba(255,255,255,0.14)"
          : hovered
            ? "rgba(255,255,255,0.07)"
            : "transparent",
      }}
    >
      <View
        style={{
          width: 128,
          height: 72,
          borderRadius: 8,
          overflow: "hidden",
          backgroundColor: "#262626",
        }}
      >
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={{ width: "100%", height: "100%" }}
            contentFit='cover'
          />
        ) : null}
        {progress ? (
          <View
            style={{
              position: "absolute",
              left: 0,
              bottom: 0,
              height: 3,
              width: `${progress * 100}%`,
              backgroundColor: Colors.primary,
            }}
          />
        ) : null}
      </View>
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Text numberOfLines={1} className='text-sm font-semibold'>
          {title}
        </Text>
        <Text className='text-xs text-neutral-400'>
          {runtimeTicksToSeconds(episode.RunTimeTicks)}
        </Text>
        {episode.Overview ? (
          <Text numberOfLines={2} className='text-xs text-neutral-400 mt-0.5'>
            {episode.Overview}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
};
