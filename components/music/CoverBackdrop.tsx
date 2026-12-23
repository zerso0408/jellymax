import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import { Image } from "@/components/common/ServerImage";

const BLUR_RADIUS = 60;

/** A cover, blurred and dark, behind a page about it or its player. */
export const CoverBackdrop: React.FC<{
  /** Only a smear of colour is left of it: a small image does. */
  uri: string | null | undefined;
  /** What it fades into at the bottom: the page's own colour. */
  fadeTo: string;
  height?: number;
}> = ({ uri, fadeTo, height }) => {
  if (!uri) return null;
  return (
    <View
      pointerEvents='none'
      style={[
        StyleSheet.absoluteFill,
        { overflow: "hidden" },
        height ? { bottom: undefined, height } : null,
      ]}
    >
      <Image
        source={{ uri }}
        // Past the edges, where the blur would let the page show through.
        style={{ position: "absolute", inset: -BLUR_RADIUS * 2 }}
        contentFit='cover'
        blurRadius={BLUR_RADIUS}
        cachePolicy='memory-disk'
      />
      <LinearGradient
        colors={["rgba(0,0,0,0.55)", "rgba(0,0,0,0.75)", fadeTo]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
};
