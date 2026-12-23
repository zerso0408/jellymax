import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import NativeLinearGradient, { gradientImage } from "./NativeLinearGradient";

test.each([
  ["down by default", undefined, undefined, 180],
  ["across", [0, 0.5], [0.75, 0.5], 90],
  ["up", [0.5, 1.75], [0.5, 0], 0],
] as const)("runs %s", (_name, startPoint, endPoint, angle) => {
  expect(
    gradientImage({ colors: ["transparent", "black"], startPoint, endPoint }),
  ).toBe(`linear-gradient(${angle}deg, transparent, black)`);
});

test("puts the colours at their places, the first at 0 included", () => {
  expect(gradientImage({ colors: ["red", "blue"], locations: [0, 0.6] })).toBe(
    "linear-gradient(180deg, red 0%, blue 60%)",
  );
});

// The package's own view drew itself again after every layout, per poster.
test("keeps its picture when its size changes", async () => {
  await render(
    <NativeLinearGradient
      testID='gradient'
      colors={["transparent", "black"]}
      style={{ height: 40 }}
    />,
  );
  const style = () =>
    StyleSheet.flatten(screen.getByTestId("gradient").props.style);
  const before = style();
  await fireEvent(screen.getByTestId("gradient"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 100, height: 40 } },
  });
  expect(style()).toEqual(before);
  expect(before).toMatchObject({
    height: 40,
    backgroundImage: "linear-gradient(180deg, transparent, black)",
  });
});
