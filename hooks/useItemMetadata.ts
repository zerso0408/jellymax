import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { getItemUpdateApi } from "@jellyfin/sdk/lib/utils/api/item-update-api";
import { getLibraryApi } from "@jellyfin/sdk/lib/utils/api/library-api";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner-native";
import { useAdminApi } from "@/hooks/useServerAdmin";
import { userAtom } from "@/utils/atoms/api";
import { metadataUpdate } from "@/utils/jellyfin/itemMetadata";
import { writeErrorLog } from "@/utils/log";

/** An item's metadata for an administrator: reading, saving, refreshing. */
export const useItemMetadata = (itemId: string) => {
  const { api, enabled } = useAdminApi();
  const userId = useAtomValue(userAtom)?.Id;
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["server-admin", "metadata", api?.basePath, itemId],
    queryFn: async () =>
      (await getLibraryApi(api!).getItem({ itemId, userId })).data,
    enabled,
    gcTime: 0,
    // The app may move to the server's other address while the form is open:
    // without the item the form would go, and what was typed with it.
    placeholderData: keepPreviousData,
  });

  const save = useCallback(
    async (changes: BaseItemDto): Promise<boolean> => {
      if (!api) return false;
      try {
        // Read again: a scan may have changed the item since the page opened.
        const { data } = await getLibraryApi(api).getItem({ itemId, userId });
        await getItemUpdateApi(api).updateItem({
          itemId,
          baseItemDto: metadataUpdate(data, changes),
        });
      } catch (error) {
        writeErrorLog("Saving an item's metadata failed", error);
        toast.error(t("server_admin.metadata_save_failed"));
        return false;
      }
      toast.success(t("server_admin.metadata_saved"));
      // The item sits in rows, grids and searches under keys of their own.
      void queryClient.invalidateQueries();
      return true;
    },
    [api, itemId, queryClient, t, userId],
  );

  /** The server works through it on its own time; this only asks for it. */
  const refresh = useCallback(
    async (replace: boolean) => {
      if (!api) return;
      try {
        await getLibraryApi(api).refreshItem({
          itemId,
          metadataRefreshMode: "FullRefresh",
          imageRefreshMode: "FullRefresh",
          replaceAllMetadata: replace,
          replaceAllImages: false,
        });
        toast.success(t("server_admin.refresh_started"));
      } catch (error) {
        writeErrorLog("Refreshing an item's metadata failed", error);
        toast.error(t("server_admin.refresh_failed"));
      }
    },
    [api, itemId, t],
  );

  return { ...query, save, refresh };
};
