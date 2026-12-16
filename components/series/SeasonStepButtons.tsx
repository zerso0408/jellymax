import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/common/Text";

interface Props {
  previous?: BaseItemDto;
  next?: BaseItemDto;
  onSelect: (season: BaseItemDto) => void;
}

/**
 * The phone's step to the season before or after the one on screen, at the
 * end of its episodes: finishing a season, the next is one tap away.
 */
export const SeasonStepButtons: React.FC<Props> = ({
  previous,
  next,
  onSelect,
}) => {
  const { t } = useTranslation();
  if (!previous && !next) return null;

  return (
    <View className='flex-row items-center justify-between mt-2 mb-4'>
      {previous ? (
        <TouchableOpacity
          accessibilityRole='button'
          accessibilityLabel={`${t("item_card.previous_season")}: ${previous.Name ?? ""}`}
          onPress={() => onSelect(previous)}
          className='flex-row items-center py-3 pr-4'
        >
          <Ionicons name='chevron-back' size={18} color='#A3A3A3' />
          <Text numberOfLines={1} className='ml-1 text-sm text-neutral-400'>
            {previous.Name}
          </Text>
        </TouchableOpacity>
      ) : (
        <View />
      )}
      {next && (
        <TouchableOpacity
          accessibilityRole='button'
          accessibilityLabel={`${t("item_card.next_season")}: ${next.Name ?? ""}`}
          onPress={() => onSelect(next)}
          className='flex-row items-center py-3 pl-4 pr-3 rounded-full bg-neutral-800'
        >
          <View className='mr-1'>
            <Text className='text-[10px] uppercase text-neutral-400'>
              {t("item_card.next_season")}
            </Text>
            <Text numberOfLines={1} className='text-sm font-semibold'>
              {next.Name}
            </Text>
          </View>
          <Ionicons name='chevron-forward' size={18} color='#FFFFFF' />
        </TouchableOpacity>
      )}
    </View>
  );
};
