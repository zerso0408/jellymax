import { Ionicons } from "@expo/vector-icons";
import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View, type ViewProps } from "react-native";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import useRouter from "@/hooks/useAppRouter";
import { episodeNumberLabel } from "@/utils/episodeLabel";

interface Props extends ViewProps {
  /** "Ends at 22:45", after the year. */
  endsAt?: string | null;
  item: BaseItemDto;
}

export const EpisodeTitleHeader: React.FC<Props> = ({
  item,
  endsAt,
  ...props
}) => {
  const router = useRouter();
  const { t } = useTranslation();

  return (
    <View {...props}>
      <Text className='font-bold text-2xl' selectable>
        {item?.Name}
      </Text>
      {/* The series, its season and the episode in one line that opens the
          series at this season: the way back up, where the eye starts. */}
      <TouchableOpacity
        testID='episode-series-link'
        accessibilityRole='link'
        disabled={!item.SeriesId}
        onPress={() => {
          router.push(
            `/(auth)/series/${item.SeriesId}?seasonIndex=${item?.ParentIndexNumber}`,
          );
        }}
        className='flex flex-row items-center self-start mb-1'
        style={{ minHeight: 28 }}
      >
        <Text numberOfLines={1} className='shrink'>
          {item.SeriesName ? (
            <Text className='font-semibold text-accent-400'>
              {`${item.SeriesName} · `}
            </Text>
          ) : null}
          <Text className='text-neutral-400'>
            {item.SeasonName ? `${item.SeasonName} · ` : ""}
            {episodeNumberLabel(t, item.IndexNumber)}
          </Text>
        </Text>
        <Ionicons
          name='chevron-forward'
          size={14}
          color={Colors.primaryLight}
          style={{ marginLeft: 4 }}
        />
      </TouchableOpacity>
      <Text className='opacity-50'>
        {[item?.ProductionYear, endsAt].filter(Boolean).join(" · ")}
      </Text>
    </View>
  );
};
