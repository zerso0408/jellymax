import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { SheetScrollView } from "@/components/common/SheetContent";
import { Text } from "@/components/common/Text";
import {
  type ActiveFilter,
  ActiveFilterChips,
} from "@/components/library/ActiveFilterChips";
import type { SavedFilters } from "@/hooks/useSavedFilters";

const ROW_RADIUS = 20;

interface Props {
  /** One row a filter: its title, what is picked, and its own sheet. */
  rows: { key: string; component: ReactNode }[];
  /** Every value the filters hold, each with a cross to take it out. */
  active: ActiveFilter[];
  onResetAll: () => void;
  /** Offers to keep the picks as a saved filter, or to edit the one kept. */
  saved?: SavedFilters;
}

/**
 * Every filter of a library in one sheet, opened from the bar's one Filter
 * chip: a row of chips hid the ones past the edge of the screen.
 */
export const FilterMenuSheet = ({ rows, active, onResetAll, saved }: Props) => {
  const { t } = useTranslation();
  return (
    <SheetScrollView>
      <Text className='font-bold text-2xl mb-3'>
        {t("library.filters.title")}
      </Text>
      <ActiveFilterChips
        filters={active}
        onResetAll={onResetAll}
        saved={saved}
        wrap
      />
      <View
        className='bg-neutral-800 overflow-hidden'
        style={{ borderRadius: ROW_RADIUS }}
      >
        {rows.map((row, index) => (
          <Fragment key={row.key}>
            {index > 0 && (
              <View
                className='bg-neutral-700 ml-4'
                style={{ height: StyleSheet.hairlineWidth }}
              />
            )}
            {row.component}
          </Fragment>
        ))}
      </View>
    </SheetScrollView>
  );
};
