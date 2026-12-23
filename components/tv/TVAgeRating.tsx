import { View } from "react-native";
import { Text } from "@/components/common/Text";
import { useScaledTVTypography } from "@/constants/TVTypography";
import { fskColors } from "@/utils/fskColors";
import { scaleSize } from "@/utils/scaleSize";

/**
 * An age rating in a small label: a German one in its FSK colour, any other
 * in a thin white frame.
 */
export const TVAgeRating: React.FC<{ rating: string }> = ({ rating }) => {
  const typography = useScaledTVTypography();
  const fsk = fskColors(rating);
  return (
    <View
      testID='tv-official-rating'
      style={{
        paddingHorizontal: scaleSize(8),
        paddingVertical: scaleSize(2),
        borderRadius: scaleSize(4),
        borderWidth: fsk ? 0 : scaleSize(1),
        borderColor: "rgba(255,255,255,0.5)",
        backgroundColor: fsk?.background,
      }}
    >
      <Text
        style={{
          fontSize: typography.callout,
          fontWeight: fsk ? "700" : "400",
          color: fsk?.text ?? "rgba(255,255,255,0.8)",
        }}
      >
        {rating}
      </Text>
    </View>
  );
};
