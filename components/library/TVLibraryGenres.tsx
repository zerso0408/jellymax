import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtomValue } from "jotai";
import type React from "react";
import { useTranslation } from "react-i18next";
import { FlatList, View } from "react-native";
import { Text } from "@/components/common/Text";
import { TVSeerrSlideCard } from "@/components/seerr/tv/TVSeerrSlideCard";
import { TV_LIBRARY_PANE_PADDING } from "@/constants/LibraryOverview";
import { SEERR_TV_SLIDE_CARD_WIDTH } from "@/constants/Seerr";
import { useScaledTVSizes } from "@/constants/TVSizes";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { useLibraryGenres } from "@/hooks/useLibraryGenres";
import { apiAtom } from "@/utils/atoms/api";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { scaleSize } from "@/utils/scaleSize";

/**
 * The TV overview's Genres row: a card per genre of the library, as Discover
 * draws Seerr's genres, which opens the library's grid filtered to it.
 */
export const TVLibraryGenres: React.FC<{
  library: BaseItemDto;
  onPressGenre: (genre: string) => void;
}> = ({ library, onPressGenre }) => {
  const api = useAtomValue(apiAtom);
  const { t } = useTranslation();
  const typography = useScaledTVTypography();
  const sizes = useScaledTVSizes();
  const { data } = useLibraryGenres(library);
  const genres = (data ?? []).filter((genre) => !!genre.Id && !!genre.Name);

  // Nothing to choose from: no heading over an empty row.
  if (genres.length === 0) return null;

  const cardWidth = scaleSize(SEERR_TV_SLIDE_CARD_WIDTH);

  return (
    <View style={{ marginBottom: sizes.gaps.large }}>
      <Text
        style={{
          fontSize: typography.heading,
          fontWeight: "700",
          color: "#FFFFFF",
          marginBottom: scaleSize(20),
          marginLeft: TV_LIBRARY_PANE_PADDING,
          letterSpacing: 0.5,
        }}
      >
        {t("library.filters.genres")}
      </Text>
      <FlatList
        horizontal
        data={genres}
        keyExtractor={(genre) => genre.Id!}
        showsHorizontalScrollIndicator={false}
        removeClippedSubviews={false}
        style={{ overflow: "visible" }}
        contentContainerStyle={{
          paddingHorizontal: TV_LIBRARY_PANE_PADDING,
          paddingVertical: sizes.gaps.small,
          gap: sizes.gaps.item,
        }}
        renderItem={({ item: genre }) => (
          <TVSeerrSlideCard
            title={genre.Name!}
            contentFit='cover'
            imageUrl={
              getItemImageUrl(api, genre, "wide", {
                width: cardWidth,
                height: (cardWidth * 3) / 4,
              }) ?? undefined
            }
            onPress={() => onPressGenre(genre.Name!)}
          />
        )}
      />
    </View>
  );
};
