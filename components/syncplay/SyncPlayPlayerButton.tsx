import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { TouchableOpacity } from "react-native";
import { ICON_SIZES } from "@/components/video-player/controls/constants";
import { Colors } from "@/constants/Colors";
import { useSyncPlaySheet } from "@/hooks/useSyncPlaySheet";

/** The group in the web player's bar: its queue, its modes and the way out. */
export function SyncPlayPlayerButton() {
  const { t } = useTranslation();
  const openSyncPlay = useSyncPlaySheet();
  return (
    <TouchableOpacity
      testID='syncplay-player-open'
      accessibilityRole='button'
      accessibilityLabel={t("syncplay.title")}
      onPress={() => openSyncPlay()}
      className='aspect-square flex flex-col rounded-xl items-center justify-center p-2'
    >
      <Ionicons
        name='people'
        size={ICON_SIZES.HEADER}
        color={Colors.primaryLight}
      />
    </TouchableOpacity>
  );
}
