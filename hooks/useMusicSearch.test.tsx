import { act, renderHook, waitFor } from "@testing-library/react-native";
import { createStore, Provider as JotaiProvider } from "jotai";
import type { ReactNode } from "react";
import { QueryWrapper } from "@/test-utils/queryWrapper";
import { apiAtom, userAtom } from "@/utils/atoms/api";
import { useMusicSearch } from "./useMusicSearch";

const mockGetItems = jest.fn();
const mockGetArtists = jest.fn();
jest.mock("@jellyfin/sdk/lib/utils/api", () => ({
  getLibraryApi: () => ({ getItems: mockGetItems }),
  getArtistApi: () => ({ getArtists: mockGetArtists }),
}));

const store = createStore();
store.set(apiAtom, {} as never);
store.set(userAtom, { Id: "user" } as never);
const wrapper = ({ children }: { children: ReactNode }) => (
  <JotaiProvider store={store}>
    <QueryWrapper>{children}</QueryWrapper>
  </JotaiProvider>
);

beforeEach(() => {
  mockGetItems.mockReset();
  mockGetArtists.mockReset();
  mockGetItems.mockImplementation(({ includeItemTypes }) =>
    Promise.resolve({
      data: { Items: [{ Id: includeItemTypes[0], Type: includeItemTypes[0] }] },
    }),
  );
  mockGetArtists.mockResolvedValue({ data: { Items: [{ Id: "artist" }] } });
});

describe("useMusicSearch", () => {
  it("asks nothing for an empty search", async () => {
    const { result } = await renderHook(() => useMusicSearch("lib", "  "), {
      wrapper,
    });
    // Longer than the pause the search waits for.
    await act(() => new Promise((resolve) => setTimeout(resolve, 400)));

    expect(result.current.active).toBe(false);
    expect(mockGetItems).not.toHaveBeenCalled();
    expect(mockGetArtists).not.toHaveBeenCalled();
  });

  it("asks once typing pauses, for artists, albums and songs of the library", async () => {
    const { result, rerender } = await renderHook(
      ({ search }: { search: string }) => useMusicSearch("lib", search),
      { wrapper, initialProps: { search: "a" } },
    );
    await rerender({ search: "ab" });
    await rerender({ search: "abba" });
    await waitFor(() => expect(result.current.data).toBeDefined());

    expect(mockGetArtists).toHaveBeenCalledTimes(1);
    expect(mockGetArtists).toHaveBeenCalledWith(
      expect.objectContaining({ parentId: "lib", searchTerm: "abba" }),
    );
    expect(mockGetItems).toHaveBeenCalledTimes(2);
    expect(result.current.data).toEqual({
      artists: [{ Id: "artist" }],
      albums: [{ Id: "MusicAlbum", Type: "MusicAlbum" }],
      tracks: [{ Id: "Audio", Type: "Audio" }],
    });
  });
});
