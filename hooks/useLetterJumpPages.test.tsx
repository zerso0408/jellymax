import type { BaseItemDto } from "@jellyfin/sdk/lib/generated-client/models";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import { makeApi } from "@/test-utils/jellyfinApi";
import type {
  AlphabetJumpParams,
  ListWindow,
} from "@/utils/jellyfin/alphabetJump";
import { type LetterPage, useLetterJumpPages } from "./useLetterJumpPages";

let mockApi: ReturnType<typeof makeApi>;

jest.mock("@/providers/JellyfinProvider", () => {
  const { atom } = jest.requireActual("jotai");
  return {
    apiAtom: atom(() => mockApi),
    userAtom: atom({ Id: "user-1" }),
  };
});

const PAGE_SIZE = 3;
/** A list of ten titles, A to J, one each. */
const TITLES: BaseItemDto[] = "ABCDEFGHIJ".split("").map((letter) => ({
  Id: letter,
  Name: `${letter} title`,
  SortName: `${letter} title`,
}));

/** Serves TITLES as the server would, the name bounds included. */
const fetchPage = jest.fn(
  async (
    window: ListWindow,
    bounds?: AlphabetJumpParams,
  ): Promise<LetterPage> => {
    const matching = TITLES.filter(
      (title) =>
        !bounds?.nameLessThan || (title.SortName ?? "") < bounds.nameLessThan,
    );
    return {
      items: matching.slice(window.start, window.start + window.limit),
      total: matching.length,
    };
  },
);

const renderPages = async (version: string) => {
  mockApi = makeApi();
  mockApi.mock.onGet(/\/System\/Info\/Public/).reply(200, { Version: version });
  const client = new QueryClient({
    defaultOptions: {
      queries: { gcTime: Number.POSITIVE_INFINITY, retry: false },
    },
  });
  const store = createStore();
  return renderHook(
    () =>
      useLetterJumpPages({
        queryKey: ["letters"],
        fetchPage,
        enabled: true,
        pageSize: PAGE_SIZE,
      }),
    {
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <QueryClientProvider client={client}>
          <JotaiProvider store={store}>{children}</JotaiProvider>
        </QueryClientProvider>
      ),
    },
  );
};

const names = (items: BaseItemDto[]) => items.map((item) => item.Id).join("");

beforeEach(() => fetchPage.mockClear());

describe("useLetterJumpPages", () => {
  test("opens at the top, one page in", async () => {
    const { result } = await renderPages("10.10.7");
    await waitFor(() => expect(names(result.current.items)).toBe("ABC"));
    expect(result.current.canJump).toBe(true);
  });

  test("a jump opens at the letter and loads the page ahead of it", async () => {
    const { result } = await renderPages("10.10.7");
    await waitFor(() => expect(result.current.items.length).toBe(3));

    await act(() => result.current.jumpTo("F"));

    // F onwards, then the three before it put in ahead.
    await waitFor(() => expect(names(result.current.items)).toBe("CDEFGH"));
    expect(result.current.activeLetter).toBe("F");
    expect(result.current.hasPreviousPage).toBe(true);
  });

  test("the rail keeps the jump's letter until the list is scrolled by hand", async () => {
    const { result } = await renderPages("10.10.7");
    await waitFor(() => expect(result.current.items.length).toBe(3));
    await act(() => result.current.jumpTo("F"));
    await waitFor(() => expect(result.current.items.length).toBe(6));

    // The page put in ahead showing for a moment.
    await act(async () =>
      result.current.onViewableItemsChanged({
        viewableItems: [{ item: TITLES[4], index: 2 }],
      }),
    );
    expect(result.current.activeLetter).toBe("F");

    await act(async () => {
      result.current.onScrollBeginDrag();
      result.current.onViewableItemsChanged({
        viewableItems: [{ item: TITLES[4], index: 2 }],
      });
    });
    expect(result.current.activeLetter).toBe("E");
  });

  test("offers no jump on a server whose name bounds are wrong", async () => {
    const { result } = await renderPages("10.11.1");
    await waitFor(() => expect(result.current.items.length).toBe(3));
    expect(result.current.canJump).toBe(false);
  });
});
