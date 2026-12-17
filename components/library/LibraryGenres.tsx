import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtomValue } from "jotai";
import type React from "react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { CARD_LAYOUTS } from "@/components/cards/CardData";
import { CardRow } from "@/components/cards/CardRow";
import { useLibraryGenres } from "@/hooks/useLibraryGenres";
import { apiAtom } from "@/utils/atoms/api";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";

/**
 * The phone overview's Genres row: a card per genre of the library, which
 * opens its full list filtered to that genre.
 */
export const LibraryGenres: React.FC<{
  library: BaseItemDto;
  onPressGenre: (genre: string) => void;
}> = ({ library, onPressGenre }) => {
  const api = useAtomValue(apiAtom);
  const { t } = useTranslation();
  const { data: genres, isLoading } = useLibraryGenres(library);

  const cards = useMemo(
    () =>
      (genres ?? [])
        .filter((genre) => !!genre.Id && !!genre.Name)
        .map((genre) => ({
          id: genre.Name!,
          title: genre.Name!,
          // The server draws a genre's picture from its titles, when it has.
          imageUrl: getItemImageUrl(api, genre, "wide", {
            width: CARD_LAYOUTS.wide.cardWidth,
          }),
        })),
    [api, genres],
  );

  return (
    <CardRow
      title={t("library.filters.genres")}
      kind='wide'
      cards={cards}
      loading={isLoading}
      hideIfEmpty
      onPressId={onPressGenre}
    />
  );
};
