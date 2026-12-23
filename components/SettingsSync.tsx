import { useSettingsSync } from "@/hooks/useSettingsSync";

/**
 * Runs the settings sync. A component of its own, since it follows every
 * setting and the root layout would draw the whole app again with it.
 */
export const SettingsSync = () => {
  useSettingsSync();
  return null;
};
