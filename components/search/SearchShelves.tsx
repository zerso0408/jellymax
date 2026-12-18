import { FlashList } from "@shopify/flash-list";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { CardRow } from "@/components/cards/CardRow";
import { GenreTile } from "@/components/common/GenreTile";
import { SectionHeader } from "@/components/common/SectionHeader";
import { SearchSuggestions } from "@/components/search/SearchSuggestions";
import { HOME_ROW_SPACING } from "@/constants/HomeLayout";
import useRouter from "@/hooks/useAppRouter";
import { useSearchGenres, useSearchShelf } from "@/hooks/useSearchShelves";
import { useSeerrCardWidths } from "@/hooks/useSeerrCardWidths";
import { apiAtom } from "@/utils/atoms/api";
import { getItemImageUrl } from "@/utils/jellyfin/image/getItemImageUrl";

const Shelf: React.FC<{
  shelf: "unwatched" | "topRated";
  title: string;
}> = ({ shelf, title }) => {
  const { data, isLoading } = useSearchShelf(shelf);
  return (
    <CardRow
      enableActionSheet
      title={title}
      items={data ?? []}
      kind='portrait'
      loading={isLoading}
      hideIfEmpty
    />
  );
};

/**
 * The empty search screen of phones and tablets: the genres to browse by, then
 * rows from the library. The TV has the same (TVSearchShelves).
 */
export const SearchShelves: React.FC = () => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const router = useRouter();
  const { genreWidth } = useSeerrCardWidths();
  const { data: genres } = useSearchGenres();

  return (
    <View style={{ gap: HOME_ROW_SPACING }}>
      {genres?.length ? (
        <View>
          <SectionHeader title={t("library.filters.genres")} />
          <FlashList
            horizontal
            data={genres}
            keyExtractor={(genre) => genre.Id ?? ""}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16 }}
            renderItem={({ item: genre }) => (
              <View className='mr-2'>
                <GenreTile
                  title={genre.Name ?? ""}
                  width={genreWidth}
                  imageUrl={getItemImageUrl(api, genre, "wide", {
                    width: genreWidth,
                  })}
                  onPress={() =>
                    router.push({
                      pathname: "/(auth)/(tabs)/(search)/genres/[genreId]",
                      params: { genreId: genre.Id! },
                    })
                  }
                />
              </View>
            )}
          />
        </View>
      ) : null}
      <SearchSuggestions />
      <Shelf shelf='unwatched' title={t("library.overview.unwatched")} />
      <Shelf shelf='topRated' title={t("library.overview.top_rated")} />
    </View>
  );
};
