import { requireOptionalNativeModule } from "expo";
import { Dimensions, PixelRatio, Platform } from "react-native";

/** The screen this device plays on. */
export type DisplayInfo = {
  /** Its size in physical pixels; missing when it is not known. */
  screen?: { width: number; height: number };
  /** Whether it shows HDR; false when that is not known. */
  hdrScreen: boolean;
};

/**
 * What the MpvPlayer native module says of the display: the size and HDR on
 * Android, HDR alone on Apple. A binary older than the function has neither.
 */
type DisplayProbe = {
  displayCapabilities?: () => {
    width?: number;
    height?: number;
    hdr?: boolean;
  } | null;
};

const probeDisplay = () => {
  try {
    return (
      requireOptionalNativeModule<DisplayProbe>(
        "MpvPlayer",
      )?.displayCapabilities?.() ?? {}
    );
  } catch {
    return {};
  }
};

const readBrowserDisplay = (): DisplayInfo => {
  if (typeof window === "undefined" || !window.screen?.width) {
    return { hdrScreen: false };
  }
  // CSS pixels, which Windows' display scaling makes fewer than the screen has.
  const ratio = window.devicePixelRatio || 1;
  return {
    screen: {
      width: window.screen.width * ratio,
      height: window.screen.height * ratio,
    },
    hdrScreen: window.matchMedia?.("(dynamic-range: high)").matches ?? false,
  };
};

/** Read anew each time: a window moves to another monitor, a TV box to another TV. */
export const readDisplay = (): DisplayInfo => {
  if (Platform.OS === "web") return readBrowserDisplay();
  const { width, height, hdr } = probeDisplay();
  const hdrScreen = hdr === true;
  if (width && height) return { screen: { width, height }, hdrScreen };
  // Android TV draws the app in 1080p on a 4K panel too, so what React Native
  // measures there says nothing of the panel.
  if (Platform.OS === "android" && Platform.isTV) return { hdrScreen };
  const points = Dimensions.get("screen");
  const ratio = PixelRatio.get();
  return {
    screen: { width: points.width * ratio, height: points.height * ratio },
    hdrScreen,
  };
};
