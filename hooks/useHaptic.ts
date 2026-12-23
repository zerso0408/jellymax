import { useAtomValue } from "jotai";
import { selectAtom } from "jotai/utils";
import { useCallback, useMemo } from "react";
import { Platform } from "react-native";
import { effectiveSettingsAtom } from "@/utils/atoms/settings";

const Haptics = !Platform.isTV ? require("expo-haptics") : null;

export type HapticFeedbackType =
  | "light"
  | "medium"
  | "heavy"
  | "selection"
  | "success"
  | "warning"
  | "error";

// One setting rather than all: providers and rows run this, and drew again
// with whatever setting changed.
const hapticsOffAtom = selectAtom(
  effectiveSettingsAtom,
  (settings) => settings.disableHapticFeedback,
);

export const useHaptic = (feedbackType: HapticFeedbackType = "selection") => {
  const hapticsOff = useAtomValue(hapticsOffAtom);
  const isTv = Platform.isTV;
  const isDisabled = isTv || !Haptics || hapticsOff || Platform.OS === "web";

  const createHapticHandler = useCallback(
    (type: typeof Haptics.ImpactFeedbackStyle) => {
      if (!Haptics || !type) return () => {};
      return () => Haptics.impactAsync(type);
    },
    [],
  );

  const createNotificationFeedback = useCallback(
    (type: typeof Haptics.NotificationFeedbackType) => {
      if (!Haptics || !type) return () => {};
      return () => Haptics.notificationAsync(type);
    },
    [],
  );

  const hapticHandlers = useMemo(() => {
    if (!Haptics) {
      return {
        light: () => {},
        medium: () => {},
        heavy: () => {},
        selection: () => {},
        success: () => {},
        warning: () => {},
        error: () => {},
      };
    }

    return {
      light: createHapticHandler(Haptics.ImpactFeedbackStyle.Light),
      medium: createHapticHandler(Haptics.ImpactFeedbackStyle.Medium),
      heavy: createHapticHandler(Haptics.ImpactFeedbackStyle.Heavy),
      selection: Haptics.selectionAsync,
      success: createNotificationFeedback(
        Haptics.NotificationFeedbackType.Success,
      ),
      warning: createNotificationFeedback(
        Haptics.NotificationFeedbackType.Warning,
      ),
      error: createNotificationFeedback(Haptics.NotificationFeedbackType.Error),
    };
  }, [createHapticHandler, createNotificationFeedback]);

  if (hapticsOff) {
    return () => {};
  }
  return isDisabled ? () => {} : hapticHandlers[feedbackType];
};
