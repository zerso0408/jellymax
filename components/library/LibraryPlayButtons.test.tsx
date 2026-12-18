import { render, screen } from "@testing-library/react-native";
import { LibraryPlayButtons } from "./LibraryPlayButtons";

// Only a playlist has an order of its own to play; a library is shuffled.
test("offers Play All only where it is handed one", async () => {
  const { rerender } = await render(
    <LibraryPlayButtons onShuffle={jest.fn()} disabled={false} />,
  );
  expect(screen.queryByLabelText("library.play_all")).toBeNull();
  expect(screen.getByLabelText("player.shuffle")).toBeTruthy();

  await rerender(
    <LibraryPlayButtons
      onPlayAll={jest.fn()}
      onShuffle={jest.fn()}
      disabled={false}
    />,
  );
  expect(screen.getByLabelText("library.play_all")).toBeTruthy();
});
