import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";

/**
 * The downloaded songs, as one line: the music storage keeps each file by its
 * id and size only, with no title or cover to draw a row of cards from on a
 * page that works offline.
 */
export const DownloadedMusicSummary: React.FC<{
  count: number;
  size: number;
}> = ({ count, size }) => {
  const { t } = useTranslation();
  if (count <= 0) return null;
  return (
    <View className='px-4 mb-4'>
      <Text className='text-lg font-bold mb-2'>
        {t("home.downloads.music")}
      </Text>
      <View
        testID='downloaded-music'
        className='flex flex-row items-center rounded-2xl bg-neutral-900 p-4'
      >
        <Ionicons name='musical-notes' size={22} color='#A3A3A3' />
        <Text className='ml-3 flex-1'>
          {t("home.downloads.music_summary", {
            count,
            size: size.bytesToReadable(),
          })}
        </Text>
      </View>
    </View>
  );
};
