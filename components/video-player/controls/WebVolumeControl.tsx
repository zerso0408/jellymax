import { useAtomValue } from "jotai";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Slider } from "react-native-awesome-slider";
import { useSharedValue } from "react-native-reanimated";
import { WEB_PLAYER_VOLUME_WIDTH } from "@/constants/WebPlayer";
import {
  setWebPlayerVolume,
  toggleWebPlayerMute,
  webPlayerMutedAtom,
  webPlayerVolumeAtom,
} from "@/utils/atoms/webPlayerVolume";
import { WebBarButton } from "./WebBarButton";

/** The player's own volume: a button to mute and a slider beside it. */
export const WebVolumeControl = () => {
  const { t } = useTranslation();
  const volume = useAtomValue(webPlayerVolumeAtom);
  const muted = useAtomValue(webPlayerMutedAtom);
  const shown = muted ? 0 : volume;
  const progress = useSharedValue(shown);
  const min = useSharedValue(0);
  const max = useSharedValue(1);

  useEffect(() => {
    progress.value = shown;
  }, [progress, shown]);

  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <WebBarButton
        testID='web-player-mute'
        icon={
          shown <= 0 ? "volume-off" : shown < 0.5 ? "volume-down" : "volume-up"
        }
        label={shown <= 0 ? t("cast.output.unmute") : t("cast.output.mute")}
        onPress={toggleWebPlayerMute}
      />
      <View
        accessibilityRole='adjustable'
        accessibilityLabel={t("cast.output.volume")}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(shown * 100) }}
        style={{
          width: WEB_PLAYER_VOLUME_WIDTH,
          height: 40,
          justifyContent: "center",
          marginLeft: 4,
          marginRight: 12,
        }}
      >
        <Slider
          progress={progress}
          minimumValue={min}
          maximumValue={max}
          onValueChange={setWebPlayerVolume}
          onSlidingComplete={setWebPlayerVolume}
          sliderHeight={5}
          thumbWidth={13}
          disableTrackFollow={false}
          renderBubble={() => null}
          containerStyle={{ borderRadius: 100 }}
          theme={{
            maximumTrackTintColor: "rgba(255,255,255,0.3)",
            minimumTrackTintColor: "#fff",
          }}
        />
      </View>
    </View>
  );
};
