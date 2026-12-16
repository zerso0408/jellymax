import type { TFunction } from "i18next";
import {
  type StillWatchingPreset,
  StillWatchingPresets,
} from "@/constants/StillWatching";
import { coerceStillWatchingPreset } from "@/utils/stillWatching";

export const stillWatchingPresetLabel = (
  t: TFunction,
  value: StillWatchingPreset,
): string => {
  // Labelled as it acts: a value this build does not know as its nearest.
  const preset = coerceStillWatchingPreset(value) ?? "disabled";
  if (preset === "disabled") return t("home.settings.other.disabled");
  // "Short" alone said nothing of when the question comes: after how many
  // episodes in a row, someone may have fallen asleep.
  return t("home.settings.other.still_watching_preset_with_count", {
    preset: t(`home.settings.other.still_watching_presets.${preset}`),
    count: StillWatchingPresets[preset].episodes,
  });
};
