import { Ionicons } from "@expo/vector-icons";
import { View } from "react-native";
import { CardWatchedCheck } from "@/components/cards/CardWatchedCheck";
import { Colors } from "@/constants/Colors";
import { seerrPosterBadge } from "@/utils/seerr/posterBadge";
import type { MediaStatus } from "@/utils/seerr/types";

const SIZE = 22;

/** The mark over a Seerr poster (seerrPosterBadge), top right as the library draws its check. */
export const SeerrPosterBadgeView: React.FC<{ status?: MediaStatus }> = ({
  status,
}) => {
  const badge = seerrPosterBadge(status);
  if (!badge) return null;
  if (badge.kind === "available") return <CardWatchedCheck />;
  return (
    <View
      testID='seerr-poster-badge'
      pointerEvents='none'
      style={{
        position: "absolute",
        top: 7,
        right: 7,
        width: SIZE,
        height: SIZE,
        borderRadius: SIZE / 2,
        // The dark glass of the library's count badge.
        backgroundColor: "rgba(0,0,0,0.6)",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons
        name={badge.icon}
        size={14}
        color={badge.icon === "checkmark" ? Colors.watched : "white"}
      />
    </View>
  );
};
