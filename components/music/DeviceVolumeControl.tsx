import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Slider } from "react-native-awesome-slider";
import { useSharedValue } from "react-native-reanimated";
import { OutputButton } from "@/components/cast/OutputButton";
import { MacAirPlayButton } from "@/components/music/MacAirPlayButton";
import { WEB_PLAYER_VOLUME_WIDTH } from "@/constants/WebPlayer";
import { useNowPlayingVolume } from "@/hooks/useNowPlayingVolume";
import { useRemoteTarget } from "@/modules/mpv-player/src/cast";
import { isSystemVolumeAvailable } from "@/modules/system-volume";

/**
 * The wide player's volume on an iPad: the device's, as the phone's player
 * sets it, and where the sound goes (this device, a Cast receiver, AirPlay).
 * A browser has the player's own volume instead (WebVolumeControl).
 */
export const DeviceVolumeControl = () => {
  const { t } = useTranslation();
  // While a receiver is connected the volume keys go to the system, which
  // hands them to the Cast session.
  const isCastConnected = useRemoteTarget().state === "connected";
  const { volume, setVolume } = useNowPlayingVolume(isCastConnected);
  const min = useSharedValue(0);
  const max = useSharedValue(1);

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      {isSystemVolumeAvailable() && (
        <>
          <Ionicons name='volume-low' size={18} color='#a3a3a3' />
          <View
            accessibilityRole='adjustable'
            accessibilityLabel={t("cast.output.volume")}
            style={{ width: WEB_PLAYER_VOLUME_WIDTH, height: 40 }}
            className='justify-center'
          >
            <Slider
              theme={{
                maximumTrackTintColor: "rgba(255,255,255,0.2)",
                minimumTrackTintColor: "#fff",
              }}
              progress={volume}
              minimumValue={min}
              maximumValue={max}
              onSlidingComplete={setVolume}
              renderThumb={() => null}
              sliderHeight={6}
              containerStyle={{ borderRadius: 100 }}
              renderBubble={() => null}
            />
          </View>
        </>
      )}
      <OutputButton variant='inline' idleTint='#a3a3a3' />
      <MacAirPlayButton />
    </View>
  );
};
