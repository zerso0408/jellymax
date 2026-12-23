// First: NativeWind must pick its output before any styled module registers.
import "./utils/nativewindOutput";
// react-native-web leaves Platform.isTV undefined.
import "./utils/webPlatform";
// Safari has no requestIdleCallback, which pages put work off for.
import "./utils/webIdleCallback";
// The browser's Alert.alert does nothing; ours shows a dialog.
import "./utils/webAlert";
// The browser's focus ring and scroll bars, in the app's colors.
import "./utils/webStyles";
// Arrows on a row under the mouse, whose wheel scrolls the page.
import "./utils/webRowArrows";
import { Platform } from "react-native";
import "expo-router/entry";

// TrackPlayer is not supported on tvOS
if (!Platform.isTV) {
  const TrackPlayer = require("react-native-track-player").default;
  TrackPlayer.registerPlaybackService(
    () => require("./services/PlaybackService").PlaybackService,
  );
}
