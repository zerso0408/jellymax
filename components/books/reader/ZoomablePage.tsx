import { Image } from "expo-image";
import type React from "react";
import { StyleSheet } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import {
  BOOK_PAGE_DOUBLE_TAP_ZOOM,
  BOOK_PAGE_MAX_ZOOM,
} from "@/constants/Books";

/** How far, or how fast, a drag on a fitted page has to go to turn it. */
const SWIPE_DISTANCE = 60;
const SWIPE_VELOCITY = 600;
const ZOOM_ANIMATION_MS = 220;

interface Props {
  /** A local file: the page's image. Null while it is being prepared. */
  uri: string | null;
  width: number;
  height: number;
  background: string;
  /** A drag across a fitted page; `left` means the finger moved left. */
  onSwipe: (direction: "left" | "right") => void;
  /** A single tap, with where across the page it landed, 0..1. */
  onTap: (x: number) => void;
}

const clamp = (value: number, min: number, max: number) => {
  "worklet";
  return Math.min(Math.max(value, min), max);
};

/**
 * One page, fitted to the screen. Pinch or double tap zooms, a drag moves
 * the zoomed page; on a fitted page a drag turns it instead, so zooming and
 * turning never fight over the same finger.
 */
export const ZoomablePage: React.FC<Props> = ({
  uri,
  width,
  height,
  background,
  onSwipe,
  onTap,
}) => {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const bound = (value: number, size: number, zoom: number) => {
    "worklet";
    const limit = (size * zoom - size) / 2;
    return clamp(value, -limit, limit);
  };

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      scale.value = clamp(
        savedScale.value * event.scale,
        1,
        BOOK_PAGE_MAX_ZOOM,
      );
      x.value = bound(x.value, width, scale.value);
      y.value = bound(y.value, height, scale.value);
    })
    .onEnd(() => {
      if (scale.value < 1.02) {
        scale.value = withTiming(1, { duration: ZOOM_ANIMATION_MS });
        x.value = withTiming(0, { duration: ZOOM_ANIMATION_MS });
        y.value = withTiming(0, { duration: ZOOM_ANIMATION_MS });
        savedScale.value = 1;
        savedX.value = 0;
        savedY.value = 0;
        return;
      }
      savedScale.value = scale.value;
      savedX.value = x.value;
      savedY.value = y.value;
    });

  const pan = Gesture.Pan()
    .minDistance(10)
    .averageTouches(true)
    .onUpdate((event) => {
      if (savedScale.value <= 1 && scale.value <= 1) return;
      x.value = bound(savedX.value + event.translationX, width, scale.value);
      y.value = bound(savedY.value + event.translationY, height, scale.value);
    })
    .onEnd((event) => {
      if (savedScale.value <= 1 && scale.value <= 1) {
        const far = Math.abs(event.translationX) > SWIPE_DISTANCE;
        const fast = Math.abs(event.velocityX) > SWIPE_VELOCITY;
        const sideways =
          Math.abs(event.translationX) > Math.abs(event.translationY);
        if ((far || fast) && sideways) {
          runOnJS(onSwipe)(event.translationX < 0 ? "left" : "right");
        }
        return;
      }
      savedX.value = x.value;
      savedY.value = y.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((event) => {
      if (scale.value > 1) {
        scale.value = withTiming(1, { duration: ZOOM_ANIMATION_MS });
        x.value = withTiming(0, { duration: ZOOM_ANIMATION_MS });
        y.value = withTiming(0, { duration: ZOOM_ANIMATION_MS });
        savedScale.value = 1;
        savedX.value = 0;
        savedY.value = 0;
        return;
      }
      const zoom = BOOK_PAGE_DOUBLE_TAP_ZOOM;
      // Keeps the point tapped under the finger.
      const toX = bound((width / 2 - event.x) * (zoom - 1), width, zoom);
      const toY = bound((height / 2 - event.y) * (zoom - 1), height, zoom);
      scale.value = withTiming(zoom, { duration: ZOOM_ANIMATION_MS });
      x.value = withTiming(toX, { duration: ZOOM_ANIMATION_MS });
      y.value = withTiming(toY, { duration: ZOOM_ANIMATION_MS });
      savedScale.value = zoom;
      savedX.value = toX;
      savedY.value = toY;
    });

  const singleTap = Gesture.Tap()
    .numberOfTaps(1)
    .requireExternalGestureToFail(doubleTap)
    .onEnd((event) => {
      runOnJS(onTap)(width > 0 ? event.x / width : 0.5);
    });

  const gesture = Gesture.Simultaneous(
    Gesture.Simultaneous(pinch, pan),
    Gesture.Exclusive(doubleTap, singleTap),
  );

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[{ width, height, backgroundColor: background }, styles.page]}
        collapsable={false}
      >
        <Animated.View style={[StyleSheet.absoluteFill, style]}>
          {uri && (
            <Image
              source={{ uri }}
              style={StyleSheet.absoluteFill}
              contentFit='contain'
              cachePolicy='none'
              transition={0}
            />
          )}
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  page: {
    overflow: "hidden",
  },
});
