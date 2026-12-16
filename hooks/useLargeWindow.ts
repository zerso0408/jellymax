import { useWindowDimensions } from "react-native";
import {
  LARGE_WINDOW_CARD_SCALE_BASE,
  LARGE_WINDOW_CARD_SCALE_MAX,
  LARGE_WINDOW_MIN_SIDE,
} from "@/constants/HomeLayout";

/** Whether a window of this size gets the large-window layout. */
export const isLargeWindow = (width: number, height: number) =>
  Math.min(width, height) >= LARGE_WINDOW_MIN_SIDE;

/** How much the cards grow in a window of this size; 1 on a phone. */
export const cardScaleFor = (width: number, height: number) =>
  isLargeWindow(width, height)
    ? Math.min(
        LARGE_WINDOW_CARD_SCALE_MAX,
        Math.max(1, Math.min(width, height) / LARGE_WINDOW_CARD_SCALE_BASE),
      )
    : 1;

/**
 * The large-window layout of iPad and Mac (and of an unfolded foldable), from
 * the window rather than the device: an iPad app in a narrow Split View slot
 * keeps the phone layout.
 */
export const useLargeWindow = () => {
  const { width, height } = useWindowDimensions();
  return {
    isLarge: isLargeWindow(width, height),
    cardScale: cardScaleFor(width, height),
  };
};
