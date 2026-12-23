import { render, screen } from "@testing-library/react-native";
import { stubReactNative } from "@/test-utils/reactNative";
import { HeaderIcon, type HeaderIconName } from "./HeaderIcon";

jest.mock("@expo/vector-icons", () => {
  const { View } = jest.requireActual("react-native");
  return {
    Feather: () => null,
    MaterialIcons: ({ name, color }: { name: string; color: string }) => (
      <View testID={`filled-${name}`} accessibilityValue={{ text: color }} />
    ),
  };
});
jest.mock("expo-symbols", () => {
  const { View } = jest.requireActual("react-native");
  return {
    SymbolView: ({ name }: { name: { web: string } }) => (
      <View testID={`symbol-${name.web}`} />
    ),
  };
});

const STATES: [HeaderIconName, HeaderIconName, string][] = [
  ["favorited", "favorite", "favorite"],
  ["watchlisted", "watchlist", "bookmark"],
  ["played", "unplayed", "check-circle"],
];

// The web's symbol font has outlines only: on and off looked the same.
test.each(STATES)(
  "in the browser %s is filled, %s is not",
  async (on, off, glyph) => {
    stubReactNative({ OS: "web" });
    await render(<HeaderIcon name={on} tintColor='red' />);
    expect(screen.getByTestId(`filled-${glyph}`)).toHaveAccessibilityValue({
      text: "red",
    });

    await render(<HeaderIcon name={off} />);
    expect(screen.queryByTestId(`filled-${glyph}`)).toBeNull();
  },
);

test("a phone keeps its own symbols", async () => {
  stubReactNative({ OS: "ios" });
  await render(<HeaderIcon name='favorited' />);
  expect(screen.getByTestId("symbol-favorite")).toBeTruthy();
});
