import { Ionicons } from "@expo/vector-icons";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import type { PushNotificationEntry } from "@/utils/notificationHistory";
import { NOTIFICATION_KIND_TILES } from "./notificationKinds";

type Props = {
  entry: PushNotificationEntry;
  /** The clock time, or the day for an older one; the caller knows the locale. */
  when: string;
  unread: boolean;
  /** Undefined when the notification opens nothing, which leaves the row still. */
  onPress?: () => void;
};

/** One notification: what it was about as a coloured tile, then its words. */
export const NotificationRow: React.FC<Props> = ({
  entry,
  when,
  unread,
  onPress,
}) => {
  const tile = NOTIFICATION_KIND_TILES[entry.kind];
  return (
    <TouchableOpacity
      testID={`notification-${entry.key}`}
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? "button" : undefined}
      className='flex flex-row px-4 py-3'
    >
      <View
        className='items-center justify-center mr-3 mt-0.5'
        style={{
          width: 36,
          height: 36,
          borderRadius: 8,
          backgroundColor: tile.color,
        }}
      >
        <Ionicons name={tile.icon} size={20} color='white' />
      </View>
      <View className='flex-1'>
        <View className='flex flex-row items-center'>
          <Text className='flex-1 font-semibold' numberOfLines={1}>
            {entry.title}
          </Text>
          <Text className='text-xs text-neutral-500 ml-2'>{when}</Text>
          {unread && (
            <View
              testID='notification-unread'
              className='ml-2'
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: Colors.primary,
              }}
            />
          )}
        </View>
        {!!entry.body && (
          <Text className='text-neutral-400 mt-0.5' numberOfLines={3}>
            {entry.body}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
};
