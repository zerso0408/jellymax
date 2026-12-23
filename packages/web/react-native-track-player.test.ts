import {
  setWebPlayerMuted,
  setWebPlayerVolume,
} from "@/utils/atoms/webPlayerVolume";
import TrackPlayer, {
  Event,
  RepeatMode,
  resetWebTrackPlayerForTests,
  State,
} from "./react-native-track-player";

/**
 * A stand-in for the browser's <audio>: it records what the player asks of it
 * and lets a spec fire the media events a real element would.
 */
class FakeAudio {
  static last: FakeAudio | undefined;
  src = "";
  currentTime = 0;
  duration = Number.NaN;
  playbackRate = 1;
  volume = 1;
  ended = false;
  preload = "";
  error: { code: number; message: string } | null = null;
  buffered = { length: 0, end: () => 0 };
  playResult: Promise<void> = Promise.resolve();
  played = 0;
  private handlers = new Map<string, (() => void)[]>();

  constructor() {
    FakeAudio.last = this;
  }
  addEventListener(name: string, handler: () => void) {
    this.handlers.set(name, [...(this.handlers.get(name) ?? []), handler]);
  }
  fire(name: string) {
    for (const handler of this.handlers.get(name) ?? []) handler();
  }
  play() {
    this.played += 1;
    return this.playResult;
  }
  pause() {}
  load() {}
  removeAttribute(name: string) {
    if (name === "src") this.src = "";
  }
}

const track = (n: number) => ({
  id: `t${n}`,
  url: `https://server/Audio/t${n}/universal`,
  title: `Track ${n}`,
});

const audio = () => {
  if (!FakeAudio.last) throw new Error("no audio element yet");
  return FakeAudio.last;
};

beforeEach(() => {
  resetWebTrackPlayerForTests();
  FakeAudio.last = undefined;
  (globalThis as { Audio?: unknown }).Audio = FakeAudio;
});

afterAll(() => {
  delete (globalThis as { Audio?: unknown }).Audio;
});

describe("web track player", () => {
  it("refuses a second setup, as the native player does", async () => {
    await TrackPlayer.setupPlayer();
    // The provider treats this code as "already set up" and carries on.
    await expect(TrackPlayer.setupPlayer()).rejects.toMatchObject({
      code: "player_already_initialized",
    });
  });

  it("loads the first track added and announces it", async () => {
    await TrackPlayer.setupPlayer();
    const changed = jest.fn();
    TrackPlayer.addEventListener(Event.PlaybackActiveTrackChanged, changed);

    await TrackPlayer.add([track(1), track(2)]);

    expect(audio().src).toBe(track(1).url);
    expect(await TrackPlayer.getActiveTrackIndex()).toBe(0);
    expect(changed).toHaveBeenCalledWith(
      expect.objectContaining({ index: 0, track: track(1) }),
    );
  });

  it("keeps the active track when tracks are inserted before it", async () => {
    await TrackPlayer.setupPlayer();
    await TrackPlayer.add([track(1), track(2)]);
    await TrackPlayer.skip(1);

    await TrackPlayer.add(track(0), 0);

    expect(await TrackPlayer.getActiveTrackIndex()).toBe(2);
    expect((await TrackPlayer.getActiveTrack())?.id).toBe("t2");
  });

  it("goes on with the next track when the active one and earlier ones are removed", async () => {
    await TrackPlayer.setupPlayer();
    await TrackPlayer.add([track(1), track(2), track(3), track(4), track(5)]);
    await TrackPlayer.skip(2);

    await TrackPlayer.remove([0, 2]);

    // Left: 2, 4, 5. Track 4 followed track 3, so it plays; counting from the
    // old index skipped it for track 5.
    expect((await TrackPlayer.getActiveTrack())?.id).toBe("t4");
    expect(audio().src).toBe(track(4).url);
  });

  it("plays the next track at the end and reports the queue's end after the last", async () => {
    await TrackPlayer.setupPlayer();
    await TrackPlayer.add([track(1), track(2)]);
    const ended = jest.fn();
    TrackPlayer.addEventListener(Event.PlaybackQueueEnded, ended);

    audio().fire("ended");
    expect(audio().src).toBe(track(2).url);
    expect(ended).not.toHaveBeenCalled();

    audio().fire("ended");
    expect(ended).toHaveBeenCalled();
    expect((await TrackPlayer.getPlaybackState()).state).toBe(State.Ended);
  });

  it("starts over at the end of the queue when the queue repeats", async () => {
    await TrackPlayer.setupPlayer();
    await TrackPlayer.add([track(1), track(2)]);
    await TrackPlayer.setRepeatMode(RepeatMode.Queue);
    await TrackPlayer.skip(1);

    audio().fire("ended");

    expect(await TrackPlayer.getActiveTrackIndex()).toBe(0);
    expect(audio().src).toBe(track(1).url);
  });

  it("follows the element's events with the playback state", async () => {
    await TrackPlayer.setupPlayer();
    const states: State[] = [];
    TrackPlayer.addEventListener(Event.PlaybackState, ({ state }) =>
      states.push(state),
    );
    await TrackPlayer.add(track(1));
    await TrackPlayer.play();

    audio().fire("playing");
    audio().fire("waiting");
    audio().fire("pause");

    expect(states).toEqual([State.Playing, State.Buffering, State.Paused]);
    expect(await TrackPlayer.getPlayWhenReady()).toBe(true);
  });

  it("reports paused, not an error, when the browser blocks playback without a gesture", async () => {
    await TrackPlayer.setupPlayer();
    await TrackPlayer.add(track(1));
    const errors = jest.fn();
    TrackPlayer.addEventListener(Event.PlaybackError, errors);
    audio().playResult = Promise.reject(
      Object.assign(new Error("blocked"), { name: "NotAllowedError" }),
    );

    await TrackPlayer.play();

    expect((await TrackPlayer.getPlaybackState()).state).toBe(State.Paused);
    expect(await TrackPlayer.getPlayWhenReady()).toBe(false);
    expect(errors).not.toHaveBeenCalled();
  });

  it("refuses a skip past the queue with the native error code", async () => {
    await TrackPlayer.setupPlayer();
    await TrackPlayer.add(track(1));

    // The music provider tells this case apart from others by its code.
    await expect(TrackPlayer.skip(3)).rejects.toMatchObject({
      code: "index_out_of_bounds",
    });
    await expect(TrackPlayer.skipToNext()).rejects.toMatchObject({
      code: "no_next_track",
    });
  });

  it("reports the element's position and the track's duration until the element knows its own", async () => {
    await TrackPlayer.setupPlayer();
    await TrackPlayer.add({ ...track(1), duration: 183 });
    audio().currentTime = 30;

    expect(await TrackPlayer.getProgress()).toEqual({
      position: 30,
      duration: 183,
      buffered: 0,
    });

    audio().duration = 182.5;
    expect((await TrackPlayer.getProgress()).duration).toBe(182.5);
  });

  it("empties the element on reset", async () => {
    await TrackPlayer.setupPlayer();
    await TrackPlayer.add([track(1), track(2)]);

    await TrackPlayer.reset();

    expect(await TrackPlayer.getQueue()).toEqual([]);
    expect(await TrackPlayer.getActiveTrackIndex()).toBeUndefined();
    expect(audio().src).toBe("");
    expect((await TrackPlayer.getPlaybackState()).state).toBe(State.None);
  });
});

describe("the user's volume", () => {
  afterEach(() => {
    setWebPlayerVolume(1);
    setWebPlayerMuted(false);
  });

  it("starts a player at it", async () => {
    setWebPlayerVolume(0.5);
    await TrackPlayer.setVolume(1);
    expect(audio().volume).toBe(0.5);
  });

  it("follows the slider and the mute button while playing", async () => {
    await TrackPlayer.setVolume(1);
    setWebPlayerVolume(0.4);
    expect(audio().volume).toBe(0.4);
    setWebPlayerMuted(true);
    expect(audio().volume).toBe(0);
    setWebPlayerMuted(false);
    expect(audio().volume).toBe(0.4);
  });

  // A sleep timer fades out, then asks for full volume again.
  it("keeps it through a fade", async () => {
    setWebPlayerVolume(0.5);
    await TrackPlayer.setVolume(0.5);
    expect(audio().volume).toBe(0.25);
    await TrackPlayer.setVolume(1);
    expect(audio().volume).toBe(0.5);
  });
});
