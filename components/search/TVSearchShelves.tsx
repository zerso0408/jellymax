import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { TVSearchSection } from "@/components/search/TVSearchSection";
import { TVSeerrRow } from "@/components/seerr/discover/TVSeerrRow";
import { TVSeerrSlideCard } from "@/components/seerr/tv/TVSeerrSlideCard";
import { SEERR_TV_SLIDE_CARD_WIDTH } from "@/constants/Seerr";
import useRouter from "@/hooks/useAppRouter";
import { useSearchGenres, useSearchShelf } from "@/hooks/useSearchShelves";
import { useSearchSuggestions } from "@/hooks/useSearchSuggestions";
import { apiAtom } from "@/utils/atoms/api";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";
import { scaleSize } from "@/utils/scaleSize";

/**
 * The TV's empty search screen, as the phone's (SearchShelves): the genres to
 * browse by, then rows from the library. Nothing here asks for the focus: it
 * is a tab's root.
 */
export const TVSearchShelves: React.FC<{
  onItemPress: (item: BaseItemDto) => void;
  onItemLongPress?: (item: BaseItemDto) => void;
}> = ({ onItemPress, onItemLongPress }) => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const router = useRouter();
  const { data: genres } = useSearchGenres();
  const suggestions = useSearchSuggestions();
  const unwatched = useSearchShelf("unwatched");
  const topRated = useSearchShelf("topRated");
  const cardWidth = scaleSize(SEERR_TV_SLIDE_CARD_WIDTH);

  const rows = [
    { key: "suggestions", items: suggestions.data },
    { key: "unwatched", items: unwatched.data },
    { key: "topRated", items: topRated.data },
  ];
  const titles: Record<string, string> = {
    suggestions: t("search.suggestions"),
    unwatched: t("library.overview.unwatched"),
    topRated: t("library.overview.top_rated"),
  };

  return (
    <>
      {genres?.length ? (
        <TVSeerrRow
          title={t("library.filters.genres")}
          data={genres}
          keyExtractor={(genre) => genre.Id ?? ""}
          renderItem={(genre) => (
            <TVSeerrSlideCard
              title={genre.Name ?? ""}
              contentFit='cover'
              imageUrl={
                getItemImageUrl(api, genre, "wide", {
                  width: cardWidth,
                  height: (cardWidth * 3) / 4,
                }) ?? undefined
              }
              onPress={() =>
                router.push({
                  pathname: "/(auth)/(tabs)/(search)/genres/[genreId]",
                  params: { genreId: genre.Id! },
                })
              }
            />
          )}
        />
      ) : null}
      {rows.map(({ key, items }) =>
        items?.length ? (
          <TVSearchSection
            key={key}
            title={titles[key]}
            items={items}
            isFirstSection={false}
            onItemPress={onItemPress}
            onItemLongPress={onItemLongPress}
          />
        ) : null,
      )}
    </>
  );
};
