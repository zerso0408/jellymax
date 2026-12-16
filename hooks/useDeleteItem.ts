import type {
  BaseItemDto,
  BaseItemKind,
} from "@jellyfin/sdk/lib/generated-client/models";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api";
import { useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { logAndCaptureError } from "@/utils/log";

// What an administrator may delete from the quick menu: the media itself and
// the containers holding it. The server removes the files with the item.
const DELETABLE_ITEM_TYPES: ReadonlySet<BaseItemKind> = new Set([
  "Movie",
  "Episode",
  "Video",
  "Series",
  "Season",
  "BoxSet",
]);

/**
 * Deleting an item from the server, for administrators, behind a
 * confirmation that names it and says it is final.
 *
 * `canDelete(item)` says whether the quick menu offers it; `confirmDelete`
 * asks, deletes on yes, and resolves true once the item is gone.
 */
export const useDeleteItem = () => {
  const { t } = useTranslation();
  const api = useAtomValue(apiAtom);
  const user = useAtomValue(userAtom);
  const queryClient = useQueryClient();
  const isAdmin = !!user?.Policy?.IsAdministrator;

  const canDelete = useCallback(
    (item: BaseItemDto) =>
      isAdmin &&
      !!api &&
      !!item.Id &&
      !!item.Type &&
      DELETABLE_ITEM_TYPES.has(item.Type),
    [api, isAdmin],
  );

  const confirmDelete = useCallback(
    (item: BaseItemDto): Promise<boolean> =>
      new Promise((resolve) => {
        if (!api || !item.Id || !canDelete(item)) {
          resolve(false);
          return;
        }
        const itemId = item.Id;
        const name =
          item.Type === "Episode" && item.SeriesName
            ? `${item.SeriesName} – ${item.Name ?? ""}`
            : (item.Name ?? "");

        Alert.alert(
          t("item_card.delete_from_server_confirm_title", { name }),
          t("item_card.delete_from_server_confirm_desc"),
          [
            {
              text: t("common.cancel"),
              style: "cancel",
              onPress: () => resolve(false),
            },
            {
              text: t("item_card.delete_from_server"),
              style: "destructive",
              onPress: async () => {
                try {
                  await getLibraryApi(api).deleteItem({ itemId });
                } catch (error) {
                  logAndCaptureError("Deleting an item failed", error);
                  Alert.alert(t("item_card.delete_from_server_failed"));
                  resolve(false);
                  return;
                }
                queryClient.removeQueries({ queryKey: ["item", itemId] });
                // The item sits in rows, grids, seasons and searches under
                // keys of their own; a deletion is rare enough to refresh all.
                await queryClient.invalidateQueries();
                resolve(true);
              },
            },
          ],
          { cancelable: true, onDismiss: () => resolve(false) },
        );
      }),
    [api, canDelete, queryClient, t],
  );

  return { canDelete, confirmDelete };
};
