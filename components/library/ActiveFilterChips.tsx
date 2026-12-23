import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/common/Text";
import { useSavedFilterActions } from "@/components/filters/useSavedFilterActions";
import { Colors } from "@/constants/Colors";
import type { SavedFilters } from "@/hooks/useSavedFilters";

/** One value picked in one filter, and how to take it back out. */
export type ActiveFilter = {
  key: string;
  label: string;
  remove: () => void;
};

/**
 * What the filters hold, value by value, under the filter row: a chip with a
 * cross for each, and a reset for all of them. A filter's own chip says only
 * that something is picked; this says what.
 */
export const ActiveFilterChips: React.FC<{
  filters: ActiveFilter[];
  onResetAll: () => void;
  /** Offers to keep the picks, or to edit them when they are kept. */
  saved?: SavedFilters;
  /** In the filter sheet: the chips wrap onto lines, with no side margin. */
  wrap?: boolean;
}> = ({ filters, onResetAll, saved, wrap = false }) => {
  const { t } = useTranslation();
  const { saveNew, edit } = useSavedFilterActions(saved);
  const active = saved?.active;
  if (filters.length === 0) return null;
  const Container = wrap ? WrapRow : ScrollRow;
  return (
    <Container>
      {/* Ahead of the picks: behind them it would be off the screen. */}
      {active || saved?.canSave ? (
        <TouchableOpacity
          testID='saved-filter-action'
          accessibilityRole='button'
          accessibilityLabel={
            active ? t("library.saved.edit") : t("library.saved.save")
          }
          onPress={active ? () => edit(active) : saveNew}
          hitSlop={8}
          className='rounded-full bg-neutral-800 px-3 py-1.5'
        >
          <Ionicons
            name={active ? "bookmark" : "bookmark-outline"}
            size={16}
            color={Colors.primaryLight}
          />
        </TouchableOpacity>
      ) : null}
      {filters.map((filter) => (
        <TouchableOpacity
          key={filter.key}
          testID={`active-filter-${filter.key}`}
          accessibilityRole='button'
          accessibilityLabel={t("library.filters.remove_filter", {
            filter: filter.label,
          })}
          onPress={filter.remove}
          className='flex flex-row items-center rounded-full bg-accent-600 px-3 py-1.5'
        >
          <Text className='text-xs font-semibold text-black'>
            {filter.label}
          </Text>
          <Ionicons
            name='close'
            size={14}
            color='black'
            style={{ marginLeft: 4 }}
          />
        </TouchableOpacity>
      ))}
      <TouchableOpacity
        testID='active-filters-reset'
        accessibilityRole='button'
        onPress={onResetAll}
        hitSlop={8}
        className='ml-1'
      >
        <Text className='text-xs font-semibold text-accent-400'>
          {t("library.filters.reset_all")}
        </Text>
      </TouchableOpacity>
    </Container>
  );
};

const ScrollRow = ({ children }: { children: React.ReactNode }) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    contentContainerStyle={{
      gap: 6,
      paddingHorizontal: 15,
      paddingBottom: 12,
      alignItems: "center",
    }}
  >
    {children}
  </ScrollView>
);

const WrapRow = ({ children }: { children: React.ReactNode }) => (
  <View
    className='flex-row flex-wrap items-center mb-4'
    style={{ gap: 6, rowGap: 8 }}
  >
    {children}
  </View>
);
