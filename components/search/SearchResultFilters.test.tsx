import { fireEvent, render, screen } from "@testing-library/react-native";
import { SearchResultFilters } from "./SearchResultFilters";

describe("SearchResultFilters", () => {
  test("marks the picked chip and reports a new pick", async () => {
    const onChange = jest.fn();
    await render(
      <SearchResultFilters
        filters={["all", "movies", "music"]}
        value='all'
        onChange={onChange}
      />,
    );
    expect(screen.getAllByRole("tab")[0].props.accessibilityState).toEqual({
      selected: true,
    });
    fireEvent.press(screen.getByText("search.filters.music"));
    expect(onChange).toHaveBeenCalledWith("music");
  });

  test("no row when only all is on offer", async () => {
    await render(
      <SearchResultFilters
        filters={["all"]}
        value='all'
        onChange={jest.fn()}
      />,
    );
    expect(screen.queryByRole("tab")).toBeNull();
  });
});
