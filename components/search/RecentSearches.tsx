import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { GlassChip } from "@/components/common/GlassChip";
import { HoverTouchable } from "@/components/common/HoverTouchable";
import { Text } from "@/components/common/Text";
import { useLargeWindow } from "@/hooks/useLargeWindow";

/**
 * The user's last searches, a tap searches again; "Clear" forgets them. A
 * list on a phone, small buttons side by side in a large window.
 */
export const RecentSearches: React.FC<{
  searches: string[];
  onPick: (query: string) => void;
  onClear: () => void;
}> = ({ searches, onPick, onClear }) => {
  const { t } = useTranslation();
  const { isLarge } = useLargeWindow();
  if (searches.length === 0) return null;
  return (
    <View className='px-4 mb-6'>
      <View className='flex flex-row items-center justify-between mb-1'>
        <Text className='text-lg font-bold'>{t("search.recent_searches")}</Text>
        <TouchableOpacity
          onPress={onClear}
          accessibilityRole='button'
          hitSlop={8}
        >
          <Text className='text-accent-400'>{t("search.clear_recent")}</Text>
        </TouchableOpacity>
      </View>
      {isLarge ? (
        <View className='flex-row flex-wrap mt-1' style={{ gap: 8 }}>
          {searches.map((query) => (
            <HoverTouchable
              key={query}
              onPress={() => onPick(query)}
              accessibilityRole='button'
              style={{ maxWidth: 280 }}
            >
              <GlassChip
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 16,
                  minHeight: 40,
                }}
              >
                <Ionicons name='time-outline' size={16} color='#9CA3AF' />
                <Text numberOfLines={1} className='ml-2 flex-shrink'>
                  {query}
                </Text>
              </GlassChip>
            </HoverTouchable>
          ))}
        </View>
      ) : (
        searches.map((query) => (
          <TouchableOpacity
            key={query}
            onPress={() => onPick(query)}
            accessibilityRole='button'
            className='flex flex-row items-center border-b border-neutral-900'
            style={{ minHeight: 44 }}
          >
            <Ionicons name='time-outline' size={18} color='#9CA3AF' />
            <Text numberOfLines={1} className='ml-3 flex-1'>
              {query}
            </Text>
            <Ionicons
              name='arrow-up-outline'
              size={16}
              color='#6B7280'
              style={{ transform: [{ rotate: "-45deg" }] }}
            />
          </TouchableOpacity>
        ))
      )}
    </View>
  );
};
