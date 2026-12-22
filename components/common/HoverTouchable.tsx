import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import {
  AccessibilityInfo,
  Animated,
  Platform,
  TouchableOpacity,
  type TouchableOpacityProps,
  type ViewInstance,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  MouseButton,
} from "react-native-gesture-handler";
import {
  CONTEXT_CLICK_UNPATCHED_MS,
  HOVER_SCALE,
  HOVER_SPRING,
} from "@/constants/Hover";
import { nativeTagOf } from "@/utils/cast/measureInWindow";
import { isLargeApple } from "@/utils/largeApple";
import {
  noteMenuAnchor,
  noteMenuRect,
  pressClosesMenuSheet,
} from "@/utils/menuAnchor";

export interface HoverTouchableProps extends TouchableOpacityProps {
  /** How much it grows under the pointer. */
  hoverScale?: number;
}

// One subscription for the app rather than one per card on screen.
let reduceMotion = false;
let watchesReduceMotion = false;
const watchReduceMotion = () => {
  if (watchesReduceMotion) return;
  watchesReduceMotion = true;
  AccessibilityInfo.isReduceMotionEnabled()
    .then((enabled) => {
      reduceMotion = enabled;
    })
    .catch(() => {});
  AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
    reduceMotion = enabled;
  });
};

const Hoverable: React.FC<HoverTouchableProps> = ({
  hoverScale = HOVER_SCALE,
  style,
  onPress,
  onLongPress,
  ...props
}) => {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(watchReduceMotion, []);

  const viewRef = useRef<ViewInstance>(null);
  const longPressRef = useRef(onLongPress);
  useLayoutEffect(() => {
    longPressRef.current = onLongPress;
  }, [onLongPress]);

  // Both ways to the menu come through here, so its sheet opens at this card.
  const openMenu = useCallback(() => {
    if (!longPressRef.current) return;
    noteMenuAnchor(nativeTagOf(viewRef.current));
    // None of the menus reads the press event, and a click has none to give.
    (longPressRef.current as () => void)();
  }, []);

  const gesture = useMemo(() => {
    const springTo = (toValue: number) =>
      Animated.spring(scale, {
        toValue,
        ...HOVER_SPRING,
        useNativeDriver: true,
      }).start();

    // The Worklets plugin copies what a gesture callback closes over, so a
    // callback reading `reduceMotion` itself would keep its first value.
    const grow = () => {
      if (!reduceMotion) springTo(hoverScale);
    };

    const hover = Gesture.Hover()
      .runOnJS(true)
      // The press stays the touchable's: the hover only watches.
      .cancelsTouchesInView(false)
      .onBegin(() => grow())
      // Finalize also comes when the hover is cancelled, so nothing is
      // left standing large.
      .onFinalize(() => springTo(1));

    // A right click opens what a long press opens. Without a menu it does
    // nothing, where it used to count as a press. The button comes from our
    // gesture handler patch, see patches/react-native-gesture-handler.test.ts.
    const contextClick = Gesture.LongPress()
      .runOnJS(true)
      .mouseButton(MouseButton.RIGHT)
      .minDuration(CONTEXT_CLICK_UNPATCHED_MS)
      .onStart(() => openMenu());

    return Gesture.Simultaneous(hover, contextClick);
  }, [hoverScale, scale, openMenu]);

  return (
    <GestureDetector gesture={gesture}>
      <TouchableOpacity
        {...props}
        ref={viewRef}
        onPress={
          onPress
            ? (event) => {
                if (!pressClosesMenuSheet()) onPress(event);
              }
            : undefined
        }
        onLongPress={onLongPress ? openMenu : undefined}
        // TouchableOpacity draws an Animated.View, which takes the value; its
        // types only know plain styles.
        style={[style, { transform: [{ scale: scale as unknown as number }] }]}
      />
    </GestureDetector>
  );
};

/**
 * The web's Hoverable: the browser reports the pointer itself, so no gesture
 * handler is needed. The right click is the element's context menu event,
 * whose own menu gives way to ours; a menu opens at the click.
 */
const WebHoverable: React.FC<HoverTouchableProps> = ({
  hoverScale = HOVER_SCALE,
  style,
  onPress,
  onLongPress,
  ...props
}) => {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(watchReduceMotion, []);

  const springTo = (toValue: number) =>
    Animated.spring(scale, {
      toValue,
      ...HOVER_SPRING,
      useNativeDriver: false,
    }).start();

  const viewRef = useRef<ViewInstance>(null);
  // A long press with the mouse held down: the menu opens under the card.
  const openMenuAtCard = () => {
    const element = viewRef.current as unknown as HTMLElement | null;
    const box = element?.getBoundingClientRect?.();
    if (box) {
      noteMenuRect({
        x: box.left,
        y: box.top,
        width: box.width,
        height: box.height,
      });
    }
    (onLongPress as (() => void) | undefined)?.();
  };

  const web = {
    onMouseEnter: () => {
      if (!reduceMotion) springTo(hoverScale);
    },
    onMouseLeave: () => springTo(1),
  };

  // On the element itself: react-native-web's touchable puts its own
  // onContextMenu over any passed as a prop.
  const longPressRef = useRef(onLongPress);
  longPressRef.current = onLongPress;
  useEffect(() => {
    const element = viewRef.current as unknown as HTMLElement | null;
    if (!element?.addEventListener) return;
    const onContextMenu = (event: MouseEvent) => {
      const open = longPressRef.current as (() => void) | undefined;
      if (!open) return;
      event.preventDefault();
      noteMenuRect({ x: event.clientX, y: event.clientY, width: 0, height: 0 });
      open();
    };
    element.addEventListener("contextmenu", onContextMenu);
    return () => element.removeEventListener("contextmenu", onContextMenu);
  }, []);

  return (
    <TouchableOpacity
      {...props}
      {...(web as object)}
      ref={viewRef}
      onPress={onPress}
      onLongPress={onLongPress ? openMenuAtCard : undefined}
      style={[style, { transform: [{ scale: scale as unknown as number }] }]}
    />
  );
};

/**
 * A TouchableOpacity that grows a little under the pointer of a Mac, an iPad
 * or a browser, and opens its long-press menu on a right click. Everywhere
 * else it is the plain touchable: a phone has no pointer, and should not pay
 * for a gesture per card.
 */
export const HoverTouchable: React.FC<HoverTouchableProps> = (props) => {
  if (Platform.OS === "web") return <WebHoverable {...props} />;
  if (isLargeApple) return <Hoverable {...props} />;
  const { hoverScale: _hoverScale, ...touchable } = props;
  return <TouchableOpacity {...touchable} />;
};
