import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import { getStorageStats } from "@/providers/AudioStorage";
import { useDownload } from "@/providers/DownloadProvider";
import { storageShares } from "@/utils/storageUsage";

/** How often the bar reads the volume again while something downloads. */
const WHILE_DOWNLOADING_REFRESH_MS = 5_000;

const OTHER_COLOR = "#6B7280";
const FREE_COLOR = "#262626";

const Legend: React.FC<{ color: string; label: string }> = ({
  color,
  label,
}) => (
  <View className='flex flex-row items-center mr-3'>
    <View
      style={{
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: color,
        marginRight: 4,
      }}
    />
    <Text className='text-xs text-neutral-400'>{label}</Text>
  </View>
);

/**
 * The device's storage as the iPhone's settings show it: one bar with what
 * the downloads take, what everything else takes, and what is left. The
 * downloads are the videos and the downloaded songs.
 */
export const DownloadsStorageBar: React.FC = () => {
  const { t } = useTranslation();
  const { appSizeUsage, processes } = useDownload();
  const downloading = (processes?.length ?? 0) > 0;

  const { data } = useQuery({
    // Under "appSize", so what clears the settings' bar clears this one too.
    queryKey: ["appSize", "downloads"],
    queryFn: async () => {
      const usage = await appSizeUsage();
      const music = getStorageStats().permanentSize;
      return {
        total: usage.total,
        remaining: usage.remaining,
        downloads: usage.appSize + music,
      };
    },
    // A growing file moves the bar; at rest there is nothing to follow.
    refetchInterval: downloading ? WHILE_DOWNLOADING_REFRESH_MS : false,
    gcTime: 0,
  });

  const shares = data ? storageShares(data) : null;
  if (!data || !shares) return null;

  return (
    <View testID='downloads-storage-bar'>
      <View className='flex flex-row items-baseline justify-between mb-2'>
        <Text className='font-semibold'>
          {t("home.downloads.storage.downloads_size", {
            size: data.downloads.bytesToReadable(),
          })}
        </Text>
        <Text className='text-sm text-neutral-400'>
          {t("home.downloads.storage.free", {
            size: data.remaining.bytesToReadable(),
          })}
        </Text>
      </View>
      <View
        className='flex flex-row overflow-hidden rounded-md'
        style={{ height: 10, backgroundColor: FREE_COLOR }}
      >
        <View
          style={{
            width: `${shares.downloads * 100}%`,
            backgroundColor: Colors.primary,
          }}
        />
        <View
          style={{
            width: `${shares.other * 100}%`,
            backgroundColor: OTHER_COLOR,
          }}
        />
      </View>
      <View className='flex flex-row mt-2'>
        <Legend
          color={Colors.primary}
          label={t("home.downloads.storage.legend_downloads")}
        />
        <Legend
          color={OTHER_COLOR}
          label={t("home.downloads.storage.legend_other")}
        />
        <Legend
          color={FREE_COLOR}
          label={t("home.downloads.storage.legend_free")}
        />
      </View>
    </View>
  );
};
