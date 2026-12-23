import { type ColorValue, View, type ViewProps } from "react-native";

interface Props extends ViewProps {
  colors: readonly ColorValue[];
  locations?: readonly number[] | null;
  startPoint?: readonly [number, number] | null;
  endPoint?: readonly [number, number] | null;
}

/** CSS counts from 0 at the bottom, clockwise; the points run down and right. */
const angleOf = (
  [startX, startY]: readonly [number, number],
  [endX, endY]: readonly [number, number],
) => 90 + (Math.atan2(endY - startY, endX - startX) * 180) / Math.PI;

export const gradientImage = ({
  colors,
  locations,
  startPoint,
  endPoint,
}: Pick<Props, "colors" | "locations" | "startPoint" | "endPoint">) => {
  const stops = colors.map((color, index) => {
    const at = locations?.[index];
    return at == null
      ? String(color)
      : `${String(color)} ${Math.min(1, Math.max(0, at)) * 100}%`;
  });
  const angle = angleOf(startPoint ?? [0, 0], endPoint ?? [0, 1]);
  return `linear-gradient(${angle}deg, ${stops.join(", ")})`;
};

/**
 * expo-linear-gradient's web view, without its measuring. The package's own one
 * reads its size after every layout to work out the angle, which draws it twice
 * and again whenever its tab is hidden or shown: about a thousand posters each
 * time. Straight down or across, as every gradient here runs, the angle is the
 * same at any size; a slanted one is drawn as in a square.
 */
export default function NativeLinearGradient({
  colors,
  locations,
  startPoint,
  endPoint,
  style,
  ...props
}: Props) {
  return (
    <View
      {...props}
      style={[
        style,
        // The web's own style, which React Native's types do not know.
        {
          backgroundImage: gradientImage({
            colors,
            locations,
            startPoint,
            endPoint,
          }),
        } as object,
      ]}
    />
  );
}
