import { fireEvent, render, screen } from "@testing-library/react-native";
import { LibraryTabChip } from "./LibraryTabChip";

describe("LibraryTabChip", () => {
  test("opens its tab, and picked, goes back to the items", async () => {
    const onSelect = jest.fn();
    const view = await render(
      <LibraryTabChip tab='collections' selected={false} onSelect={onSelect} />,
    );
    fireEvent.press(screen.getByTestId("library-tab-chip-collections"));
    expect(onSelect).toHaveBeenLastCalledWith("collections");

    await view.rerender(
      <LibraryTabChip tab='collections' selected onSelect={onSelect} />,
    );
    expect(
      screen.getByTestId("library-tab-chip-collections").props
        .accessibilityState,
    ).toEqual({ selected: true });
    fireEvent.press(screen.getByTestId("library-tab-chip-collections"));
    expect(onSelect).toHaveBeenLastCalledWith("items");
  });
});
