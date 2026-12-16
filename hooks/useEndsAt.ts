import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ENDS_AT_REFRESH_INTERVAL } from "@/constants/Playback";

const TICKS_PER_MS = 10_000;

/**
 * When the item ends if it is played now: from the resume point when there is
 * one, as Play would start there. Null without a runtime.
 */
export const endsAtDate = (
  runTimeTicks: number | null | undefined,
  positionTicks: number | null | undefined,
  now: number,
): Date | null => {
  if (!runTimeTicks || runTimeTicks <= 0) return null;
  const remaining = Math.max(runTimeTicks - (positionTicks ?? 0), 0);
  return new Date(now + remaining / TICKS_PER_MS);
};

/**
 * The item page's "Ends at 22:45", refreshed every minute while the page is
 * open. Null for an item with no runtime.
 */
export const useEndsAt = (
  runTimeTicks: number | null | undefined,
  positionTicks: number | null | undefined,
): string | null => {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!runTimeTicks) return;
    const id = setInterval(() => setNow(Date.now()), ENDS_AT_REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, [runTimeTicks]);

  const date = endsAtDate(runTimeTicks, positionTicks, now);
  if (!date) return null;
  return t("player.ends_at", {
    time: date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  });
};
