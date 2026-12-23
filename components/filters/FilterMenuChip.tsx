import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { GlassChip } from "@/components/common/GlassChip";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";

/**
 * The one chip for every filter, with how many values they hold; it opens
 * them all in one sheet.
 */
export const FilterMenuChip = ({
  count,
  onPress,
  bare = false,
}: {
  count: number;
  onPress: () => void;
  /** In a header, which draws the glass round its buttons itself. */
  bare?: boolean;
}) => {
  const { t } = useTranslation();
  return (
    <TouchableOpacity
      accessibilityRole='button'
      accessibilityLabel={t("library.filters.title")}
      accessibilityValue={{ text: String(count) }}
      onPress={onPress}
      className={bare ? undefined : "mr-1"}
    >
      {/* Glass while no filter is on; on, the accent fill says so. */}
      {count > 0 ? (
        <View className='px-3 py-1.5 rounded-full flex-row items-center bg-accent-600'>
          <Ionicons name='options-outline' size={14} color={Colors.onPrimary} />
          <Text className='ml-1.5 text-xs font-semibold text-black'>
            {t("library.filters.title")}
          </Text>
          <View className='ml-1.5 bg-black rounded-full px-1.5'>
            <Text className='text-[10px] font-bold text-white'>{count}</Text>
          </View>
        </View>
      ) : bare ? (
        <View className='px-2 flex-row items-center'>
          <Ionicons name='options-outline' size={16} color='white' />
          <Text className='ml-1.5 text-sm font-semibold'>
            {t("library.filters.title")}
          </Text>
        </View>
      ) : (
        <GlassChip
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 12,
            paddingVertical: 6,
          }}
        >
          <Ionicons name='options-outline' size={14} color='white' />
          <Text className='ml-1.5 text-xs font-semibold'>
            {t("library.filters.title")}
          </Text>
        </GlassChip>
      )}
    </TouchableOpacity>
  );
};
