import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/common/Text";
import { FilterSheetContent } from "@/components/filters/FilterSheetContent";
import { useSuggestion } from "@/hooks/useSuggestion";
import { useGlobalModal } from "@/providers/GlobalModalProvider";
import {
  type SortByOption,
  type SortOption,
  SortOrderOption,
} from "@/utils/atoms/filters";

type Props = {
  /** How many titles the library holds under the filters; unknown hides it. */
  count?: number | null;
  /** The sort, when the list on screen is one the user can sort. */
  sort?: {
    options: SortOption[];
    sortBy: SortByOption[];
    setSortBy: (sortBy: SortByOption[]) => void;
    sortOrder: SortOrderOption[];
    setSortOrder: (sortOrder: SortOrderOption[]) => void;
  };
  /** Random titles of the list; with it the bar offers a suggestion. */
  fetchSuggestions?: () => Promise<BaseItemDto[]>;
  /** The phone's Filter chip, after the count. */
  filter?: React.ReactNode;
};

/**
 * The line over the grid: how many titles there are, and the sort with its
 * direction. The sort's name opens the list of sorts; the arrow turns the
 * order round, where the filter row needed two chips and a sheet each.
 */
export const LibraryResultsBar: React.FC<Props> = ({
  count,
  sort,
  fetchSuggestions,
  filter,
}) => {
  const { t, i18n } = useTranslation();
  const { showModal, hideModal } = useGlobalModal();
  const { suggest, isLoading } = useSuggestion(fetchSuggestions);

  if (count == null && !sort && !suggest && !filter) return null;

  const ascending = sort?.sortOrder[0] !== SortOrderOption.Descending;
  const sortLabel = sort
    ? (sort.options.find((option) => option.key === sort.sortBy[0])?.value ??
      "")
    : "";

  const openSorts = () => {
    if (!sort) return;
    showModal(
      <FilterSheetContent<SortByOption>
        title={t("library.filters.sort_by")}
        data={sort.options.map((option) => option.key)}
        initialValues={sort.sortBy}
        set={sort.setSortBy}
        renderItemLabel={(key) =>
          sort.options.find((option) => option.key === key)?.value ?? ""
        }
        onClose={hideModal}
      />,
    );
  };

  return (
    <View className='flex flex-row items-center justify-between px-4 pb-3'>
      <View className='flex flex-row items-center'>
        <Text className='text-neutral-400 text-sm' testID='library-item-count'>
          {count != null
            ? t("library.item_count", {
                count,
                formatted: count.toLocaleString(i18n.language),
              })
            : ""}
        </Text>
        {filter ? <View className='ml-3'>{filter}</View> : null}
        {suggest && count !== 0 ? (
          <TouchableOpacity
            testID='library-suggest'
            accessibilityRole='button'
            accessibilityLabel={t("library.suggest.button")}
            onPress={suggest}
            disabled={isLoading}
            hitSlop={8}
            className='flex flex-row items-center ml-4'
            style={{ opacity: isLoading ? 0.5 : 1 }}
          >
            <Ionicons name='dice-outline' size={16} color='#FB923C' />
            <Text className='text-accent-400 text-sm font-semibold ml-1'>
              {t("library.suggest.button")}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {sort ? (
        <View className='flex flex-row items-center'>
          <TouchableOpacity
            testID='library-sort'
            accessibilityRole='button'
            accessibilityLabel={t("library.filters.sort_by")}
            onPress={openSorts}
            hitSlop={8}
          >
            <Text className='text-accent-400 text-sm font-semibold'>
              {sortLabel}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID='library-sort-order'
            accessibilityRole='button'
            accessibilityLabel={t(
              ascending ? "library.filters.asc" : "library.filters.desc",
            )}
            onPress={() =>
              sort.setSortOrder([
                ascending
                  ? SortOrderOption.Descending
                  : SortOrderOption.Ascending,
              ])
            }
            hitSlop={8}
            className='ml-1'
          >
            <Ionicons
              name={ascending ? "arrow-up" : "arrow-down"}
              size={16}
              color='#FB923C'
            />
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
};
