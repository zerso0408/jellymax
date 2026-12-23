import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

jest.mock(
  "@/constants/TVTypography",
  () => jest.requireActual("@/test-utils/stubModules").emptyTVTypographyModule,
);
jest.mock("@/providers/InactivityProvider", () => ({
  useInactivity: () => ({ resetInactivityTimer: () => {} }),
}));
jest.mock("@/components/common/GlassSurface", () => {
  const { View } = jest.requireActual("react-native");
  return {
    GlassSurface: (props: object) => <View {...props} glass />,
  };
});

import { TVButton } from "./TVButton";
import { TVGlassPanel } from "./TVGlass";
import { TVSegmentedControl } from "./TVSegmentedControl";

describe("TV glass on Apple TV", () => {
  it("a translucent button stands on glass", async () => {
    await render(
      <TVButton variant='secondary' onPress={() => {}}>
        <Text>Shuffle</Text>
      </TVButton>,
    );
    expect(screen.getByTestId("tv-glass").props.glass).toBe(true);
  });

  it("the white primary button keeps its fill and no glass", async () => {
    await render(
      <TVButton onPress={() => {}}>
        <Text>Play</Text>
      </TVButton>,
    );
    expect(screen.queryByTestId("tv-glass")).toBeNull();
  });

  it("the segments sit in a pill of glass", async () => {
    await render(
      <TVSegmentedControl
        segments={[
          { key: "a", label: "A" },
          { key: "b", label: "B" },
        ]}
        selected='a'
        onSelect={() => {}}
      />,
    );
    expect(screen.getByTestId("tv-glass").props.glass).toBe(true);
  });

  it("a panel behind text is glass", async () => {
    await render(
      <TVGlassPanel testID='panel'>
        <Text>Overview</Text>
      </TVGlassPanel>,
    );
    expect(screen.getByTestId("panel").props.glass).toBe(true);
  });
});
