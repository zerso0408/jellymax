import { act, renderHook } from "@testing-library/react-native";
import { toast } from "sonner-native";
import { stubReactNative } from "@/test-utils/reactNative";
import { useWebSyncPlayPlayer } from "./useWebSyncPlayPlayer";

type Adapter = {
  getState: () => Record<string, unknown>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  seek: (ticks: number) => Promise<void>;
  stop: () => void;
};

const mockRouter = {
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: () => true,
};
let mockAdapter: Adapter | null = null;
const mockRegister = jest.fn((adapter: Adapter) => {
  mockAdapter = adapter;
  return () => {
    mockAdapter = null;
  };
});
const ok = () => jest.fn(async () => {});
const makeSync = () => ({
  enabled: true,
  watching: true,
  playlist: [
    { ItemId: "movie-a", PlaylistItemId: "a" },
    { ItemId: "movie-b", PlaylistItemId: "b" },
  ],
  currentPlaylistItemId: "a",
  hasNext: true,
  hasPrevious: false,
  error: null as string | null,
  registerPlayer: mockRegister,
  stopWatching: ok(),
  notifyBuffering: jest.fn(),
  notifyProgress: jest.fn(),
  notifyEnded: jest.fn(),
  requestPause: ok(),
  requestUnpause: ok(),
  requestSeek: ok(),
  requestStop: ok(),
  requestNext: ok(),
  requestPrevious: ok(),
  requestPlaylistItem: ok(),
  playItems: ok(),
});
let mockSync = makeSync();

jest.mock("@/providers/SyncPlayProvider", () => ({
  useSyncPlay: () => mockSync,
}));
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => mockRouter,
}));

const player = { play: ok(), pause: ok(), seekTo: ok() };

const open = (props: { itemId?: string; offline?: boolean } = {}) =>
  renderHook(() =>
    useWebSyncPlayPlayer({
      playerRef: { current: player },
      itemId: "movie-a",
      offline: false,
      startTicks: 303_000_000,
      ...props,
    }),
  );
type Hook = Awaited<ReturnType<typeof open>>["result"];
const playAt = (hook: Hook, position: number, duration = 100) =>
  act(async () => {
    hook.current.onProgress({ position, duration, progress: 0 } as never);
    hook.current.onPlaybackState({
      isPaused: false,
      isPlaying: true,
      isLoading: false,
      isReadyToSeek: true,
    });
  });
const pauseItself = (hook: Hook) =>
  act(async () => {
    hook.current.onPlaybackState({ isPaused: true, isPlaying: false });
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockSync = makeSync();
  mockAdapter = null;
  stubReactNative({ OS: "web" });
});

describe("following the group", () => {
  test("only where the page plays what the group is on", async () => {
    expect((await open()).result.current.group).toBeDefined();
    expect(
      (await open({ itemId: "movie-b" })).result.current.group,
    ).toBeUndefined();
    expect(
      (await open({ offline: true })).result.current.group,
    ).toBeUndefined();
    mockSync.watching = false;
    expect((await open()).result.current.group).toBeUndefined();
  });

  test("does nothing on a phone, where the native player follows", async () => {
    stubReactNative({ OS: "ios" });
    const { result, unmount } = await open();
    expect(result.current.group).toBeUndefined();
    await unmount();
    expect(mockRegister).not.toHaveBeenCalled();
    expect(mockSync.stopWatching).not.toHaveBeenCalled();
  });
});

describe("the group's commands", () => {
  // The server takes a member for ready within half a second of the group's
  // position: a seek to whole seconds left everyone on "waiting for all".
  test("a seek keeps its fraction of a second", async () => {
    await open();
    expect(mockAdapter?.getState().positionTicks).toBe(303_000_000);
    await mockAdapter?.seek(998_730_000);
    expect(player.seekTo).toHaveBeenCalledWith(99.873);
    expect(mockAdapter?.getState().positionTicks).toBe(998_730_000);
  });

  test("a stop closes the player and stays in the group", async () => {
    jest.useFakeTimers();
    const { unmount } = await open();
    mockAdapter?.stop();
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    await unmount();
    jest.runAllTimers();
    expect(mockSync.stopWatching).not.toHaveBeenCalled();
    jest.useRealTimers();
  });
});

describe("what the user does", () => {
  test("goes to the group, not to the player", async () => {
    const { result } = await open();
    await playAt(result, 40);
    result.current.group?.togglePlay();
    expect(mockSync.requestPause).toHaveBeenCalledTimes(1);
    await pauseItself(result);
    result.current.group?.togglePlay();
    expect(mockSync.requestUnpause).toHaveBeenCalledTimes(1);
    result.current.group?.seek(61_500);
    expect(mockSync.requestSeek).toHaveBeenCalledWith(615_000_000);
    expect(player.play).not.toHaveBeenCalled();
    expect(player.pause).not.toHaveBeenCalled();
    expect(player.seekTo).not.toHaveBeenCalled();
  });

  test("an item in the queue is jumped to, another replaces the queue", async () => {
    const { result } = await open();
    result.current.group?.playItem("movie-b");
    expect(mockSync.requestPlaylistItem).toHaveBeenCalledWith("b");
    result.current.group?.playItem("episode");
    expect(mockSync.playItems).toHaveBeenCalledWith(["episode"], 0, 0);
  });

  test("closing the player leaves the video, not the group", async () => {
    jest.useFakeTimers();
    const { unmount } = await open();
    await unmount();
    jest.runAllTimers();
    expect(mockSync.stopWatching).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  test("a page that takes over keeps the user watching", async () => {
    jest.useFakeTimers();
    const first = await open();
    const second = await open();
    await first.unmount();
    jest.runAllTimers();
    expect(mockSync.stopWatching).not.toHaveBeenCalled();
    await second.unmount();
    jest.runAllTimers();
    jest.useRealTimers();
  });
});

describe("what the group hears", () => {
  test("the end of the video, once it stops by itself there", async () => {
    const { result } = await open();
    await playAt(result, 40);
    await pauseItself(result);
    expect(mockSync.notifyEnded).not.toHaveBeenCalled();
    await playAt(result, 99.6);
    await pauseItself(result);
    expect(mockSync.notifyEnded).toHaveBeenCalledWith("a");
  });

  test("no end when the group paused it there", async () => {
    const { result } = await open();
    await playAt(result, 99.6);
    await mockAdapter?.pause();
    await pauseItself(result);
    expect(mockSync.notifyEnded).not.toHaveBeenCalled();
  });

  test("a broken video as one that is not ready", async () => {
    const { result } = await open();
    await playAt(result, 40);
    expect(mockAdapter?.getState().isReady).toBe(true);
    await act(async () => result.current.onError());
    expect(mockAdapter?.getState().isReady).toBe(false);
    expect(mockSync.notifyBuffering).toHaveBeenLastCalledWith(true);
  });
});

test("a refusal shows over the player", async () => {
  const { rerender } = await open();
  mockSync = { ...mockSync, error: "Not allowed" };
  await rerender({});
  expect(jest.mocked(toast).error).toHaveBeenCalledWith("Not allowed");
});
