import { fireEvent, render, screen } from "@testing-library/react-native";
import { RecentSearches } from "./RecentSearches";

describe("RecentSearches", () => {
  test("a tap searches again, Clear forgets", async () => {
    const onPick = jest.fn();
    const onClear = jest.fn();
    await render(
      <RecentSearches
        searches={["Dune", "Alien"]}
        onPick={onPick}
        onClear={onClear}
      />,
    );
    fireEvent.press(screen.getByText("Alien"));
    expect(onPick).toHaveBeenCalledWith("Alien");
    fireEvent.press(screen.getByText("search.clear_recent"));
    expect(onClear).toHaveBeenCalled();
  });

  test("nothing without searches", async () => {
    await render(
      <RecentSearches searches={[]} onPick={jest.fn()} onClear={jest.fn()} />,
    );
    expect(screen.queryByText("search.recent_searches")).toBeNull();
  });
});
