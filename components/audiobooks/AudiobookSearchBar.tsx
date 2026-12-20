import { Ionicons } from "@expo/vector-icons";
import type React from "react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { TextInput, View } from "react-native";
import { PlatformDropdown } from "@/components/PlatformDropdown";
import { Colors } from "@/constants/Colors";
import type {
  AudiobookFilter,
  AudiobookSort,
} from "@/utils/audiobooks/listing";

/** The bar's side margin, the same as the grid's under it. */
export const AUDIOBOOK_SEARCH_BAR_PADDING = 16;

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

  return (
    <View
      className='flex-row items-center bg-black'
      style={{
        paddingHorizontal: AUDIOBOOK_SEARCH_BAR_PADDING,
        paddingVertical: 10,
        gap: 10,
      }}
    >
      <View className='flex-1 flex-row items-center bg-neutral-900 rounded-xl px-3'>
        <Ionicons name='search' size={16} color='#737373' />
        <TextInput
          value={search}
          onChangeText={onSearch}
          placeholder={t("audiobooks.search_placeholder")}
          placeholderTextColor='#737373'
          autoCorrect={false}
          clearButtonMode='while-editing'
          returnKeyType='search'
          style={{
            flex: 1,
            color: "white",
            paddingVertical: 9,
            marginLeft: 8,
          }}
        />
      </View>
      <PlatformDropdown
        title={t("audiobooks.sort.title")}
        groups={groups}
        trigger={
          <View className='bg-neutral-900 rounded-xl p-2.5'>
            <Ionicons
              name='filter'
              size={18}
              color={filter === "all" ? "white" : Colors.primaryLight}
            />
          </View>
        }
      />
    </View>
  );
};
