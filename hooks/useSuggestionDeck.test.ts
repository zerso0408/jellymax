import { act, renderHook } from "@testing-library/react-native";
import { useSuggestionDeck } from "./useSuggestionDeck";

const titles = (...ids: string[]) => ids.map((Id) => ({ Id }));

test("goes through the batch, then asks for another without repeating", async () => {
  const fetchMore = jest.fn(async () => titles("b", "c"));
  const { result } = await renderHook(() =>
    useSuggestionDeck(titles("a", "b"), fetchMore),
  );
  expect(result.current.item?.Id).toBe("a");

  await act(() => result.current.next());
  expect(result.current.item?.Id).toBe("b");
  expect(fetchMore).not.toHaveBeenCalled();

  await act(() => result.current.next());
  expect(result.current.item?.Id).toBe("c");
});

test("starts over when no more come", async () => {
  const { result } = await renderHook(() =>
    useSuggestionDeck(titles("a", "b"), () =>
      Promise.reject(new Error("offline")),
    ),
  );
  await act(() => result.current.next());
  await act(() => result.current.next());
  expect(result.current.item?.Id).toBe("a");
  expect(result.current.isLoading).toBe(false);
});

test("a list of one title offers no other", async () => {
  const { result } = await renderHook(() =>
    useSuggestionDeck(titles("a"), async () => []),
  );
  expect(result.current.hasNext).toBe(false);
});
