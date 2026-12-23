import { Platform, useWindowDimensions } from "react-native";
import { WEB_AUDIO_MIN_WINDOW } from "@/constants/WebAudioPlayers";

/**
 * Whether the music and audiobook players take the wide layout: the cover
 * beside the queue or the chapters, every control in one bar at the bottom.
 * A browser or desktop window wide enough, and an iPad: its sheet of a phone's
 * player left most of the screen empty.
 */
export const useWideAudioPlayer = (): boolean => {
  const { width } = useWindowDimensions();
  const wideDevice =
    Platform.OS === "web" ||
    (Platform.OS === "ios" && Platform.isPad === true && !Platform.isTV);
  return wideDevice && width >= WEB_AUDIO_MIN_WINDOW;
};
