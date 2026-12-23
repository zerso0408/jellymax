import { useTranslation } from "react-i18next";
import { ScrollView, TouchableOpacity } from "react-native";
import { Text } from "@/components/common/Text";
import type { SearchResultFilter } from "@/utils/searchResults";

/** The chips above the results: all, or one kind of result only. */
export const SearchResultFilters: React.FC<{
  filters: SearchResultFilter[];
  value: SearchResultFilter;
  onChange: (filter: SearchResultFilter) => void;
}> = ({ filters, value, onChange }) => {
  const { t } = useTranslation();
  // Whole keys, so the catalogue check sees each one used.
  const labels: Record<SearchResultFilter, string> = {
    all: t("search.filters.all"),
    movies: t("search.filters.movies"),
    series: t("search.filters.series"),
    episodes: t("search.filters.episodes"),
    people: t("search.filters.people"),
    music: t("search.filters.music"),
  };
  if (filters.length < 2) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
      className='mb-3'
    >
      {filters.map((filter) => {
        const selected = filter === value;
        return (
          <TouchableOpacity
            key={filter}
            onPress={() => onChange(filter)}
            accessibilityRole='tab'
            accessibilityState={{ selected }}
            className={`rounded-full px-4 py-2 ${
              selected ? "bg-accent-600" : "bg-neutral-900"
            }`}
          >
            <Text
              className={
                selected ? "font-semibold text-black" : "text-neutral-300"
              }
            >
              {labels[filter]}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};
