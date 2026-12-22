import { View } from "react-native";
import { WEB_PLAYER_SEGMENT_COLOR } from "@/constants/WebPlayer";

interface Props {
  /** Where each one starts and how long it is, as shares of the whole. */
  segments: { left: number; width: number }[];
  height: number;
}

/** The intro and the credits, marked over the timeline; clicks go through. */
export const TimelineSegments: React.FC<Props> = ({ segments, height }) => {
  if (segments.length === 0) return null;
  return (
    <View
      pointerEvents='none'
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        height,
        borderRadius: 100,
        overflow: "hidden",
      }}
    >
      {segments.map(({ left, width }) => (
        <View
          key={left}
          testID='timeline-segment'
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${left * 100}%`,
            width: `${width * 100}%`,
            backgroundColor: WEB_PLAYER_SEGMENT_COLOR,
          }}
        />
      ))}
    </View>
  );
};
