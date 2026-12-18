import { useTranslation } from "react-i18next";
import { type StyleProp, View, type ViewStyle } from "react-native";
import { Text } from "@/components/common/Text";
import { DISK_NEARLY_FULL_RATIO } from "@/constants/ServerAdmin";
import type { ServerDisk } from "@/utils/jellyfin/serverAdmin";

interface Props {
  disk: ServerDisk;
  /** Set by the ListGroup around it: the line under the row. */
  style?: StyleProp<ViewStyle>;
}

/** A disk of the server: the libraries on it and how full it is. */
export const ServerDiskRow: React.FC<Props> = ({ disk, style }) => {
  const { t } = useTranslation();
  const ratio = disk.usedBytes / disk.totalBytes;

  return (
    <View style={style} className='bg-neutral-900 px-4 py-3'>
      <Text>
        {disk.libraries.length > 0
          ? disk.libraries.join(", ")
          : t("server_admin.server_data")}
      </Text>
      <View className='h-2 my-2 rounded-full bg-neutral-700 overflow-hidden'>
        <View
          className={`h-2 rounded-full ${ratio >= DISK_NEARLY_FULL_RATIO ? "bg-red-600" : "bg-accent-600"}`}
          style={{ width: `${ratio * 100}%` }}
        />
      </View>
      <Text className='text-[12px] text-[#9899A1]'>
        {t("server_admin.disk_free", {
          free: (disk.totalBytes - disk.usedBytes).bytesToReadable(1),
          total: disk.totalBytes.bytesToReadable(1),
        })}
      </Text>
    </View>
  );
};
