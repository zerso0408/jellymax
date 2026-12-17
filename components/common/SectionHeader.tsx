import { Ionicons } from "@expo/vector-icons";
import { TouchableOpacity, View } from "react-native";
import { Colors } from "@/constants/Colors";
import { Text } from "./Text";

type Props = {
  title: string;
  actionLabel?: string;
  actionDisabled?: boolean;
  onPressAction?: () => void;
  /** Drawn at the end of the row — a count pill, a small action. */
  accessory?: React.ReactNode;
  /** Makes the title a button with a chevron, as the TV and Music apps do. */
  onPressTitle?: () => void;
};

export const SectionHeader: React.FC<Props> = ({
  title,
  actionLabel,
  actionDisabled = false,
  onPressAction,
  accessory,
  onPressTitle,
}) => {
  const shouldShowAction = Boolean(actionLabel) && Boolean(onPressAction);

  return (
    <View className='px-4 flex flex-row items-center justify-between mb-2'>
      {onPressTitle ? (
        <TouchableOpacity
          onPress={onPressTitle}
          accessibilityRole='button'
          accessibilityLabel={title}
          className='flex-row items-center flex-shrink'
          hitSlop={8}
        >
          <Text
            numberOfLines={1}
            className='text-lg font-bold text-neutral-100 flex-shrink'
          >
            {title}
          </Text>
          <Ionicons
            name='chevron-forward'
            size={18}
            color='rgba(255,255,255,0.55)'
            style={{ marginLeft: 2, marginTop: 1 }}
          />
        </TouchableOpacity>
      ) : (
        <Text className='text-lg font-bold text-neutral-100'>{title}</Text>
      )}
      {accessory}
      {shouldShowAction && (
        <TouchableOpacity
          onPress={onPressAction}
          disabled={actionDisabled}
          accessibilityRole='button'
          accessibilityLabel={actionLabel}
          className='py-1 pl-3'
        >
          <Text
            style={{
              color: actionDisabled ? "rgba(255,255,255,0.4)" : Colors.primary,
            }}
          >
            {actionLabel}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};
