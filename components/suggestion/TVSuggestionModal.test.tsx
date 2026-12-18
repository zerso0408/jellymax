// Spec for app/(auth)/tv-suggestion-modal.tsx, which Expo Router would turn
// into a route if it stood beside it.
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Provider as JotaiProvider } from "jotai";
import TVSuggestionModal from "@/app/(auth)/tv-suggestion-modal";
import { tvSuggestionModalAtom } from "@/utils/atoms/tvSuggestionModal";
import { store } from "@/utils/store";

const RN = jest.requireActual("react-native");
Object.defineProperty(RN, "TVFocusGuideView", {
  value: RN.View,
  configurable: true,
});
const mockBack = jest.fn();
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ back: mockBack }),
}));
jest.mock("@/providers/JellyfinProvider", () =>
  jest.requireActual("@/test-utils/realSessionAtoms"),
);
// Its trailer plays in the native player, which Jest has none of.
jest.mock("@/components/tv/TVTrailerButton", () => ({
  TVTrailerButton: () => null,
}));

const title = { Id: "a", Name: "Alpha", Type: "Movie" as const };

// The tab below drops a push while this route stands over it, so "Zum Titel"
// closed the suggestion and opened nothing (Apple TV, 2026-12-18).
test("opens the title only once the suggestion is gone", async () => {
  const onOpen = jest.fn();
  store.set(tvSuggestionModalAtom, {
    titles: [title],
    fetchMore: async () => [],
    onOpen,
  });
  const { unmount } = await render(
    <JotaiProvider store={store}>
      <TVSuggestionModal />
    </JotaiProvider>,
  );

  await fireEvent.press(screen.getByText("library.suggest.open"));
  expect(mockBack).toHaveBeenCalledTimes(1);
  expect(onOpen).not.toHaveBeenCalled();

  await act(async () => unmount());
  expect(onOpen).toHaveBeenCalledWith(title);
  expect(store.get(tvSuggestionModalAtom)).toBeNull();
});

test("opens nothing when it was only closed", async () => {
  const onOpen = jest.fn();
  store.set(tvSuggestionModalAtom, {
    titles: [title],
    fetchMore: async () => [],
    onOpen,
  });
  const { unmount } = await render(
    <JotaiProvider store={store}>
      <TVSuggestionModal />
    </JotaiProvider>,
  );
  await act(async () => unmount());
  expect(onOpen).not.toHaveBeenCalled();
});
