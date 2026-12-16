import type { Ionicons } from "@expo/vector-icons";
import type { PushNotificationKind } from "@/utils/notificationHistory";

/** The tile a kind of notification gets in the list, in the colours of iOS's own. */
export const NOTIFICATION_KIND_TILES: Record<
  PushNotificationKind,
  { icon: keyof typeof Ionicons.glyphMap; color: string }
> = {
  Episode: { icon: "tv", color: "#0A84FF" },
  Request: { icon: "checkmark-done", color: "#30D158" },
  RequestApproved: { icon: "thumbs-up", color: "#30D158" },
  RequestDeclined: { icon: "close", color: "#FF453A" },
  NewRequest: { icon: "person-add", color: "#BF5AF2" },
  Watchlist: { icon: "bookmark", color: "#FF9F0A" },
  Other: { icon: "notifications", color: "#8E8E93" },
};
