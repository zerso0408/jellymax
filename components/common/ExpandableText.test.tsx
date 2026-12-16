import { render, screen, userEvent } from "@testing-library/react-native";
import { ExpandableText } from "./ExpandableText";

describe("ExpandableText", () => {
  // An episode's overview: two lines in the list, the rest on a tap.
  test("opens in full on a tap and closes on the next", async () => {
    await render(<ExpandableText text='A long overview' lines={2} />);
    const text = screen.getByText("A long overview");
    expect(text.props.numberOfLines).toBe(2);
    await userEvent.press(text);
    expect(screen.getByText("A long overview").props.numberOfLines).toBe(
      undefined,
    );
    await userEvent.press(screen.getByText("A long overview"));
    expect(screen.getByText("A long overview").props.numberOfLines).toBe(2);
  });
});
