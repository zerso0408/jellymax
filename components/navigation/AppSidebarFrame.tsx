import { useAtom, useAtomValue } from "jotai";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Platform,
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
  APP_SIDEBAR_SWIPE_FLING_VELOCITY,
  APP_SIDEBAR_SWIPE_SHARE,
  APP_SIDEBAR_WIDTH,
} from "@/constants/WebSidebar";
import {
  appSidebarHiddenAtom,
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
  shown: boolean,
  laidOutShown: boolean,
  onShown: () => void,
  /** Set when a swipe let go has already started the move to its end. */
  movedBySwipe: React.RefObject<boolean>,
) => {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(shown ? 1 : 0);
  const wasEnabled = useRef(enabled);
  useEffect(() => {
    if (movedBySwipe.current) {
      movedBySwipe.current = false;
      return;
    }
    const target = shown ? 1 : 0;
    // A desktop window dragged past the threshold: nothing to slide, the
    // sidebar stands or is gone.
    const resized = wasEnabled.current !== enabled;
    wasEnabled.current = enabled;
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
  }, [enabled, shown, reduceMotion, progress, onShown, movedBySwipe]);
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
      transform: [{ translateX: progress.value * APP_SIDEBAR_WIDTH - margin }],
    }),
    [margin],
  );
  return { progress, sidebarStyle, paneStyle };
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
  const [hidden, setHidden] = useAtom(appSidebarHiddenAtom);
  const shown = enabled && !hidden;
  const swipeSpots = useAtomValue(sidebarSwipeSpotsAtom);
  const { width: windowWidth } = useWindowDimensions();
  // The width the pages are laid out for: the narrow one only once the
  // sidebar is in (useSidebarSlide says why), the wide one at once.
  const [laidOutShown, setLaidOutShown] = useState(shown);
  if (!shown && laidOutShown) setLaidOutShown(false);
  const markShown = useCallback(() => setLaidOutShown(true), []);
  const movedBySwipe = useRef(false);
  const { progress, sidebarStyle, paneStyle } = useSidebarSlide(
    enabled,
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
  // On a touch screen a tap on the page puts the sidebar away, as a menu
  // closes when one taps beside it. The tap still reaches the page: what was
  // tapped opens as well.
  // It stays on and asks whether the sidebar is out as the tap lands:
  // switched off by the tap that put the sidebar away, the recognizer
  // swallowed the next tap, and a card took two more to open.
  const sidebarOut = useRef(false);
  sidebarOut.current = enabled && touch && !hidden;
  const closeOnPageTap = useMemo(
    () =>
      Gesture.Tap()
        .enabled(enabled && touch)
        .cancelsTouchesInView(false)
        .runOnJS(true)
        .onEnd((_event, success) => {
          if (success && sidebarOut.current) setHidden(true);
        }),
    [enabled, setHidden],
  );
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
            <AppSidebarSlot />
          </Animated.View>
        </TouchSwipe>
      )}
      <GestureDetector gesture={closeOnPageTap}>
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
      </GestureDetector>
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
