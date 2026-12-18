import { fireEvent, render, screen } from "@testing-library/react-native";
import { SEARCH_BAR_ONE_ROW_MIN_WIDTH } from "@/constants/Search";
import { SearchBarWide, searchBarWideHeight } from "./SearchBarWide";

describe("SearchBarWide", () => {
  it("reports what is typed, and clears it", async () => {
    const onChangeText = jest.fn();
    await render(
      <SearchBarWide top={0} value='dune' onChangeText={onChangeText} />,
    );
    await fireEvent.changeText(screen.getByTestId("search-field"), "dune 2");
    expect(onChangeText).toHaveBeenLastCalledWith("dune 2");
    await fireEvent.press(screen.getByLabelText("search.clear_recent"));
    expect(onChangeText).toHaveBeenLastCalledWith("");
  });

  it("has nothing to clear while empty", async () => {
    await render(<SearchBarWide top={0} value='' onChangeText={jest.fn()} />);
    expect(screen.queryByLabelText("search.clear_recent")).toBeNull();
  });

  it("takes a second row in a narrow window", () => {
    expect(
      searchBarWideHeight(SEARCH_BAR_ONE_ROW_MIN_WIDTH - 1),
    ).toBeGreaterThan(searchBarWideHeight(SEARCH_BAR_ONE_ROW_MIN_WIDTH));
  });
});
