import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useMemo } from "react";
import { TouchableOpacity, View } from "react-native";
import { buildItemCards, type CardData } from "@/components/cards/CardData";
import { CardRow } from "@/components/cards/CardRow";
import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";
import { SeasonDropdown } from "@/components/series/SeasonDropdown";
import { useControlsSafeAreaInsets } from "@/hooks/useControlsSafeAreaInsets";
import { runtimeTicksToSeconds } from "@/utils/time";
import { HEADER_LAYOUT, ICON_SIZES } from "./constants";
import { seasonIndexAtom, usePlayerEpisodes } from "./hooks/usePlayerEpisodes";

type Props = {
  item: BaseItemDto;
  close: () => void;
  goToItem: (item: BaseItemDto) => void;
};

export { seasonIndexAtom };

/**
 * Room under each card for the title, the S:E line, the runtime and up to
 * seven lines of overview. The row reserves it; it cannot measure a slot.
 */
const FOOTER_HEIGHT = 190;

export const EpisodeList: React.FC<Props> = ({ item, close, goToItem }) => {
  const insets = useControlsSafeAreaInsets();
  const {
    api,
    seasons,
    episodes,
    episodesLoading,
    seasonIndexState,
    selectSeason,
  } = usePlayerEpisodes(item);

  const episodeById = useMemo(
    () => new Map((episodes ?? []).map((e: BaseItemDto) => [e.Id, e])),
    [episodes],
  );

  // The shared card plus the runtime line; the overview goes in the footer
  // because it is far longer than anything a card carries.
  const episodeCards = useMemo(() => {
    const base = buildItemCards(episodes ?? [], {
      api,
      kind: "wide",
      useEpisodePoster: true,
      selectedId: item.Id,
    });
    return base.map((card) => ({
      ...card,
      detail: runtimeTicksToSeconds(episodeById.get(card.id)?.RunTimeTicks),
    }));
  }, [episodes, api, item.Id, episodeById]);

  const slots = useMemo(
    () => ({
      overlay: (card: CardData) =>
        card.id === item.Id ? null : (
          <View
            pointerEvents='none'
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name='play-circle' size={40} color='white' />
          </View>
        ),
      footer: (card: CardData) => {
        const overview = episodeById.get(card.id)?.Overview;
        if (!overview) return null;
        return (
          <Text numberOfLines={7} className='text-xs text-neutral-500 mt-1'>
            {overview}
          </Text>
        );
      },
    }),
    [episodeById, item.Id],
  );

  return (
    <View
      style={{
        position: "absolute",
        backgroundColor: "black",
        height: "100%",
        width: "100%",
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <View
        style={{ padding: HEADER_LAYOUT.CONTAINER_PADDING }}
        className='flex-row items-center z-10'
      >
        {seasons && seasons.length > 0 && !episodesLoading && episodes && (
          <SeasonDropdown
            item={item}
            seasons={seasons}
            state={seasonIndexState}
            onSelect={selectSeason}
          />
        )}
        <TouchableOpacity
          onPress={async () => {
            close();
          }}
          className='aspect-square flex flex-col rounded-xl items-center justify-center p-2 ml-auto'
        >
          <Ionicons name='close' size={ICON_SIZES.HEADER} color='white' />
        </TouchableOpacity>
      </View>

      {!episodes || episodesLoading ? (
        <View
          style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
        >
          <Loader />
        </View>
      ) : (
        <CardRow
          items={episodes}
          kind='wide'
          useEpisodePoster
          cards={episodeCards}
          // Everything but the episode playing is faded back, and the current
          // one is brought into view once the row has measured.
          selectedId={item.Id}
          scrollToId={item.Id}
          textPlacement='below'
          slots={slots}
          footerHeight={FOOTER_HEIGHT}
          // Deliberately not the shared navigation: the player swaps items with
          // router.setParams so the MPV surface is never remounted.
          onPressItem={goToItem}
        />
      )}
    </View>
  );
};
