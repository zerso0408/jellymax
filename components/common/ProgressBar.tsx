import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import React, { useMemo } from "react";
import { Platform, View } from "react-native";
import { scaleSize } from "@/utils/scaleSize";

/** How far the TV capsule stands in from the cover's edges. */
const TV_PROGRESS_INSET = scaleSize(12);
const TV_PROGRESS_HEIGHT = scaleSize(6);

interface ProgressBarProps {
  item: BaseItemDto;
}

/**
 * How far through an item the user is, 0-100. A live TV program has no watch
 * state, so it reports how much of its air time has elapsed instead.
 */
export const getItemProgressPercentage = (item: BaseItemDto): number => {
  if (item.Type === "Program") {
    if (!item.StartDate || !item.EndDate) {
      return 0;
    }
    const startDate = new Date(item.StartDate);
    const endDate = new Date(item.EndDate);
    const now = new Date();
    const total = endDate.getTime() - startDate.getTime();
    if (total <= 0) {
      return 0;
    }
    const elapsed = now.getTime() - startDate.getTime();
    return (elapsed / total) * 100;
  }
  return item.UserData?.PlayedPercentage || 0;
};

export const ProgressBar: React.FC<ProgressBarProps> = ({ item }) => {
  const progress = useMemo(() => getItemProgressPercentage(item), [item]);

  if (progress <= 0) {
    return null;
  }

  // On TV a capsule inset in the cover, as the phone's hero card draws it,
  // in place of a strip along the cover's edge.
  if (Platform.isTV) {
    return (
      <View
        pointerEvents='none'
        style={{
          position: "absolute",
          left: TV_PROGRESS_INSET,
          right: TV_PROGRESS_INSET,
          bottom: TV_PROGRESS_INSET,
          height: TV_PROGRESS_HEIGHT,
          borderRadius: TV_PROGRESS_HEIGHT / 2,
          backgroundColor: "rgba(255,255,255,0.25)",
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: `${Math.min(progress, 100)}%`,
            minWidth: TV_PROGRESS_HEIGHT,
            height: "100%",
            borderRadius: TV_PROGRESS_HEIGHT / 2,
            backgroundColor: "rgba(255,255,255,0.9)",
          }}
        />
      </View>
    );
  }

  return (
    <>
      <View
        className={
          "absolute bottom-0 left-0 h-1 bg-neutral-700 opacity-80 w-full"
        }
      />
      <View
        style={{ width: `${progress}%` }}
        className='absolute bottom-0 left-0 h-1 bg-accent-600'
      />
    </>
  );
};
