import { render, screen } from "@testing-library/react-native";
import { Platform, Text } from "react-native";
import { RoundButton } from "./RoundButton";

jest.mock("@/hooks/useHaptic", () => ({ useHaptic: () => jest.fn() }));
jest.mock("expo-blur", () => {
  const { View } = jest.requireActual("react-native");
  return { BlurView: () => <View testID='blur' /> };
});

describe("RoundButton", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  // The browser and the desktop app drew a grey disc behind the favorite and
  // watched icons that no phone has (2026-12-22).
  it.each(["web", "ios", "android"] as const)(
    "draws no backdrop behind the glyph on %s",
    async (os) => {
      jest.replaceProperty(Platform, "OS", os);
      await render(
        <RoundButton size='large'>
          <Text>glyph</Text>
        </RoundButton>,
      );
      expect(screen.getByText("glyph")).toBeTruthy();
      expect(screen.queryByTestId("blur")).toBeNull();
    },
  );
});
