import { useMemo } from "react";
import { Platform } from "react-native";
import { SETTINGS_CATEGORIES } from "@/constants/SettingsSearch";
import { useMyNotifications } from "@/hooks/useMyNotifications";
import { downloadsSupported } from "@/utils/downloadsSupported";

/**
 * The settings screens this server and device offer: notifications need the plugin's answer, and
 * audiobooks and books a phone. Home screen is always there: its rows editor needs Home Screen
 * Sections, its display settings do not.
 */
export const useSettingsCategories = () => {
  const { supported: notificationsSupported, mine: notifications } =
    useMyNotifications();
  return useMemo(
    () =>
      SETTINGS_CATEGORIES.filter((category) => {
        // Push needs a device token, which a browser tab never gets.
        if (category.id === "notifications")
          return (
            Platform.OS !== "web" &&
            notificationsSupported &&
            notifications !== undefined
          );
        if (category.id === "audiobooks" || category.id === "books")
          return !Platform.isTV;
        if (category.id === "downloads") return downloadsSupported;
        return true;
      }),
    [notificationsSupported, notifications],
  );
};
