import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { View, type ViewProps } from "react-native";
import { Text } from "@/components/common/Text";

interface Props extends ViewProps {
  /** "Ends at 22:45", after the year. */
  endsAt?: string | null;
  item: BaseItemDto;
}

export const MoviesTitleHeader: React.FC<Props> = ({
  item,
  endsAt,
  ...props
}) => {
  return (
    <View {...props}>
      <Text selectable className='font-bold text-2xl mb-1'>
        {item?.Name}
      </Text>
      <Text className='opacity-50'>
        {[item?.ProductionYear, endsAt].filter(Boolean).join(" · ")}
      </Text>
    </View>
  );
};
