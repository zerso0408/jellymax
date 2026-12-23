import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useNavigation } from "expo-router";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { Platform, ScrollView, View } from "react-native";
import type { ActiveFilter } from "@/components/library/ActiveFilterChips";
import { LibraryResultsBar } from "@/components/library/LibraryResultsBar";
import type { ListFilters } from "@/hooks/useTitleFilters";
import { useGlobalModal } from "@/providers/GlobalModalProvider";
import { getLanguageFilterLabel } from "@/utils/jellyfin/languageFilters";
import { FilterButton } from "./FilterButton";
import { FilterMenuChip } from "./FilterMenuChip";
import { FilterMenuSheet } from "./FilterMenuSheet";
import { SavedFilterChip } from "./SavedFilterChip";

/** An iPad's header has room for the suggestion, the sort and the filter. */
const BAR_IN_HEADER = Platform.OS === "ios" && Platform.isPad;

/**
 * What a phone or tablet shows over a list of titles, as a library does: one
 * Filter chip that opens every filter in a sheet (a row of chips ran off the
 * edge of the screen), the saved filters, and the count beside the sort.
 */
export const TitleFilterHeader: React.FC<{
  id: string;
  filters: ListFilters;
  /** How many titles there are; unknown hides it. */
  count?: number | null;
  fetchSuggestions?: () => Promise<BaseItemDto[]>;
  /**
   * On an iPad the suggestion, the sort and the Filter chip go in the
   * screen's header, at its right; the screen must show one.
   */
  chipInHeader?: boolean;
}> = ({ id, filters, count, fetchSuggestions, chipInHeader = false }) => {
  const { entries, reset, sort, saved } = filters;
  const active = useMemo(
    () =>
      entries.flatMap((entry) =>
        entry.selected.map(
          (value): ActiveFilter => ({
            key: `${entry.key}:${value}`,
            label: getLanguageFilterLabel(entry.options, value),
            remove: () =>
              entry.set(entry.selected.filter((picked) => picked !== value)),
          }),
        ),
      ),
    [entries],
  );
  // Both are made anew on every render; the sheet is drawn again only when
  // the filters change, or showing it again looped without end.
  const resetRef = useRef(reset);
  resetRef.current = reset;
  const savedRef = useRef(saved);
  savedRef.current = saved;
  const savedList = saved?.saved;

  const { showModal, isVisible, modalState } = useGlobalModal();
  const menu = useMemo(
    () => (
      <FilterMenuSheet
        rows={entries.map((entry) => ({
          key: entry.key,
          component: (
            <FilterButton
              variant='row'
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
          ),
        }))}
        active={active}
        onResetAll={() => resetRef.current()}
        saved={savedRef.current}
      />
    ),
    // savedList: a filter kept or dropped in the sheet shows there at once.
    [entries, id, active, savedList],
  );
  // The sheet is drawn from what it was handed: while it is up, a value
  // taken out there hands it the filters as they are now.
  const shownMenu = useRef<ReactNode>(null);
  useEffect(() => {
    const menuIsUp =
      isVisible &&
      !!shownMenu.current &&
      modalState.content === shownMenu.current;
    if (!menuIsUp || modalState.content === menu) return;
    shownMenu.current = menu;
    showModal(menu);
  }, [menu, isVisible, modalState.content, showModal]);
  const openMenu = useCallback(() => {
    shownMenu.current = menu;
    showModal(menu);
  }, [menu, showModal]);

  const navigation = useNavigation();
  const headerChip = BAR_IN_HEADER && chipInHeader;
  // The sort and the suggestion are made anew on every render; the header is
  // set again only when what it shows changes.
  const latest = useRef({ sort, fetchSuggestions });
  latest.current = { sort, fetchSuggestions };
  const sortBy = sort?.sortBy[0];
  const sortOrder = sort?.sortOrder[0];
  const canSuggest = !!fetchSuggestions;
  useLayoutEffect(() => {
    if (!headerChip) return;
    const { sort: currentSort, fetchSuggestions: currentSuggestions } =
      latest.current;
    navigation.setOptions({
      headerRight: () => (
        <LibraryResultsBar
          inHeader
          count={count}
          sort={currentSort}
          fetchSuggestions={currentSuggestions}
          filter={
            <FilterMenuChip bare count={active.length} onPress={openMenu} />
          }
        />
      ),
    });
  }, [
    headerChip,
    navigation,
    count,
    active.length,
    openMenu,
    sortBy,
    sortOrder,
    canSuggest,
  ]);

  return (
    <View style={{ paddingTop: 12 }}>
      {saved?.saved.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 15, paddingBottom: 12 }}
        >
          {saved.saved.map((filter) => (
            <SavedFilterChip key={filter.id} filter={filter} saved={saved} />
          ))}
        </ScrollView>
      ) : null}
      {headerChip ? (
        // The count alone stays over the list, the rest is in the header.
        <LibraryResultsBar count={count} />
      ) : (
        <LibraryResultsBar
          count={count}
          filter={<FilterMenuChip count={active.length} onPress={openMenu} />}
          sort={sort}
          fetchSuggestions={fetchSuggestions}
        />
      )}
    </View>
  );
};
