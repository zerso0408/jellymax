import { useTranslation } from "react-i18next";
import { useActionSheet } from "@/hooks/useActionSheet";
import type { SavedFilters } from "@/hooks/useSavedFilters";
import { useGlobalModal } from "@/providers/GlobalModalProvider";
import type { SavedFilter } from "@/utils/library/savedFilters";
import { FilterNameSheet } from "./FilterNameSheet";

/** Saving the picks under a name, and renaming or deleting a saved filter. */
export const useSavedFilterActions = (saved: SavedFilters | undefined) => {
  const { t } = useTranslation();
  const { showModal, hideModal } = useGlobalModal();
  const { showActionSheetWithOptions } = useActionSheet();

  const askName = (initial: string, onSave: (name: string) => void) =>
    showModal(
      <FilterNameSheet
        initialName={initial}
        onSave={(name) => {
          onSave(name);
          hideModal();
        }}
      />,
    );

  return {
    saveNew: () => saved && askName(saved.suggestedName, saved.save),
    edit: (filter: SavedFilter) =>
      showActionSheetWithOptions(
        {
          title: filter.name,
          options: [
            t("library.saved.rename"),
            t("common.delete"),
            t("common.cancel"),
          ],
          destructiveButtonIndex: 1,
          cancelButtonIndex: 2,
        },
        (index) => {
          if (index === 0)
            askName(filter.name, (name) => saved?.rename(filter.id, name));
          if (index === 1) saved?.remove(filter.id);
        },
      ),
  };
};
