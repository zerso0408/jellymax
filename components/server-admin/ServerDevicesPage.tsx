import type { DeviceInfoDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useTranslation } from "react-i18next";
import { ListGroup } from "@/components/list/ListGroup";
import { ListItem } from "@/components/list/ListItem";
import { ServerAdminScroll } from "@/components/server-admin/ServerAdminScroll";
import { ServerListState } from "@/components/server-admin/ServerListState";
import { useConfirmDelete } from "@/hooks/useConfirmDelete";
import { useServerDevices } from "@/hooks/useServerDevices";
import { formatServerDate } from "@/utils/jellyfin/serverAdmin";

/** The devices signed in to the server; a tap signs one out. */
export const ServerDevicesPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const confirm = useConfirmDelete();
  const { data: devices, isError, signOut, ownDeviceId } = useServerDevices();

  const nameOf = (device: DeviceInfoDto) =>
    device.CustomName || device.Name || device.AppName || "";

  const detailsOf = (device: DeviceInfoDto) =>
    [
      device.LastUserName,
      [device.AppName, device.AppVersion].filter(Boolean).join(" "),
      device.DateLastActivity &&
        formatServerDate(device.DateLastActivity, i18n.language),
    ]
      .filter(Boolean)
      .join(" · ");

  if (!devices?.length)
    return (
      <ServerAdminScroll>
        <ServerListState
          message={
            devices
              ? t("server_admin.no_devices")
              : isError
                ? t("server_admin.devices_unavailable")
                : undefined
          }
        />
      </ServerAdminScroll>
    );

  return (
    <ServerAdminScroll>
      <ListGroup>
        {devices.map((device) => {
          // Signing out this device is the profile page's job, which also
          // clears what the app holds.
          const isOwn = device.Id === ownDeviceId;
          return (
            <ListItem
              key={`${device.Id}-${device.LastUserId}`}
              title={nameOf(device)}
              subtitle={
                isOwn
                  ? `${t("server_admin.this_device")} · ${detailsOf(device)}`
                  : detailsOf(device)
              }
              showArrow={!isOwn}
              onPress={
                isOwn
                  ? undefined
                  : () =>
                      confirm({
                        title: t("server_admin.sign_out_device_confirm", {
                          name: nameOf(device),
                        }),
                        message: t("server_admin.sign_out_device_desc"),
                        confirmLabel: t("server_admin.sign_out_device"),
                        onConfirm: () => void signOut(device.Id ?? ""),
                      })
              }
            />
          );
        })}
      </ListGroup>
    </ServerAdminScroll>
  );
};
