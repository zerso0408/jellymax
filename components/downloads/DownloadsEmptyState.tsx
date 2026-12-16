import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";

/**
 * What the page shows with nothing downloaded: what downloads are for, and
 * where they start, instead of one grey line.
 */
export const DownloadsEmptyState: React.FC = () => {
  const { t } = useTranslation();
  return (
    <View
      testID='downloads-empty'
      className='flex items-center px-10 pt-16 pb-8'
    >
      <Ionicons name='arrow-down-circle-outline' size={64} color='#525252' />
      <Text className='text-xl font-bold mt-4 text-center'>
        {t("home.downloads.empty.title")}
      </Text>
      <Text className='text-neutral-400 mt-2 text-center'>
        {t("home.downloads.empty.hint")}
      </Text>
    </View>
  );
};
