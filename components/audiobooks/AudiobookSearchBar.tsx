import { Ionicons } from "@expo/vector-icons";
import type React from "react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { GlassSurface, hasLiquidGlass } from "@/components/common/GlassSurface";
import { HeaderDot } from "@/components/common/HeaderDot";
import { LibrarySearchField } from "@/components/common/LibrarySearchField";
import { PlatformDropdown } from "@/components/PlatformDropdown";
import { Colors } from "@/constants/Colors";
import type {
  AudiobookFilter,
  AudiobookSort,
} from "@/utils/audiobooks/listing";

/** The bar's side margin, the same as the grid's under it. */
export const AUDIOBOOK_SEARCH_BAR_PADDING = 16;
/** The filter button on Liquid Glass, as high as the search field. */
const FILTER_BUTTON_SIZE = 40;

interface Props {
  search: string;
  onSearch: (search: string) => void;
  sort: AudiobookSort;
  onSort: (sort: AudiobookSort) => void;
  filter: AudiobookFilter;
  onFilter: (filter: AudiobookFilter) => void;
}

/**
 * A search field and a menu of sorts and filters over a list of audiobooks:
 * the Books tab's, and Listen now's, which shows the list while one is used.
 */
export const AudiobookSearchBar: React.FC<Props> = ({
  search,
  onSearch,
  sort,
  onSort,
  filter,
  onFilter,
}) => {
  const { t } = useTranslation();

  const groups = useMemo(
    () => [
      {
        title: t("audiobooks.sort.title"),
        options: (
          [
            ["title", t("audiobooks.sort.by_title")],
            ["author", t("audiobooks.sort.by_author")],
            ["added", t("audiobooks.sort.by_added")],
            ["listened", t("audiobooks.sort.by_listened")],
          ] as [AudiobookSort, string][]
        ).map(([value, label]) => ({
          type: "radio" as const,
          label,
          value,
          selected: sort === value,
          onPress: () => onSort(value),
        })),
      },
      {
        title: t("audiobooks.filter.title"),
        options: (
          [
            ["all", t("audiobooks.filter.all")],
            ["unstarted", t("audiobooks.filter.unstarted")],
            ["started", t("audiobooks.filter.started")],
            ["finished", t("audiobooks.filter.finished")],
          ] as [AudiobookFilter, string][]
        ).map(([value, label]) => ({
          type: "radio" as const,
          label,
          value,
          selected: filter === value,
          onPress: () => onFilter(value),
        })),
      },
    ],
    [sort, filter, onSort, onFilter, t],
  );

  const filterIcon = (
    <HeaderDot
      testID='audiobook-filter-dot'
      color={Colors.watched}
      visible={filter !== "all" && Platform.OS === "web"}
    >
      <Ionicons
        name='filter'
        size={18}
        color={filter === "all" ? "white" : Colors.primaryLight}
      />
    </HeaderDot>
  );

  return (
    <View
      className='flex-row items-center bg-black'
      style={{
        paddingHorizontal: AUDIOBOOK_SEARCH_BAR_PADDING,
        paddingVertical: 10,
        gap: 10,
      }}
    >
      <LibrarySearchField
        value={search}
        onChangeText={onSearch}
        placeholder={t("audiobooks.search_placeholder")}
      />
      <PlatformDropdown
        title={t("audiobooks.sort.title")}
        groups={groups}
        trigger={
          hasLiquidGlass ? (
            // A round glass button beside the glass field.
            <GlassSurface
              interactive
              style={{
                width: FILTER_BUTTON_SIZE,
                height: FILTER_BUTTON_SIZE,
                borderRadius: FILTER_BUTTON_SIZE / 2,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {filterIcon}
            </GlassSurface>
          ) : (
            <View className='bg-neutral-900 rounded-xl p-2.5'>
              {filterIcon}
            </View>
          )
        }
      />
    </View>
  );
};
