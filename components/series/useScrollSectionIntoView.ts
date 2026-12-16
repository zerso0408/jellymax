import { useContext } from "react";
import type Animated from "react-native-reanimated";
import { measure, scrollTo, useAnimatedRef } from "react-native-reanimated";
import { scheduleOnUI } from "react-native-worklets";
import { ParallaxScrollContext } from "@/components/ParallaxPage";
import { useSafeAreaInsets } from "@/hooks/useSafeAreaInsets";

// The navigation bar over a parallax page, below the status bar.
const NAVIGATION_BAR_HEIGHT = 44;

/**
 * Brings a section of a parallax page back under its navigation bar when it
 * has scrolled above it, such as a season's header after stepping to the next
 * season from the end of its episodes. Outside a parallax page it does nothing.
 *
 * Measured on the UI thread, where the page's refs resolve to its views: the
 * section and the top of the content are measured together, so the scroll
 * position the layout holds cancels out (see `ParallaxScroll.origin`).
 */
export const useScrollSectionIntoView = () => {
  const page = useContext(ParallaxScrollContext);
  const sectionRef = useAnimatedRef<Animated.View>();
  const top = useSafeAreaInsets().top + NAVIGATION_BAR_HEIGHT;

  const scrollIntoView = () => {
    if (!page) return;
    const { offset, view, origin } = page;
    scheduleOnUI(() => {
      "worklet";
      const content = measure(origin);
      const section = measure(sectionRef);
      if (!content || !section) return;
      const target = section.pageY - content.pageY - top;
      if (offset.value > target) scrollTo(view, 0, target, true);
    });
  };

  return { sectionRef, scrollIntoView };
};
