import { fireEvent, render, screen } from "@testing-library/react-native";
import { Dimensions } from "react-native";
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
    await fireEvent.press(screen.getByText("Alien"));
    expect(onPick).toHaveBeenCalledWith("Alien");
    await fireEvent.press(screen.getByText("search.clear_recent"));
    expect(onClear).toHaveBeenCalled();
  });

  test("nothing without searches", async () => {
    await render(
      <RecentSearches searches={[]} onPick={jest.fn()} onClear={jest.fn()} />,
    );
    expect(screen.queryByText("search.recent_searches")).toBeNull();
  });

  // Side by side there, where the phone has a list: either searches again.
  test("a tap searches again in a large window too", async () => {
    const window = Dimensions.get("window");
    Dimensions.set({ window: { ...window, width: 820, height: 1180 } });
    const onPick = jest.fn();
    await render(
      <RecentSearches
        searches={["Dune", "Alien"]}
        onPick={onPick}
        onClear={jest.fn()}
      />,
    );
    await fireEvent.press(screen.getByText("Dune"));
    expect(onPick).toHaveBeenCalledWith("Dune");
    Dimensions.set({ window });
  });
});
