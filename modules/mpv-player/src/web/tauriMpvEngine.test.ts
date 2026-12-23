import type { WebPlayerCallbacks } from "./engine";
import { createTauriMpvEngine, resetTauriMpvForTests } from "./tauriMpvEngine";

type Observer = (change: { name: string; data: unknown }) => void;
type Listener = (event: Record<string, unknown>) => void;

const mpv = {
  observer: null as Observer | null,
  listener: null as Listener | null,
  properties: {} as Record<string, unknown>,
  commands: [] as unknown[][],
  set: [] as [string, unknown][],
};

jest.mock("tauri-plugin-libmpv-api", () => ({
  init: jest.fn(async () => "main"),
  observeProperties: jest.fn(async (_list: unknown, observer: Observer) => {
    mpv.observer = observer;
    return () => {
      mpv.observer = null;
    };
  }),
  listenEvents: jest.fn(async (listener: Listener) => {
    mpv.listener = listener;
    return () => {
      mpv.listener = null;
    };
  }),
  command: jest.fn(async (name: string, args: unknown[] = []) => {
    mpv.commands.push([name, ...args]);
  }),
  setProperty: jest.fn(async (name: string, value: unknown) => {
    mpv.set.push([name, value]);
  }),
  getProperty: jest.fn(async (name: string) => {
    if (!(name in mpv.properties)) throw new Error(`no ${name}`);
    return mpv.properties[name];
  }),
}));

const callbacks = (): jest.Mocked<WebPlayerCallbacks> => ({
  onLoad: jest.fn(),
  onPlaybackStateChange: jest.fn(),
  onProgress: jest.fn(),
  onError: jest.fn(),
  onTracksReady: jest.fn(),
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const lastState = (cb: jest.Mocked<WebPlayerCallbacks>) =>
  cb.onPlaybackStateChange.mock.calls.at(-1)?.[0];

beforeEach(() => {
  resetTauriMpvForTests();
  mpv.observer = null;
  mpv.listener = null;
  mpv.properties = {};
  mpv.commands = [];
  mpv.set = [];
});

const loaded = async (
  source = { url: "https://jf/Videos/1/stream?static=true" },
) => {
  const cb = callbacks();
  const engine = createTauriMpvEngine(cb);
  await engine.load({ ...source, headers: { "X-Proxy": "1" } });
  return { cb, engine };
};

describe("createTauriMpvEngine", () => {
  it("sends the headers and options before it opens the file", async () => {
    await loaded({ url: "https://jf/v", startPosition: 61 } as never);
    expect(mpv.commands[0]).toEqual([
      "change-list",
      "http-header-fields",
      "clr",
      "",
    ]);
    expect(mpv.set).toContainEqual(["start", "61.00"]);
    expect(mpv.commands.at(-1)).toEqual([
      "loadfile",
      "https://jf/v",
      "replace",
    ]);
  });

  // mpv-file-loaded-is-not-playback-start: loading ends at the first restart.
  it("loads until the picture starts, then plays", async () => {
    const { cb } = await loaded();
    expect(lastState(cb)).toMatchObject({ isLoading: true, isPlaying: false });

    mpv.listener?.({ event: "file-loaded" });
    await flush();
    expect(cb.onLoad).toHaveBeenCalledWith(
      "https://jf/Videos/1/stream?static=true",
    );
    expect(cb.onTracksReady).toHaveBeenCalled();
    expect(lastState(cb)).toMatchObject({ isLoading: true });

    mpv.listener?.({ event: "playback-restart" });
    expect(lastState(cb)).toEqual({
      isPaused: false,
      isPlaying: true,
      isLoading: false,
      isReadyToSeek: true,
    });
  });

  it("loads again while mpv waits for its cache", async () => {
    const { cb } = await loaded();
    mpv.listener?.({ event: "playback-restart" });
    mpv.observer?.({ name: "paused-for-cache", data: true });
    expect(lastState(cb)).toMatchObject({
      isLoading: true,
      isReadyToSeek: true,
    });
    mpv.observer?.({ name: "paused-for-cache", data: false });
    expect(lastState(cb)).toMatchObject({ isLoading: false, isPlaying: true });
  });

  it("reports the position with the known duration and cache", async () => {
    const { cb, engine } = await loaded();
    mpv.observer?.({ name: "duration", data: 100 });
    mpv.observer?.({ name: "demuxer-cache-duration", data: 12 });
    mpv.observer?.({ name: "time-pos", data: 25 });
    expect(cb.onProgress).toHaveBeenLastCalledWith({
      position: 25,
      duration: 100,
      progress: 0.25,
      cacheSeconds: 12,
    });
    expect(await engine.getCurrentPosition()).toBe(25);
  });

  // A toggle that read the old state before mpv's report went the wrong way.
  it("takes a pause at once", async () => {
    const { cb, engine } = await loaded();
    mpv.listener?.({ event: "playback-restart" });
    await engine.pause();
    expect(await engine.isPaused()).toBe(true);
    expect(lastState(cb)).toMatchObject({ isPaused: true, isPlaying: false });
  });

  it("adds sidecar subtitles and picks none unless asked", async () => {
    const cb = callbacks();
    const engine = createTauriMpvEngine(cb);
    await engine.load({
      url: "https://jf/v",
      externalSubtitles: ["https://jf/Subtitles/3/Stream.srt"],
      initialAudioId: 2,
    });
    mpv.listener?.({ event: "file-loaded" });
    await flush();
    expect(mpv.commands).toContainEqual([
      "sub-add",
      "https://jf/Subtitles/3/Stream.srt",
      "auto",
    ]);
    expect(mpv.set).toContainEqual(["aid", "2"]);
    expect(mpv.set).toContainEqual(["sid", "no"]);
  });

  // A number reaches mpv as a double, which it refused for a track, silently:
  // no choice of audio or subtitles did anything in the desktop app.
  it("picks tracks by text, and none for a negative id", async () => {
    const { engine } = await loaded();
    mpv.set = [];
    await engine.setAudioTrack(2);
    await engine.setSubtitleTrack(1);
    await engine.setSubtitleTrack(-1);
    expect(mpv.set).toEqual([
      ["aid", "2"],
      ["sid", "1"],
      ["sid", "no"],
    ]);
  });

  it("takes the volume in mpv's percent", async () => {
    const { engine } = await loaded();
    mpv.set = [];
    await engine.setVolume(0.5);
    await engine.setMute(true);
    expect(mpv.set).toEqual([
      ["volume", 50],
      ["mute", true],
    ]);
  });

  // The plugin's wrapper crashed on the whole list as a node.
  it("reads the tracks one field at a time", async () => {
    const { engine } = await loaded();
    Object.assign(mpv.properties, {
      "track-list/count": 2,
      "track-list/0/id": 1,
      "track-list/0/type": "audio",
      "track-list/0/lang": "ger",
      "track-list/0/demux-channel-count": 6,
      "track-list/1/id": 1,
      "track-list/1/type": "sub",
      "track-list/1/external": true,
      "track-list/1/external-filename": "https://jf/Subtitles/3/Stream.srt",
    });
    expect(await engine.getAudioTracks()).toMatchObject([
      { id: 1, lang: "ger", channels: 6 },
    ]);
    expect(await engine.getSubtitleTracks()).toMatchObject([
      {
        id: 1,
        external: true,
        externalFilename: "https://jf/Subtitles/3/Stream.srt",
      },
    ]);
    const { getProperty } = jest.requireMock("tauri-plugin-libmpv-api");
    expect(getProperty).not.toHaveBeenCalledWith("track-list", "node");
  });

  it("reports a file mpv cannot open", async () => {
    const { cb } = await loaded();
    mpv.listener?.({ event: "end-file", reason: "error", error: -13 });
    expect(cb.onError).toHaveBeenCalledWith(expect.stringContaining("-13"));
    expect(lastState(cb)).toMatchObject({ isLoading: false });
  });

  // mpv stays for the next video; the closed view stops listening.
  it("stops the file and its listeners on destroy, mpv kept", async () => {
    const { engine } = await loaded();
    engine.destroy();
    await flush();
    expect(mpv.commands.at(-1)).toEqual(["stop"]);
    expect(mpv.observer).toBeNull();
    expect(mpv.listener).toBeNull();
    const { init } = jest.requireMock("tauri-plugin-libmpv-api");
    createTauriMpvEngine(callbacks());
    await flush();
    expect(init).toHaveBeenCalledTimes(1);
  });
});

// A SyncPlay group asks right after a seek whether this player is ready.
describe("a seek", () => {
  const playing = async () => {
    const { cb, engine } = await loaded();
    mpv.listener?.({ event: "file-loaded" });
    mpv.listener?.({ event: "playback-restart" });
    await flush();
    expect(lastState(cb)).toMatchObject({ isLoading: false });
    return { cb, engine };
  };

  it("loads from the call on until the picture is there", async () => {
    const { cb, engine } = await playing();
    const seeking = engine.seekTo(99.873);
    expect(lastState(cb)).toMatchObject({ isLoading: true, isPlaying: false });
    await seeking;
    expect(mpv.commands.at(-1)).toEqual(["seek", 99.873, "absolute"]);
    mpv.listener?.({ event: "playback-restart" });
    expect(lastState(cb)).toMatchObject({ isLoading: false, isPlaying: true });
  });

  it("that fails does not load for ever", async () => {
    const { cb, engine } = await playing();
    jest
      .requireMock("tauri-plugin-libmpv-api")
      .command.mockRejectedValueOnce(new Error("no"));
    await expect(engine.seekTo(5)).rejects.toThrow("no");
    expect(lastState(cb)).toMatchObject({ isLoading: false });
  });
});
