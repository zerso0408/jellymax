import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { TVButton } from "./TVButton";

jest.mock(
  "@/constants/TVTypography",
  () => jest.requireActual("@/test-utils/stubModules").emptyTVTypographyModule,
);
jest.mock("@/providers/InactivityProvider", () => ({
  useInactivity: () => ({ resetInactivityTimer: () => {} }),
}));

describe("TVButton label", () => {
  // A row of symbols says what each does on the button the remote is on.
  test("shows an icon button's label while it has the focus", async () => {
    await render(
      <TVButton onPress={() => {}} square label='Gesehen'>
        <Text>icon</Text>
      </TVButton>,
    );
    expect(screen.queryByTestId("tv-button-label")).toBeNull();
    expect(screen.getByLabelText("Gesehen")).toBeTruthy();

    await fireEvent(screen.getByRole("button"), "focus");
    expect(screen.getByTestId("tv-button-label")).toHaveTextContent("Gesehen");

    await fireEvent(screen.getByRole("button"), "blur");
    expect(screen.queryByTestId("tv-button-label")).toBeNull();
  });

  test("keeps no room for a label it does not have", async () => {
    await render(
      <TVButton onPress={() => {}}>
        <Text>Abspielen</Text>
      </TVButton>,
    );
    await fireEvent(screen.getByRole("button"), "focus");
    expect(screen.queryByTestId("tv-button-label")).toBeNull();
  });
});
