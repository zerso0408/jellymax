import { View } from "react-native";

const pan = {
  activeOffsetX: () => pan,
  activeOffsetY: () => pan,
  failOffsetY: () => pan,
  onBegin: () => pan,
  onStart: () => pan,
  onUpdate: () => pan,
  onEnd: () => pan,
};

/** What the last tap gesture built was given, for a spec to fire it. */
export const lastTap: {
  enabled?: boolean;
  onEnd?: (event: unknown, success: boolean) => void;
} = {};

const tap = {
  enabled: (on: boolean) => {
    lastTap.enabled = on;
    return tap;
  },
  cancelsTouchesInView: () => tap,
  runOnJS: () => tap,
  onEnd: (handler: (event: unknown, success: boolean) => void) => {
    lastTap.onEnd = handler;
    return tap;
  },
};

/**
 * `react-native-gesture-handler`, with a pan and a tap gesture that never
 * fire by themselves; `lastTap` fires the tap.
 */
export const gestureHandlerModule = {
  GestureDetector: ({ children }: { children: unknown }) => children,
  Gesture: {
    Pan: () => pan,
    Tap: () => tap,
  },
  Pressable: View,
  // RoundButton presses through the legacy component since gesture handler 3.
  LegacyPressable: View,
};
