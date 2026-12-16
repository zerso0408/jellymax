import { act, renderHook, waitFor } from "@testing-library/react-native";
import { getDefaultStore } from "jotai";
import { toast } from "sonner-native";
import type { SeerrApi } from "@/hooks/useSeerr";
import { QueryWrapper } from "@/test-utils/queryWrapper";
import { makeSeerrApi, type SeerrReply } from "@/test-utils/seerr";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { MediaStatus } from "@/utils/seerr/types";
import {
  useRemoveFromSeerrWatchlist,
  useSeerrWatchlistShelves,
  useSeerrWatchlistToggle,
} from "./useSeerrWatchlist";

const mockGetItems = jest.fn();
jest.mock("@jellyfin/sdk/lib/utils/api", () => ({
  ...jest.requireActual("@jellyfin/sdk/lib/utils/api"),
  getLibraryApi: () => ({ getItems: mockGetItems }),
}));

let mockSeerrApi: SeerrApi | undefined;
let mockHidden = false;
jest.mock("@/hooks/useSeerr", () => ({
  ...jest.requireActual("@/hooks/useSeerr"),
  useSeerr: () => ({ seerrApi: mockSeerrApi, seerrUser: { id: 7 } }),
}));
jest.mock("@/utils/atoms/settings", () => ({
  useSettings: () => ({ settings: { hideWatchlistsTab: mockHidden } }),
}));
jest.mock("sonner-native", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/utils/log", () => ({
  logAndCaptureError: jest.fn(),
  writeErrorLog: jest.fn(),
  writeToLog: jest.fn(),
}));

const MATRIX = { tmdbId: 603, mediaType: "movie" as const, title: "Matrix" };

/** A Seerr whose watchlist starts as `initial` and changes as it is asked. */
const seerrWith = (
  initial: { tmdbId: number; mediaType: string }[],
  { refuse = false } = {},
) => {
  let list = [...initial];
  const reply: SeerrReply = ({ method, url }) => {
    if (method === "get" && url === "/api/v1/discover/watchlist") {
      return { data: { page: 1, totalPages: 1, results: list } };
    }
    if (refuse) return { status: 500 };
    if (method === "post" && url === "/api/v1/watchlist") {
      list = [...list, MATRIX];
      return { status: 201 };
    }
    if (method === "delete" && url === "/api/v1/watchlist/603") {
      list = list.filter((e) => e.tmdbId !== 603);
      return { status: 204 };
    }
    return undefined;
  };
  return makeSeerrApi(reply);
};

beforeEach(() => {
  mockHidden = false;
  jest.clearAllMocks();
});

test("tells a title on the list and takes it off", async () => {
  mockSeerrApi = seerrWith([MATRIX]);
  const { result } = await renderHook(() => useSeerrWatchlistToggle(MATRIX), {
    wrapper: QueryWrapper,
  });
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.onList).toBe(true);

  await act(async () => result.current.toggle());

  await waitFor(() => expect(result.current.onList).toBe(false));
  expect(toast.success).toHaveBeenCalledWith("watchlists.toasts.removed");
});

test("puts a title on the list", async () => {
  mockSeerrApi = seerrWith([]);
  const { result } = await renderHook(() => useSeerrWatchlistToggle(MATRIX), {
    wrapper: QueryWrapper,
  });
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.onList).toBe(false);

  await act(async () => result.current.toggle());

  await waitFor(() => expect(result.current.onList).toBe(true));
  expect(toast.success).toHaveBeenCalledWith("watchlists.toasts.added");
});

test("puts the bookmark back when Seerr refuses", async () => {
  mockSeerrApi = seerrWith([], { refuse: true });
  const { result } = await renderHook(() => useSeerrWatchlistToggle(MATRIX), {
    wrapper: QueryWrapper,
  });
  await waitFor(() => expect(result.current.ready).toBe(true));

  await act(async () => result.current.toggle());

  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith("watchlists.toasts.add_failed"),
  );
  expect(result.current.onList).toBe(false);
});

test("is not ready while the user has hidden the watchlist", async () => {
  mockHidden = true;
  mockSeerrApi = seerrWith([MATRIX]);
  const { result } = await renderHook(() => useSeerrWatchlistToggle(MATRIX), {
    wrapper: QueryWrapper,
  });
  expect(result.current.onList).toBe(false);
});

describe("watched titles", () => {
  test("leave the watchlist by themselves", async () => {
    getDefaultStore().set(apiAtom, {} as never);
    getDefaultStore().set(userAtom, { Id: "user-1" } as never);
    mockGetItems.mockResolvedValue({
      data: { Items: [{ Id: "jf-603", UserData: { Played: true } }] },
    });
    const deleted: string[] = [];
    mockSeerrApi = makeSeerrApi(({ method, url }) => {
      if (method === "get" && url === "/api/v1/discover/watchlist") {
        return {
          data: {
            page: 1,
            totalPages: 1,
            results: deleted.length ? [] : [MATRIX],
          },
        };
      }
      if (method === "get" && url === "/api/v1/movie/603") {
        return {
          data: {
            id: 603,
            title: "Matrix",
            mediaInfo: {
              status: MediaStatus.AVAILABLE,
              jellyfinMediaId: "jf-603",
            },
          },
        };
      }
      if (method === "delete" && url) {
        deleted.push(url);
        return { status: 204 };
      }
      return undefined;
    });

    const { result } = await renderHook(() => useSeerrWatchlistShelves(), {
      wrapper: QueryWrapper,
    });

    await waitFor(() => expect(deleted).toEqual(["/api/v1/watchlist/603"]));
    expect(result.current.visibleCount).toBe(0);
    expect(mockGetItems).toHaveBeenCalledWith(
      expect.objectContaining({ ids: ["jf-603"], userId: "user-1" }),
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  test("stay while they are not watched", async () => {
    getDefaultStore().set(apiAtom, {} as never);
    getDefaultStore().set(userAtom, { Id: "user-1" } as never);
    mockGetItems.mockResolvedValue({
      data: { Items: [{ Id: "jf-603", UserData: { Played: false } }] },
    });
    mockSeerrApi = makeSeerrApi(({ method, url }) => {
      if (url === "/api/v1/discover/watchlist") {
        return { data: { page: 1, totalPages: 1, results: [MATRIX] } };
      }
      if (url === "/api/v1/movie/603") {
        return {
          data: {
            id: 603,
            title: "Matrix",
            mediaInfo: {
              status: MediaStatus.AVAILABLE,
              jellyfinMediaId: "jf-603",
            },
          },
        };
      }
      if (method === "delete") throw new Error("must not delete");
      return undefined;
    });

    const { result } = await renderHook(() => useSeerrWatchlistShelves(), {
      wrapper: QueryWrapper,
    });

    await waitFor(() => expect(mockGetItems).toHaveBeenCalled());
    await waitFor(() =>
      expect(result.current.shelves.map((s) => s.shelf)).toEqual(["available"]),
    );
    expect(result.current.visibleCount).toBe(1);
  });
});

test("a read on its way does not put a removed title back", async () => {
  let list = [MATRIX];
  let holdReads = false;
  const heldReads: (() => void)[] = [];
  let seen: string[] = [];
  const api = makeSeerrApi(({ method, url }) => {
    if (method === "get" && url === "/api/v1/discover/watchlist") {
      return { data: { page: 1, totalPages: 1, results: list } };
    }
    if (method === "delete") {
      list = [];
      return { status: 204 };
    }
    return undefined;
  });
  // A slow read: it answers the list as it was when it was asked.
  const answer = api.axios.defaults.adapter as (c: unknown) => Promise<unknown>;
  api.axios.defaults.adapter = async (config) => {
    const { method } = config as { method?: string };
    if (method === "delete") {
      // The old read answers while the removal is still on its way.
      for (const release of heldReads) release();
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    const response = await answer(config);
    if (holdReads && method === "get") {
      await new Promise<void>((resolve) => heldReads.push(resolve));
    }
    return response as never;
  };
  mockSeerrApi = api;

  const { result } = await renderHook(
    () => ({
      shelves: useSeerrWatchlistShelves(),
      remove: useRemoveFromSeerrWatchlist(),
    }),
    { wrapper: QueryWrapper },
  );
  await waitFor(() => expect(result.current.shelves.data).toHaveLength(1));

  holdReads = true;
  await act(async () => {
    void result.current.shelves.refetch();
  });
  holdReads = false;
  let removal: Promise<boolean> | undefined;
  await act(async () => {
    removal = result.current.remove(MATRIX);
    // While the removal is out, the list must never show the title again.
    for (let i = 0; i < 10; i++) {
      await new Promise((resolve) => setTimeout(resolve, 5));
      seen = [...seen, JSON.stringify(result.current.shelves.data)];
    }
    await removal;
  });

  expect(seen.filter((s) => s.includes("603"))).toEqual([]);
  await waitFor(() => expect(result.current.shelves.data).toEqual([]));
  expect(result.current.shelves.visibleCount).toBe(0);
});
