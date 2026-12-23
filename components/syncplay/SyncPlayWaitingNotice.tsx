import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { useSyncPlay } from "@/providers/SyncPlayProvider";

/**
 * Says why nothing moves in the web player: the group holds until every
 * member has loaded.
 */
export function SyncPlayWaitingNotice() {
  const { t } = useTranslation();
  const { groupState } = useSyncPlay();
  if (groupState !== "Waiting") return null;
  return (
    <View
      testID='syncplay-waiting'
      pointerEvents='none'
      style={{
        position: "absolute",
        alignSelf: "center",
        bottom: 120,
        // Over the loading screen, which comes after it.
        zIndex: 1,
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 10,
        backgroundColor: "rgba(0,0,0,0.75)",
      }}
    >
      <Text style={{ color: "white", fontSize: 14 }}>
        {t("syncplay.states.Waiting")}
      </Text>
    </View>
  );
}
