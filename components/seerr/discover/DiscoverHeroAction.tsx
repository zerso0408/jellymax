import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/common/Text";
import { Colors } from "@/constants/Colors";
import {
  type QuickRequestTitle,
  useSeerrQuickRequest,
} from "@/hooks/useSeerrQuickRequest";
import { MediaStatus } from "@/utils/seerr/types";

/**
 * What the Discover hero offers for its title: a request, or where the title
 * stands when there is nothing to ask for.
 */
export const DiscoverHeroAction: React.FC<{ title: QuickRequestTitle }> = ({
  title,
}) => {
  const { t } = useTranslation();
  const quickRequest = useSeerrQuickRequest();
  const status = title.item.mediaInfo?.status;

  if (status === MediaStatus.AVAILABLE) {
    return (
      <View
        className='rounded-full px-3 py-1 self-start'
        style={{ backgroundColor: Colors.watched }}
      >
        <Text className='text-xs font-semibold text-black'>
          {t("seerr.request_status.available")}
        </Text>
      </View>
    );
  }
  if (title.canRequest) {
    return (
      <TouchableOpacity
        testID='discover-hero-request'
        accessibilityRole='button'
        onPress={() => quickRequest.request(title)}
        className='rounded-full px-4 py-1.5 self-start'
        style={{ backgroundColor: Colors.primary }}
      >
        <Text className='text-sm font-semibold text-black'>
          {t("seerr.request_button")}
        </Text>
      </TouchableOpacity>
    );
  }
  // Asked for, or on its way: said instead of a button that would do nothing.
  const requested =
    status === MediaStatus.PENDING ||
    status === MediaStatus.PROCESSING ||
    status === MediaStatus.PARTIALLY_AVAILABLE;
  return requested ? (
    <View className='rounded-full px-3 py-1 bg-neutral-800 self-start'>
      <Text className='text-xs font-semibold'>
        {t("seerr.request_status.requested")}
      </Text>
    </View>
  ) : null;
};
