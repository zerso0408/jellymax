import { fireEvent, render, screen } from "@testing-library/react-native";
import { ActiveFilterChips } from "./ActiveFilterChips";

describe("ActiveFilterChips", () => {
  test("a chip per value takes it out, the reset takes all", async () => {
    const remove = jest.fn();
    const onResetAll = jest.fn();
    await render(
      <ActiveFilterChips
        filters={[
          { key: "genre:Comedy", label: "Comedy", remove },
          { key: "year:2024", label: "2024", remove: jest.fn() },
        ]}
        onResetAll={onResetAll}
      />,
    );
    fireEvent.press(screen.getByTestId("active-filter-genre:Comedy"));
    expect(remove).toHaveBeenCalled();
    fireEvent.press(screen.getByTestId("active-filters-reset"));
    expect(onResetAll).toHaveBeenCalled();
  });

  test("nothing while no filter is set", async () => {
    await render(<ActiveFilterChips filters={[]} onResetAll={jest.fn()} />);
    expect(screen.queryByTestId("active-filters-reset")).toBeNull();
  });
});
