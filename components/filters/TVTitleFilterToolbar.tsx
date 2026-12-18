import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { TVLibraryToolbar } from "@/components/library/TVLibraryToolbar";
import { useSuggestion } from "@/hooks/useSuggestion";
import type { ListFilters } from "@/hooks/useTitleFilters";
import { useTVLibrarySheet } from "@/hooks/useTVLibrarySheet";
import { useTVSavedFilterSheet } from "@/hooks/useTVSavedFilterSheet";
import {
  type SortByOption,
  type SortOrderOption,
  sortOrderOptions,
} from "@/utils/atoms/filters";
import {
  type TVLibrarySheetState,
  tvLibrarySheetAtom,
} from "@/utils/atoms/tvLibrarySheet";
import { filterEntryGroup } from "@/utils/library/librarySheet";
import { store } from "@/utils/store";

type SheetKind = "filters" | "sort";

/**
 * The row over a TV list of titles, as a library's: its name, and the sort and
 * the filters, each in its sheet.
 */
export const TVTitleFilterToolbar: React.FC<{
  title?: string;
  filters: ListFilters;
  /** How many titles there are; unknown hides it. */
  count?: number | null;
  fetchSuggestions?: () => Promise<BaseItemDto[]>;
  /** Off where the page gives the focus to its first poster. */
  preferredFocus?: boolean;
}> = ({ title, filters, count, fetchSuggestions, preferredFocus }) => {
  const { t } = useTranslation();
  const { openSheet } = useTVLibrarySheet();
  const { entries, hasFilters, reset, sort, saved } = filters;
  const { suggest, isLoading: isSuggesting } = useSuggestion(fetchSuggestions);
  const savedSheet = useTVSavedFilterSheet(saved);
  const [open, setOpen] = useState<SheetKind | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ key: SheetKind } | null>(
    null,
  );

  const groups = entries.map((entry) =>
    filterEntryGroup(entry, {
      all: t("library.filters.all"),
      count: (count) => t("library.filters.selected_count", { count }),
    }),
  );

  const buildSheet = (kind: SheetKind): NonNullable<TVLibrarySheetState> => {
    const onClose = () => {
      setOpen(null);
      setFocusRequest({ key: kind });
    };
    if (kind === "filters") {
      return {
        title: t("library.filters.title"),
        groups: [...savedSheet.groups, ...groups],
        actions: savedSheet.actions,
        onReset: hasFilters ? reset : undefined,
        onClose,
      };
    }
    const pick = <T extends string>(
      options: { key: T; value: string }[],
      picked: T,
    ) => ({
      summary: options.find(({ key }) => key === picked)?.value ?? "",
      options: options.map(({ key, value }) => ({
        label: value,
        value: key,
        selected: key === picked,
      })),
    });
    return {
      title: t("library.sort"),
      groups: [
        {
          key: "sortBy",
          label: t("library.filters.sort_by"),
          ...pick(sort.options, sort.sortBy[0]),
          onSelect: (value) => sort.setSortBy([value as SortByOption]),
        },
        {
          key: "sortOrder",
          label: t("library.filters.sort_order"),
          ...pick(sortOrderOptions, sort.sortOrder[0]),
          onSelect: (value) => sort.setSortOrder([value as SortOrderOption]),
        },
      ],
      onClose,
    };
  };

  // Kept current while it is open, so a pick shows in the sheet at once. The
  // entries change with every pick, the sort's key with every sort.
  useEffect(() => {
    if (open) store.set(tvLibrarySheetAtom, buildSheet(open));
  }, [open, entries, filters.key, saved?.saved]);

  const show = (kind: SheetKind) => {
    setOpen(kind);
    openSheet(buildSheet(kind));
  };

  const set = entries.filter(({ selected }) => selected.length > 0);
  return (
    <TVLibraryToolbar
      title={title}
      count={count}
      preferredFocus={preferredFocus}
      focusRequest={focusRequest}
      actions={[
        ...(suggest
          ? [
              {
                key: "suggest",
                icon: "dice-outline" as const,
                label: t("library.suggest.button"),
                onPress: suggest,
                disabled: isSuggesting || count === 0,
              },
            ]
          : []),
        {
          key: "sort",
          icon: "swap-vertical",
          label: t("library.sort"),
          onPress: () => show("sort"),
        },
        {
          key: "filters",
          icon: "funnel-outline",
          label:
            set.length > 0
              ? t("library.filters.title_count", { count: set.length })
              : t("library.filters.title"),
          onPress: () => show("filters"),
        },
      ]}
      summary={groups
        .filter((_, index) => entries[index].selected.length > 0)
        .map((group) => `${group.label}: ${group.summary}`)
        .join("  ·  ")}
    />
  );
};
