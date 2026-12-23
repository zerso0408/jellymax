import { LinearGradient } from "expo-linear-gradient";
import {
  WEB_BACKDROP_SHADE_HEIGHT,
  WEB_TOP_SHADE_COLORS,
} from "@/constants/WebHeader";

/** Lets a page's backdrop come out of the web's black header with no edge. */
export const WebTopShade: React.FC = () => (
  <LinearGradient
    testID='web-top-shade'
    colors={WEB_TOP_SHADE_COLORS}
    style={{
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: WEB_BACKDROP_SHADE_HEIGHT,
    }}
  />
);
