import { useAtomValue } from "jotai";
import { type ReactNode, useEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import {
  APP_SIDEBAR_ANIMATION_CURVE,
  APP_SIDEBAR_ANIMATION_MS,
  APP_SIDEBAR_WIDTH,
} from "@/constants/WebSidebar";
import {
  appSidebarHiddenAtom,
  SidebarPaneWidthContext,
} from "@/utils/atoms/webSidebar";

const SIDEBAR_EASING = Easing.bezier(...APP_SIDEBAR_ANIMATION_CURVE);

/**
 * The app's sidebar sliding in and out from the left, and the page's leading
 * edge following it on the same curve, as iPadOS moves its own sidebars. With
 * Reduce Motion on, both move at once.
 */
const useSidebarSlide = (shown: boolean) => {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    progress.value = reduceMotion
      ? shown
        ? 1
        : 0
      : withTiming(shown ? 1 : 0, {
          duration: APP_SIDEBAR_ANIMATION_MS,
          easing: SIDEBAR_EASING,
        });
  }, [shown, reduceMotion, progress]);
  const sidebarStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (progress.value - 1) * APP_SIDEBAR_WIDTH }],
  }));
  // The page takes its new place at once, laid out a single time, and is
  // drawn shifted back to where it was, the shift running out with the
  // slide: a margin moved frame by frame laid the whole page out each frame,
  // and the iPad dropped them all.
  const margin = shown ? APP_SIDEBAR_WIDTH : 0;
  const paneStyle = useAnimatedStyle(
    () => ({
      marginLeft: margin,
      transform: [{ translateX: progress.value * APP_SIDEBAR_WIDTH - margin }],
    }),
    [margin],
  );
  return { sidebarStyle, paneStyle };
};

// Loaded only where it shows, a wide iPad: its quick connect and item routes
// pull in the download and discovery modules, which the tabs layout otherwise
// reaches only through its screens.
function AppSidebarSlot() {
  const { AppSidebar } =
    require("./AppSidebar") as typeof import("./AppSidebar");
  return <AppSidebar />;
}

/**
 * The tabs beside the app's sidebar on a wide iPad (`enabled`), the sidebar
 * sliding away and back when put away. A component of its own, so putting it
 * away renders the sidebar and the pages that read the pane's width, not the
 * tabs: rebuilding those held the screen for the whole slide.
 */
export const AppSidebarFrame: React.FC<{
  enabled: boolean;
  children: ReactNode;
}> = ({ enabled, children }) => {
  const hidden = useAtomValue(appSidebarHiddenAtom);
  const shown = enabled && !hidden;
  const { width: windowWidth } = useWindowDimensions();
  const { sidebarStyle, paneStyle } = useSidebarSlide(shown);
  // What the pages size themselves by (the hero, the grids) follows once the
  // slide is over: rendering them for the new width as it started held the
  // screen for the whole slide. The pane itself takes its place at once, a
  // layout the iPad does in a frame.
  const [settledShown, setSettledShown] = useState(shown);
  useEffect(() => {
    if (shown === settledShown) return;
    const timer = setTimeout(
      () => setSettledShown(shown),
      APP_SIDEBAR_ANIMATION_MS,
    );
    return () => clearTimeout(timer);
  }, [shown, settledShown]);
  const paneWidth = windowWidth - (settledShown ? APP_SIDEBAR_WIDTH : 0);

  if (!enabled) return <View style={{ flex: 1 }}>{children}</View>;

  return (
    <View style={{ flex: 1, flexDirection: "row" }}>
      {/* Kept mounted, so it slides in at once: built on demand it came in
          late, after the page had moved. */}
      <Animated.View
        pointerEvents={hidden ? "none" : "auto"}
        accessibilityElementsHidden={hidden}
        importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
        style={[
          {
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            flexDirection: "row",
            zIndex: 1,
          },
          sidebarStyle,
        ]}
      >
        <AppSidebarSlot />
      </Animated.View>
      <Animated.View style={[{ flex: 1, overflow: "hidden" }, paneStyle]}>
        <SidebarPaneWidthContext value={paneWidth}>
          {children}
        </SidebarPaneWidthContext>
      </Animated.View>
    </View>
  );
};
