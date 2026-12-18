import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Animated, Text } from "react-native";
import { HOVER_SCALE } from "@/constants/Hover";
import { HoverTouchable } from "./HoverTouchable";

// Others listen to the accessibility settings as well, so keep them all.
const reduceMotionListeners: Array<(enabled: boolean) => void> = [];
jest.spyOn(AccessibilityInfo, "addEventListener").mockImplementation(((
  event: string,
  listener: never,
) => {
  if (event === "reduceMotionChanged") reduceMotionListeners.push(listener);
  return { remove: jest.fn() };
}) as never);
const setReduceMotion = (enabled: boolean) =>
  act(async () => {
    for (const listener of reduceMotionListeners) listener(enabled);
  });

let mockLargeApple = true;
jest.mock("@/utils/largeApple", () => ({
  get isLargeApple() {
    return mockLargeApple;
  },
}));

let mockHover: {
  begin?: () => void;
  finalize?: () => void;
  rightClick?: () => void;
} = {};
jest.mock("react-native-gesture-handler", () => {
  const hover = {
    runOnJS: () => hover,
    cancelsTouchesInView: () => hover,
    onBegin: (callback: () => void) => {
      mockHover.begin = callback;
      return hover;
    },
    onFinalize: (callback: () => void) => {
      mockHover.finalize = callback;
      return hover;
    },
  };
  const longPress = {
    runOnJS: () => longPress,
    mouseButton: () => longPress,
    minDuration: () => longPress,
    onStart: (callback: () => void) => {
      mockHover.rightClick = callback;
      return longPress;
    },
  };
  return {
    MouseButton: { RIGHT: 2 },
    Gesture: {
      Hover: () => hover,
      LongPress: () => longPress,
      Simultaneous: () => hover,
    },
    GestureDetector: ({ children }: { children: unknown }) => children,
  };
});

const renderCard = async (onPress = jest.fn()) => {
  await render(
    <HoverTouchable onPress={onPress}>
      <Text>Card</Text>
    </HoverTouchable>,
  );
  await act(async () => {});
  return onPress;
};

describe("HoverTouchable", () => {
  let spring: jest.SpyInstance;

  beforeEach(() => {
    mockLargeApple = true;
    mockHover = {};
    spring = jest
      .spyOn(Animated, "spring")
      .mockReturnValue({ start: jest.fn() } as never);
  });

  afterEach(() => spring.mockRestore());

  it("grows under the pointer and goes back when it leaves", async () => {
    await renderCard();

    mockHover.begin?.();
    expect(spring.mock.calls[0][1].toValue).toBe(HOVER_SCALE);

    mockHover.finalize?.();
    expect(spring.mock.calls[1][1].toValue).toBe(1);
  });

  it("still takes a press", async () => {
    const onPress = await renderCard();
    await fireEvent.press(screen.getByText("Card"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("opens the long-press menu on a right click, without a press", async () => {
    const onPress = jest.fn();
    const first = jest.fn();
    const latest = jest.fn();
    const card = (onLongPress: () => void) => (
      <HoverTouchable onPress={onPress} onLongPress={onLongPress}>
        <Text>Card</Text>
      </HoverTouchable>
    );
    const { rerender } = await render(card(first));
    await rerender(card(latest));

    mockHover.rightClick?.();

    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("does nothing on a right click where there is no menu", async () => {
    const onPress = await renderCard();
    mockHover.rightClick?.();
    expect(onPress).not.toHaveBeenCalled();
  });

  it("adds no gesture on a phone, and still takes a press", async () => {
    mockLargeApple = false;
    const onPress = await renderCard();
    expect(mockHover.begin).toBeUndefined();
    await fireEvent.press(screen.getByText("Card"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("stays still when the system asks for less motion", async () => {
    await renderCard();
    // Subscribed once per app run, at the first mount of this file.
    await setReduceMotion(true);
    mockHover.begin?.();
    expect(spring).not.toHaveBeenCalled();
    await setReduceMotion(false);
  });
});
