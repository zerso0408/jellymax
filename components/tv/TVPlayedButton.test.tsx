import { fireEvent, render, screen } from "@testing-library/react-native";
import { Colors } from "@/constants/Colors";
import { TVPlayedButton } from "./TVPlayedButton";

const mockToggle = jest.fn();
jest.mock("@/hooks/useMarkAsPlayed", () => ({
  useMarkAsPlayed: () => mockToggle,
}));
jest.mock("@/components/tv/hooks/useTVFocusAnimation", () => ({
  useTVFocusAnimation: () => ({
    focused: false,
    handleFocus: () => {},
    handleBlur: () => {},
    animatedStyle: {},
  }),
}));
jest.mock("@expo/vector-icons", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    Ionicons: ({ name, color }: { name: string; color: string }) => (
      <Text testID='played-icon'>{`${name} ${color}`}</Text>
    ),
  };
});

const SERIES = {
  Id: "series-1",
  Type: "Series",
  UserData: { Played: false },
} as never;

describe("TVPlayedButton", () => {
  // A series page holds its series under a key the optimistic update does
  // not reach: the button must still answer the press at once.
  test("lights up green as soon as it is pressed", async () => {
    await render(<TVPlayedButton item={SERIES} />);
    expect(screen.getByTestId("played-icon")).toHaveTextContent(
      "checkmark-circle-outline #FFFFFF",
    );

    await fireEvent.press(screen.getByRole("button"));

    expect(mockToggle).toHaveBeenCalledWith(true);
    expect(screen.getByTestId("played-icon")).toHaveTextContent(
      `checkmark-circle ${Colors.watchedSoft}`,
    );
  });
});
