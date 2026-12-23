import { render, screen } from "@testing-library/react-native";
import { stubReactNative } from "@/test-utils/reactNative";
import { bookFromParts } from "@/utils/audiobooks/books";
import { AudiobookHeroCard } from "./AudiobookHeroCard";

jest.mock("@/providers/AudiobookPlayerProvider", () => ({
  useAudiobookPlayer: () => ({ book: null, isPlaying: false }),
}));

const book = bookFromParts([
  { Id: "p1", Name: "p1", Type: "AudioBook", ServerId: "s", ParentId: "f" },
]);

// React reported "<button> cannot contain a nested <button>" in the browser.
test.each([
  ["web", 1],
  ["android", 2],
] as const)(
  "on %s the card and its play button are %i button(s)",
  async (OS, buttons) => {
    stubReactNative({ OS });
    await render(<AudiobookHeroCard book={book} kind='discover' />);

    expect(screen.getAllByRole("button")).toHaveLength(buttons);
    expect(
      screen.getByRole("button", { name: "audiobooks.play" }),
    ).toBeTruthy();
  },
);
