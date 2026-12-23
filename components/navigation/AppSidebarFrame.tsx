import { useAtomValue } from "jotai";
import { type ReactNode, useEffect, useMemo } from "react";
import { useWindowDimensions, View, type ViewProps } from "react-native";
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
import { PaneWindowContext } from "@/utils/desktop/paneWindow";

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
    const target = shown ? 1 : 0;
    if (reduceMotion) {
      progress.value = target;
      return;
    }
    // The pages lay out for the new width first, and the iPad holds the
    // screen a moment for it: a slide already running then came back nearly
    // over, a jump. It starts on the frame after that layout is on screen.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        progress.value = withTiming(target, {
          duration: APP_SIDEBAR_ANIMATION_MS,
          easing: SIDEBAR_EASING,
        });
      });
    });
    return () => cancelAnimationFrame(frame);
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

// Loaded only where it shows, a wide window: its quick connect and item routes
// pull in the download and discovery modules, which the tabs layout otherwise
// reaches only through its screens.
function AppSidebarSlot() {
  const { AppSidebar } =
    require("./AppSidebar") as typeof import("./AppSidebar");
  return <AppSidebar />;
}

/**
 * The tabs beside the app's sidebar in a wide window (`enabled`), the sidebar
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
  // Its width at once, not measured: the pages lay out for where the slide
  // ends, and the slide moves them there.
  const paneWidth = windowWidth - (shown ? APP_SIDEBAR_WIDTH : 0);

  const pane = useMemo(
    () => ({ paneWidth, windowWidth }),
    [paneWidth, windowWidth],
  );
  // The browser's tab bar has no `hidden`: `utils/webStyles.ts` takes it out
  // by this mark, and makes room for the menu button by its value.
  const webMark = (
    enabled ? { dataSet: { appSidebar: hidden ? "hidden" : "shown" } } : {}
  ) as ViewProps;

  // The same tree either way: a desktop window dragged past the threshold
  // would otherwise build every open page again.

  return (
    <View style={{ flex: 1, flexDirection: "row" }}>
      {/* Kept mounted, so it slides in at once: built on demand it came in
          late, after the page had moved. */}
      {enabled && (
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
      )}
      <Animated.View
        {...webMark}
        style={[{ flex: 1, overflow: "hidden" }, paneStyle]}
      >
        <SidebarPaneWidthContext value={enabled ? paneWidth : null}>
          <PaneWindowContext value={enabled ? pane : null}>
            {children}
          </PaneWindowContext>
        </SidebarPaneWidthContext>
      </Animated.View>
    </View>
  );
};
