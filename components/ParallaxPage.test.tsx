import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { ParallaxScrollView } from "./ParallaxPage";

jest.mock("react-native-reanimated", () => {
  const { reanimatedModule } = jest.requireActual("@/test-utils/reanimated");
  return {
    ...reanimatedModule,
    useAnimatedRef: () => ({ current: null }),
    useScrollViewOffset: () => ({ value: 0 }),
  };
});
jest.mock("@/hooks/useSafeAreaInsets", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

// Twenty titles fit a desktop window: with nothing to scroll, no more came.
test.each([
  ["fits the window", 900, true],
  ["is longer than the window", 1400, false],
])("a page that %s asks for more by itself: %s", async (_, height, asks) => {
  const onEndReached = jest.fn();
  await render(
    <ParallaxScrollView
      headerImage={<Text>header</Text>}
      onEndReached={onEndReached}
    >
      <Text>titles</Text>
    </ParallaxScrollView>,
  );
  const page = screen.getByTestId("parallax-scroll");
  await fireEvent(page, "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 1200, height: 1000 } },
  });
  onEndReached.mockClear();
  await fireEvent(page, "contentSizeChange", 1200, height);
  expect(onEndReached).toHaveBeenCalledTimes(asks ? 1 : 0);
});
