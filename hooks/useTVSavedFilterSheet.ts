import { useTranslation } from "react-i18next";
import type { SavedFilters } from "@/hooks/useSavedFilters";
import type {
  TVLibrarySheetGroup,
  TVLibrarySheetState,
} from "@/utils/atoms/tvLibrarySheet";

// Saving turns the one into the other: with one key it stays the same card, and
// keeps the focus that a card taken away would drop somewhere in the row.
const CARD = "save-or-forget";

/**
 * The saved filters as the TV's filter sheet shows them: a group to pick one
 * from, and an action to keep the picks or to forget them again. One is named
 * after its picks, since a remote is no place to type.
 */
export const useTVSavedFilterSheet = (
  saved: SavedFilters | undefined,
): {
  groups: TVLibrarySheetGroup[];
  actions: NonNullable<NonNullable<TVLibrarySheetState>["actions"]>;
} => {
  const { t } = useTranslation();
  if (!saved) return { groups: [], actions: [] };
  const { active } = saved;
  return {
    groups:
      saved.saved.length > 0
        ? [
            {
              key: "saved",
              label: t("library.saved.title"),
              summary: active?.name ?? t("library.saved.none"),
              options: saved.saved.map(({ id, name }) => ({
                label: name,
                value: id,
                selected: id === active?.id,
              })),
              onSelect: (id) => {
                const picked = saved.saved.find((filter) => filter.id === id);
                if (picked) saved.toggle(picked);
              },
            },
          ]
        : [],
    actions: active
      ? [
          {
            key: CARD,
            label: t("library.saved.delete"),
            onPress: () => saved.remove(active.id),
          },
        ]
      : saved.canSave
        ? [
            {
              key: CARD,
              label: t("library.saved.save"),
              onPress: () => saved.save(saved.suggestedName),
            },
          ]
        : [],
  };
};
