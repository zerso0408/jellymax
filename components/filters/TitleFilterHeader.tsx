import { useRef } from "react";
import { ScrollView, View } from "react-native";
import {
  type ActiveFilter,
  ActiveFilterChips,
} from "@/components/library/ActiveFilterChips";
import { LibraryResultsBar } from "@/components/library/LibraryResultsBar";
import type { TitleFilters } from "@/hooks/useTitleFilters";
import { getLanguageFilterLabel } from "@/utils/jellyfin/languageFilters";
import { FilterButton } from "./FilterButton";

/**
 * What a phone or tablet shows over a list of titles, as a library does: the
 * filters as chips, what they hold with a cross each, and the count beside
 * the sort.
 */
export const TitleFilterHeader: React.FC<{
  id: string;
  filters: TitleFilters;
  /** How many titles there are; unknown hides it. */
  count?: number | null;
}> = ({ id, filters, count }) => {
  const { entries, reset, sort } = filters;
  // A list that starts over under new filters mounts its header again, and
  // the chip just used would be out of sight.
  const offset = useRef(0);
  const active = entries.flatMap((entry) =>
    entry.selected.map(
      (value): ActiveFilter => ({
        key: `${entry.key}:${value}`,
        label: getLanguageFilterLabel(entry.options, value),
        remove: () =>
          entry.set(entry.selected.filter((picked) => picked !== value)),
      }),
    ),
  );

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: offset.current, y: 0 }}
        scrollEventThrottle={64}
        onScroll={({ nativeEvent }) => {
          offset.current = nativeEvent.contentOffset.x;
        }}
        contentContainerStyle={{ paddingHorizontal: 15, paddingVertical: 16 }}
      >
        {entries.map((entry) => (
          <FilterButton
            key={entry.key}
            className='mr-1'
            id={id}
            queryKey={entry.key}
            options={entry.options.map(({ value }) => value)}
            set={entry.set}
            values={entry.selected}
            title={entry.title}
            renderItemLabel={(value) =>
              getLanguageFilterLabel(entry.options, value)
            }
            multiple={entry.multiple}
          />
        ))}
      </ScrollView>
      <ActiveFilterChips filters={active} onResetAll={reset} />
      <LibraryResultsBar count={count} sort={sort} />
    </View>
  );
};
