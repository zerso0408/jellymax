import { render, screen } from "@testing-library/react-native";
import { Platform, StyleSheet } from "react-native";
import { Colors } from "@/constants/Colors";
import { WatchedIndicator } from "./WatchedIndicator";

beforeAll(() => {
  Object.defineProperty(Platform, "isTV", { value: true, configurable: true });
});
afterAll(() => {
  Object.defineProperty(Platform, "isTV", { value: false, configurable: true });
});

describe("WatchedIndicator on TV", () => {
  // The phone's green check, in a softer green that does not shout across a
  // room.
  test("marks a watched episode with the soft green check", async () => {
    await render(
      <WatchedIndicator
        item={{
          Id: "e1",
          Type: "Episode",
          UserData: { Key: "", Played: true },
        }}
      />,
    );

    const check = screen.getByTestId("tv-watched-check");
    expect(StyleSheet.flatten(check.props.style).backgroundColor).toBe(
      Colors.watchedSoft,
    );
  });

  // Season covers on the series page carry the same marks as a series.
  test("marks a watched season, and counts a season's episodes left", async () => {
    await render(
      <WatchedIndicator
        item={{ Id: "s1", Type: "Season", UserData: { Key: "", Played: true } }}
      />,
    );
    expect(screen.getByTestId("tv-watched-check")).toBeTruthy();

    await render(
      <WatchedIndicator
        item={{
          Id: "s2",
          Type: "Season",
          UserData: { Key: "", Played: false, UnplayedItemCount: 7 },
        }}
      />,
    );
    expect(screen.getByText("7")).toBeTruthy();
  });

  test("marks nothing on an unwatched episode", async () => {
    await render(
      <WatchedIndicator
        item={{
          Id: "e2",
          Type: "Episode",
          UserData: { Key: "", Played: false },
        }}
      />,
    );
    expect(screen.queryByTestId("tv-watched-check")).toBeNull();
  });
});
