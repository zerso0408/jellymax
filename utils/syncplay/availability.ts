import { Platform } from "react-native";
import { isNativePlayerSyncPlayAvailable } from "@/modules/mpv-player";
import {
  isNativePlayerSupported,
  isNativePlayerSupportedAndroidTV,
  isNativePlayerSupportedTV,
} from "@/utils/atoms/settings";

/**
 * On phones and TV, SyncPlay plays in the presented native player only: its
 * scheduler owns the command deadlines. That player needs tvOS 26, so an older
 * Apple TV gets no SyncPlay at all instead of a group it can join and never
 * play in. The browser and the desktop app have no native player: there the
 * player screen follows the group itself (hooks/useWebSyncPlayPlayer.ts).
 */
export const isSyncPlayAvailable = (): boolean =>
  Platform.OS === "web" ||
  ((isNativePlayerSupported ||
    isNativePlayerSupportedTV ||
    isNativePlayerSupportedAndroidTV) &&
    isNativePlayerSyncPlayAvailable());
