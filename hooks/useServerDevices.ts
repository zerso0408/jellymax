import { getDeviceApi } from "@jellyfin/sdk/lib/utils/api/device-api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner-native";
import { useAdminApi } from "@/hooks/useServerAdmin";
import { writeErrorLog } from "@/utils/log";

/** The devices signed in to the server, the last used first. */
export const useServerDevices = () => {
  const { api, enabled } = useAdminApi();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["server-admin", "devices", api?.basePath],
    queryFn: async () => {
      const devices = (await getDeviceApi(api!).getDevices()).data.Items ?? [];
      return devices.sort((a, b) =>
        (b.DateLastActivity ?? "").localeCompare(a.DateLastActivity ?? ""),
      );
    },
    enabled,
  });

  const signOut = useCallback(
    async (deviceId: string) => {
      if (!api) return;
      try {
        await getDeviceApi(api).deleteDevice({ id: [deviceId] });
      } catch (error) {
        writeErrorLog("Signing out a device failed", error);
        toast.error(t("server_admin.sign_out_device_failed"));
      }
      await queryClient.invalidateQueries({
        queryKey: ["server-admin", "devices"],
      });
    },
    [api, queryClient, t],
  );

  return { ...query, signOut, ownDeviceId: api?.deviceInfo.id };
};
