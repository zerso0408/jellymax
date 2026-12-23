import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Platform,
  Pressable,
  useWindowDimensions,
  View,
  type ViewProps,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import {
  APP_SIDEBAR_ANIMATION_MS,
  APP_SIDEBAR_ARRIVED_PROGRESS,
  APP_SIDEBAR_EDGE_SWIPE_WIDTH,
  APP_SIDEBAR_OVERLAY_DIM,
  APP_SIDEBAR_SWIPE_FLING_VELOCITY,
  APP_SIDEBAR_SWIPE_SHARE,
  APP_SIDEBAR_WIDTH,
} from "@/constants/WebSidebar";
import {
  AppSidebarPickContext,
  appSidebarHiddenAtom,
  appSidebarOverlayAtom,
  SidebarPaneWidthContext,
  sidebarSwipeSpotsAtom,
} from "@/utils/atoms/webSidebar";
import { PaneWindowContext } from "@/utils/desktop/paneWindow";

const SIDEBAR_SPRING = {
  duration: APP_SIDEBAR_ANIMATION_MS,
  dampingRatio: 1,
} as const;

/**
 * The app's sidebar sliding in and out from the left, and the page beside it
 * following, as iPadOS moves its own sidebars. With Reduce Motion on, both
 * move at once.
 *
 * The page is laid out a single time for each move, never frame by frame (a
 * margin moved each frame laid the whole page out each frame, and the iPad
 * dropped them all): `laidOutShown` says which width it has, and a shift
 * drawn over it takes it to where the slide is. Coming in, the sidebar slides
 * over a page still at the full width, running off the right edge, which
 * narrows once the slide is over: narrowed first, it left a black band at the
 * right. Going away, the page widens first and slides back over the room.
 */
const useSidebarSlide = (
  enabled: boolean,
  /** Over the page: the page stays where it is, the sidebar slides over it. */
  overlay: boolean,
  shown: boolean,
  laidOutShown: boolean,
  onShown: () => void,
  /** Set when a swipe let go has already started the move to its end. */
  movedBySwipe: React.RefObject<boolean>,
) => {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(shown ? 1 : 0);
  const wasEnabled = useRef(enabled);
  const wasOverlay = useRef(overlay);
  useEffect(() => {
    if (movedBySwipe.current) {
      movedBySwipe.current = false;
      return;
    }
    const target = shown ? 1 : 0;
    // A desktop window dragged past the threshold: nothing to slide, the
    // sidebar stands or is gone.
    // Turned on its side likewise: the sidebar stands, or is put away, at once.
    const resized =
      wasEnabled.current !== enabled || wasOverlay.current !== overlay;
    wasEnabled.current = enabled;
    wasOverlay.current = overlay;
    if (reduceMotion || resized) {
      progress.value = target;
      if (shown) onShown();
      return;
    }
    const slide = () => {
      progress.value = withSpring(target, SIDEBAR_SPRING);
    };
    if (shown) {
      // Put away and back before it moved: it is there already, and the
      // reaction below hears no arrival.
      if (progress.value >= APP_SIDEBAR_ARRIVED_PROGRESS) onShown();
      slide();
      return;
    }
    // The page has just been laid out wider, and the iPad holds the screen a
    // moment for it: a slide already running then came back nearly over, a
    // jump. It starts on the frame after that layout is on screen.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(slide);
    });
    return () => cancelAnimationFrame(frame);
  }, [enabled, overlay, shown, reduceMotion, progress, onShown, movedBySwipe]);
  // Narrowed as the sidebar is seen in, not at the spring's end (see
  // APP_SIDEBAR_ARRIVED_PROGRESS).
  useAnimatedReaction(
    () => progress.value >= APP_SIDEBAR_ARRIVED_PROGRESS,
    (arrived, wasArrived) => {
      if (arrived && wasArrived === false) runOnJS(onShown)();
    },
    [onShown],
  );
  const sidebarStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (progress.value - 1) * APP_SIDEBAR_WIDTH }],
  }));
  const margin = laidOutShown ? APP_SIDEBAR_WIDTH : 0;
  const paneStyle = useAnimatedStyle(
    () => ({
      marginLeft: margin,
      transform: [
        {
          translateX: overlay ? 0 : progress.value * APP_SIDEBAR_WIDTH - margin,
        },
      ],
    }),
    [margin, overlay],
  );
  // Over the page, the page dims as the sidebar comes.
  const dimStyle = useAnimatedStyle(() => ({
    opacity: progress.value * APP_SIDEBAR_OVERLAY_DIM,
  }));
  return { progress, sidebarStyle, paneStyle, dimStyle };
};

/**
 * The sidebar following a finger: out of the screen's left edge while it is
 * put away, back off to the left while it shows. Let go far or fast enough it
 * finishes the move, else it goes back. While the finger takes it away the
 * page is laid out wide already, as for a press of the ☰.
 */
const useSidebarSwipes = ({
  progress,
  onSwipeStart,
  onSettle,
  onShown,
}: {
  progress: { value: number };
  /** A swipe taking the sidebar away has begun. */
  onSwipeStart: () => void;
  /** Let go: shows the sidebar or puts it away, the move already running. */
  onSettle: (shown: boolean) => void;
  onShown: () => void;
}) =>
  useMemo(() => {
    const settle = (open: boolean, from: boolean) => {
      "worklet";
      progress.value = withSpring(open ? 1 : 0, SIDEBAR_SPRING, (finished) => {
        if (finished && open) runOnJS(onShown)();
      });
      if (open !== from) runOnJS(onSettle)(open);
    };
    const bringOut = Gesture.Pan()
      .activeOffsetX(10)
      .failOffsetY([-20, 20])
      .onUpdate((event) => {
        progress.value = Math.min(
          Math.max(event.translationX / APP_SIDEBAR_WIDTH, 0),
          1,
        );
      })
      .onEnd((event) => {
        settle(
          progress.value > APP_SIDEBAR_SWIPE_SHARE ||
            event.velocityX > APP_SIDEBAR_SWIPE_FLING_VELOCITY,
          false,
        );
      });
    const takeAway = Gesture.Pan()
      .activeOffsetX(-10)
      .failOffsetY([-20, 20])
      .onStart(() => {
        runOnJS(onSwipeStart)();
      })
      .onUpdate((event) => {
        progress.value = Math.min(
          Math.max(1 + event.translationX / APP_SIDEBAR_WIDTH, 0),
          1,
        );
      })
      .onEnd((event) => {
        settle(
          !(
            progress.value < 1 - APP_SIDEBAR_SWIPE_SHARE ||
            event.velocityX < -APP_SIDEBAR_SWIPE_FLING_VELOCITY
          ),
          true,
        );
      });
    return { bringOut, takeAway };
  }, [progress, onSwipeStart, onSettle, onShown]);

// Loaded only where it shows, a wide window: its quick connect and item routes
// pull in the download and discovery modules, which the tabs layout otherwise
// reaches only through its screens.
// A mouse brings the sidebar out and puts it away with its ☰: a drag is no
// gesture for it in a window.
const touch = Platform.OS !== "web";
/** Asked at render: a spec sets up its device after loading this file. */
const isIPad = () => Platform.OS === "ios" && Platform.isPad === true;

/** The sidebar taking a swipe where a finger drives the app. */
const TouchSwipe: React.FC<{
  gesture: ReturnType<typeof Gesture.Pan>;
  children: React.ReactElement;
}> = ({ gesture, children }) =>
  touch ? (
    <GestureDetector gesture={gesture}>{children}</GestureDetector>
  ) : (
    children
  );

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
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  // An iPad held upright has its sidebar over the page, out only when asked
  // and away again after a pick or a tap beside it; held wide it stands
  // beside the page and stays, as Apple's own sidebars.
  const overlay = enabled && isIPad() && windowWidth < windowHeight;
  const setOverlay = useSetAtom(appSidebarOverlayAtom);
  // Before anything reads whether the sidebar is put away.
  useLayoutEffect(() => {
    setOverlay(overlay);
  }, [overlay, setOverlay]);
  const [hidden, setHidden] = useAtom(appSidebarHiddenAtom);
  const shown = enabled && !hidden;
  const swipeSpots = useAtomValue(sidebarSwipeSpotsAtom);
  // The width the pages are laid out for: the narrow one only once the
  // sidebar is in (useSidebarSlide says why), the wide one at once. Over
  // the page, always the wide one.
  const [laidOutShown, setLaidOutShown] = useState(shown && !overlay);
  if ((!shown || overlay) && laidOutShown) setLaidOutShown(false);
  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;
  const markShown = useCallback(() => {
    if (!overlayRef.current) setLaidOutShown(true);
  }, []);
  const movedBySwipe = useRef(false);
  const { progress, sidebarStyle, paneStyle, dimStyle } = useSidebarSlide(
    enabled,
    overlay,
    shown,
    laidOutShown,
    markShown,
    movedBySwipe,
  );
  const widen = useCallback(() => setLaidOutShown(false), []);
  const settleSwipe = useCallback(
    (open: boolean) => {
      movedBySwipe.current = true;
      setHidden(!open);
    },
    [setHidden],
  );
  const swipes = useSidebarSwipes({
    progress,
    onSwipeStart: widen,
    onSettle: settleSwipe,
    onShown: markShown,
  });
  const putAway = useCallback(() => setHidden(true), [setHidden]);
  // Its width from the window, not measured: the pages lay out at once.
  const paneWidth = windowWidth - (laidOutShown ? APP_SIDEBAR_WIDTH : 0);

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
        <TouchSwipe gesture={swipes.takeAway}>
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
            <AppSidebarPickContext value={overlay ? putAway : null}>
              <AppSidebarSlot />
            </AppSidebarPickContext>
          </Animated.View>
        </TouchSwipe>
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
      {/* Over the page, a tap beside the sidebar puts it away and goes no
          further, as a sheet's backdrop. */}
      {overlay && (
        <Animated.View
          pointerEvents={hidden ? "none" : "auto"}
          style={[
            {
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: "black",
            },
            dimStyle,
          ]}
        >
          <Pressable
            testID='app-sidebar-backdrop'
            accessible={false}
            style={{ flex: 1 }}
            onPress={putAway}
          />
        </Animated.View>
      )}
      {enabled && touch && hidden && swipeSpots > 0 && (
        <GestureDetector gesture={swipes.bringOut}>
          <View
            testID='app-sidebar-edge'
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              width: APP_SIDEBAR_EDGE_SWIPE_WIDTH,
              zIndex: 2,
            }}
          />
        </GestureDetector>
      )}
    </View>
  );
};
