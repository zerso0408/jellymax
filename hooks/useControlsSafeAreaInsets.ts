import { useMemo } from "react";
import { type EdgeInsets } from "react-native-safe-area-context";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";
import { useWindowChromeInsets } from "@/hooks/useWindowChromeInsets";
import { useSettings } from "@/utils/atoms/settings";

const ZERO_INSETS: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * Returns safe-area insets to apply to in-player controls, honoring the
 * `safeAreaInControlsEnabled` user setting. When the setting is disabled,
 * returns zero insets so controls can sit flush against the screen edges.
 * Under the desktop app's window buttons they always start below those.
 */
export const useControlsSafeAreaInsets = (): EdgeInsets => {
  const { settings } = useSettings();
  const insets = useSafeAreaInsets();
  const chrome = useWindowChromeInsets();
  const base = settings.safeAreaInControlsEnabled ? insets : ZERO_INSETS;
  return useMemo(
    () => (chrome.top ? { ...base, top: base.top + chrome.top } : base),
    [base, chrome.top],
  );
};
