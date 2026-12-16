import type { UserDto } from "@jellyfin/sdk/lib/generated-client/models";
import { act, renderHook } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import "@/augmentations/mmkv";
import {
  RECENT_SEARCH_SETTLE_MS,
  RECENT_SEARCHES_STORAGE_PREFIX,
} from "@/constants/Search";
import { clearMmkv } from "@/test-utils/mmkv";
import { userAtom } from "@/utils/atoms/api";
import { storage } from "@/utils/mmkv";
import { useRecentSearches } from "./useRecentSearches";

const renderFor = async (
  userId: string,
  settled?: { query: string; found: boolean },
) => {
  const store = createStore();
  store.set(userAtom, { Id: userId } as UserDto);
  return await renderHook(
    ({ s }: { s?: { query: string; found: boolean } }) => useRecentSearches(s),
    {
      initialProps: { s: settled },
      wrapper: ({ children }) => (
        <JotaiProvider store={store}>{children}</JotaiProvider>
      ),
    },
  );
};

beforeEach(() => {
  clearMmkv();
  jest.useFakeTimers({ doNotFake: ["setImmediate", "queueMicrotask"] });
});
afterEach(() => jest.useRealTimers());

describe("useRecentSearches", () => {
  test("a search that stood with results is kept, for this user only", async () => {
    const { result } = await renderFor("anna", { query: "Dune", found: true });
    expect(result.current.recent).toEqual([]);
    await act(async () => jest.advanceTimersByTime(RECENT_SEARCH_SETTLE_MS));
    expect(result.current.recent).toEqual(["Dune"]);
    expect(storage.get(`${RECENT_SEARCHES_STORAGE_PREFIX}anna`)).toEqual([
      "Dune",
    ]);
    expect((await renderFor("ben")).result.current.recent).toEqual([]);
  });

  test("a search still being typed, or one that found nothing, is not kept", async () => {
    const { result, rerender } = await renderFor("anna", {
      query: "Du",
      found: true,
    });
    await act(async () =>
      jest.advanceTimersByTime(RECENT_SEARCH_SETTLE_MS - 1),
    );
    await rerender({ s: { query: "Dune", found: false } });
    await act(async () => jest.advanceTimersByTime(RECENT_SEARCH_SETTLE_MS));
    expect(result.current.recent).toEqual([]);
  });

  test("clear forgets them", async () => {
    storage.setAny(`${RECENT_SEARCHES_STORAGE_PREFIX}anna`, ["Alien"]);
    const { result } = await renderFor("anna");
    expect(result.current.recent).toEqual(["Alien"]);
    await act(async () => result.current.clear());
    expect(result.current.recent).toEqual([]);
    expect(storage.getString(`${RECENT_SEARCHES_STORAGE_PREFIX}anna`)).toBe(
      undefined,
    );
  });
});
