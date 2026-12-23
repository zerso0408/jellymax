/**
 * react-native-track-player for the web build, on one HTML5 <audio> element.
 *
 * Metro resolves `react-native-track-player` here when bundling for web
 * (metro.config.js); the package itself has no web entry. It implements the
 * part of the API the app uses: the queue, transport, the events the music
 * and audiobook players listen to, the three hooks, and the remote buttons
 * through the Media Session API (media keys, the browser's media controls).
 *
 * Known limits: an <audio> element cannot send request headers, so a track's
 * `headers` (custom proxy headers, docs/custom-headers.md) are not sent; the
 * stream URLs carry the API key themselves. Normalization gains are ignored.
 */
import { useEffect, useRef, useState } from "react";
import {
  webPlayerMutedAtom,
  webPlayerVolumeAtom,
} from "@/utils/atoms/webPlayerVolume";
import { store } from "@/utils/store";

export enum State {
  None = "none",
  Ready = "ready",
  Playing = "playing",
  Paused = "paused",
  Stopped = "stopped",
  Loading = "loading",
  Buffering = "buffering",
  Error = "error",
  Ended = "ended",
}

export enum Event {
  PlayerError = "player-error",
  PlaybackState = "playback-state",
  PlaybackError = "playback-error",
  PlaybackQueueEnded = "playback-queue-ended",
  PlaybackActiveTrackChanged = "playback-active-track-changed",
  PlaybackPlayWhenReadyChanged = "playback-play-when-ready-changed",
  PlaybackProgressUpdated = "playback-progress-updated",
  RemotePlay = "remote-play",
  RemotePlayPause = "remote-play-pause",
  RemotePause = "remote-pause",
  RemoteStop = "remote-stop",
  RemoteNext = "remote-next",
  RemotePrevious = "remote-previous",
  RemoteJumpForward = "remote-jump-forward",
  RemoteJumpBackward = "remote-jump-backward",
  RemoteSeek = "remote-seek",
}

export enum RepeatMode {
  Off = 0,
  Track = 1,
  Queue = 2,
}

export enum Capability {
  Play = 0,
  PlayFromId = 1,
  PlayFromSearch = 2,
  Pause = 3,
  Stop = 4,
  SeekTo = 5,
  Skip = 6,
  SkipToNext = 7,
  SkipToPrevious = 8,
  JumpForward = 9,
  JumpBackward = 10,
  SetRating = 11,
  Like = 12,
  Dislike = 13,
  Bookmark = 14,
}

export type Track = {
  url: string | { uri: string };
  title?: string;
  artist?: string;
  album?: string;
  artwork?: string | { uri: string };
  duration?: number;
  headers?: Record<string, string>;
  [key: string]: unknown;
};

export type Progress = { position: number; duration: number; buffered: number };
export type PlaybackState = {
  state: State;
  error?: { code: string; message: string };
};
export type PlaybackActiveTrackChangedEvent = {
  lastIndex?: number;
  lastTrack?: Track;
  lastPosition: number;
  index?: number;
  track?: Track;
};

type UpdateOptions = {
  capabilities?: Capability[];
  progressUpdateEventInterval?: number;
  forwardJumpInterval?: number;
  backwardJumpInterval?: number;
  [key: string]: unknown;
};

type Listener = (payload: any) => void;

const listeners = new Map<string, Set<Listener>>();
const emit = (event: Event, payload: unknown = {}) => {
  for (const listener of listeners.get(event) ?? []) {
    try {
      listener(payload);
    } catch (error) {
      console.error(`[track-player web] ${event} listener threw`, error);
    }
  }
};

let audio: HTMLAudioElement | null = null;
let queue: Track[] = [];
let activeIndex: number | undefined;
let state: State = State.None;
let playWhenReady = false;
let repeatMode: RepeatMode = RepeatMode.Off;
let options: UpdateOptions = {};
let progressTimer: ReturnType<typeof setInterval> | null = null;
let isSetUp = false;
// What the app asks for (a sleep timer's fade), under the user's own volume.
let appVolume = 1;

const uriOf = (value: Track["url"] | Track["artwork"]) =>
  typeof value === "string" ? value : value?.uri;

const setState = (next: State, error?: PlaybackState["error"]) => {
  if (state === next && !error) return;
  state = next;
  emit(Event.PlaybackState, error ? { state, error } : { state });
  syncMediaSessionState();
};

const setPlayWhenReady = (next: boolean) => {
  if (playWhenReady === next) return;
  playWhenReady = next;
  emit(Event.PlaybackPlayWhenReadyChanged, { playWhenReady });
};

const progress = (): Progress => {
  if (!audio) return { position: 0, duration: 0, buffered: 0 };
  const duration = Number.isFinite(audio.duration)
    ? audio.duration
    : Number(queue[activeIndex ?? -1]?.duration ?? 0);
  const ranges = audio.buffered;
  const buffered = ranges.length ? ranges.end(ranges.length - 1) : 0;
  return { position: audio.currentTime, duration, buffered };
};

const applyVolume = () => {
  if (!audio) return;
  audio.volume = store.get(webPlayerMutedAtom)
    ? 0
    : appVolume * store.get(webPlayerVolumeAtom);
};
// A page cannot set the system's volume, so music and books take the player's
// own, the one the video player's slider sets.
store.sub(webPlayerVolumeAtom, applyVolume);
store.sub(webPlayerMutedAtom, applyVolume);

const element = () => {
  if (audio) return audio;
  audio = new Audio();
  applyVolume();
  audio.preload = "auto";
  audio.addEventListener("playing", () => setState(State.Playing));
  audio.addEventListener("pause", () => {
    if (!audio?.ended) setState(State.Paused);
  });
  audio.addEventListener("waiting", () => setState(State.Buffering));
  audio.addEventListener("loadstart", () => {
    if (audio?.src) setState(State.Loading);
  });
  audio.addEventListener("canplay", () => {
    if (!playWhenReady) setState(State.Ready);
  });
  audio.addEventListener("ended", onEnded);
  audio.addEventListener("error", () => {
    const error = audio?.error;
    const payload = {
      code: `media_error_${error?.code ?? 0}`,
      message: error?.message || "The track could not be played.",
    };
    setState(State.Error, payload);
    emit(Event.PlaybackError, payload);
  });
  audio.addEventListener("ratechange", syncPositionState);
  audio.addEventListener("durationchange", syncPositionState);
  return audio;
};

const load = (index: number, initialPosition = 0) => {
  const track = queue[index];
  const player = element();
  const last = activeIndex;
  const lastTrack = last === undefined ? undefined : queue[last];
  const lastPosition = player.currentTime || 0;
  activeIndex = index;
  const src = uriOf(track.url) ?? "";
  if (player.src !== src) player.src = src;
  player.currentTime = initialPosition;
  emit(Event.PlaybackActiveTrackChanged, {
    lastIndex: last,
    lastTrack,
    lastPosition,
    index,
    track,
  } satisfies PlaybackActiveTrackChangedEvent);
  syncMediaSessionMetadata();
  if (playWhenReady) void player.play().catch(onPlayRejected);
};

// A browser refuses play() without a user gesture; report paused, not an error.
const onPlayRejected = (error: unknown) => {
  if ((error as { name?: string })?.name === "NotAllowedError") {
    setPlayWhenReady(false);
    setState(State.Paused);
    return;
  }
  if ((error as { name?: string })?.name !== "AbortError") {
    console.warn("[track-player web] play() failed", error);
  }
};

function onEnded() {
  if (activeIndex === undefined) return;
  if (repeatMode === RepeatMode.Track) {
    load(activeIndex);
    return;
  }
  const next = activeIndex + 1;
  if (next < queue.length) {
    load(next);
    return;
  }
  if (repeatMode === RepeatMode.Queue && queue.length) {
    load(0);
    return;
  }
  setState(State.Ended);
  emit(Event.PlaybackQueueEnded, {
    track: activeIndex,
    position: audio?.currentTime ?? 0,
  });
}

const startProgressEvents = () => {
  if (progressTimer) clearInterval(progressTimer);
  progressTimer = null;
  const seconds = options.progressUpdateEventInterval;
  if (!seconds) return;
  progressTimer = setInterval(() => {
    if (state !== State.Playing) return;
    emit(Event.PlaybackProgressUpdated, { ...progress(), track: activeIndex });
  }, seconds * 1000);
};

// Media Session: media keys and the browser's own controls become the same
// remote events the lock screen sends on the phones.
const mediaSession = () =>
  typeof navigator !== "undefined" && "mediaSession" in navigator
    ? navigator.mediaSession
    : null;

const syncMediaSessionMetadata = () => {
  const session = mediaSession();
  const track = queue[activeIndex ?? -1];
  if (!session || typeof MediaMetadata === "undefined") return;
  const artwork = uriOf(track?.artwork);
  session.metadata = track
    ? new MediaMetadata({
        title: track.title ?? "",
        artist: track.artist ?? "",
        album: track.album ?? "",
        artwork: artwork ? [{ src: artwork }] : [],
      })
    : null;
};

const syncMediaSessionState = () => {
  const session = mediaSession();
  if (!session) return;
  session.playbackState =
    state === State.Playing || state === State.Buffering
      ? "playing"
      : state === State.Paused || state === State.Ready
        ? "paused"
        : "none";
};

function syncPositionState() {
  const session = mediaSession();
  const { position, duration } = progress();
  if (!session?.setPositionState || !duration || !Number.isFinite(duration)) {
    return;
  }
  try {
    session.setPositionState({
      duration,
      playbackRate: audio?.playbackRate ?? 1,
      position: Math.min(position, duration),
    });
  } catch {
    // Firefox throws while the duration is still settling.
  }
}

const applyCapabilities = () => {
  const session = mediaSession();
  if (!session) return;
  const caps = new Set(options.capabilities ?? []);
  const handle = (
    action: MediaSessionAction,
    enabled: boolean,
    handler: MediaSessionActionHandler,
  ) => {
    try {
      session.setActionHandler(action, enabled ? handler : null);
    } catch {
      // The browser does not know this action.
    }
  };
  handle("play", caps.has(Capability.Play), () => emit(Event.RemotePlay));
  handle("pause", caps.has(Capability.Pause), () => emit(Event.RemotePause));
  handle("stop", caps.has(Capability.Stop), () => emit(Event.RemoteStop));
  handle("nexttrack", caps.has(Capability.SkipToNext), () =>
    emit(Event.RemoteNext),
  );
  handle("previoustrack", caps.has(Capability.SkipToPrevious), () =>
    emit(Event.RemotePrevious),
  );
  handle("seekto", caps.has(Capability.SeekTo), (details) =>
    emit(Event.RemoteSeek, { position: details.seekTime ?? 0 }),
  );
  handle("seekforward", caps.has(Capability.JumpForward), () =>
    emit(Event.RemoteJumpForward, {
      interval: options.forwardJumpInterval ?? 15,
    }),
  );
  handle("seekbackward", caps.has(Capability.JumpBackward), () =>
    emit(Event.RemoteJumpBackward, {
      interval: options.backwardJumpInterval ?? 15,
    }),
  );
};

const playerApi = {
  async setupPlayer(_options?: unknown) {
    if (isSetUp) {
      throw Object.assign(
        new Error("The player has already been initialized"),
        {
          code: "player_already_initialized",
        },
      );
    }
    isSetUp = true;
    element();
  },
  registerPlaybackService(factory: () => () => Promise<void> | void) {
    void Promise.resolve()
      .then(() => factory()())
      .catch((error) =>
        console.error("[track-player web] playback service failed", error),
      );
  },
  addEventListener(event: Event, listener: Listener) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event)?.add(listener);
    return { remove: () => listeners.get(event)?.delete(listener) };
  },
  async updateOptions(next: UpdateOptions) {
    options = { ...options, ...next };
    applyCapabilities();
    startProgressEvents();
  },
  async add(tracks: Track | Track[], insertBeforeIndex?: number) {
    const list = Array.isArray(tracks) ? tracks : [tracks];
    const at =
      insertBeforeIndex === undefined || insertBeforeIndex < 0
        ? queue.length
        : Math.min(insertBeforeIndex, queue.length);
    queue = [...queue.slice(0, at), ...list, ...queue.slice(at)];
    if (activeIndex !== undefined && at <= activeIndex) {
      activeIndex += list.length;
    }
    if (activeIndex === undefined && queue.length) load(0);
    return at;
  },
  async remove(indexes: number | number[]) {
    const drop = new Set(Array.isArray(indexes) ? indexes : [indexes]);
    const wasActive = activeIndex !== undefined && drop.has(activeIndex);
    const before = activeIndex ?? 0;
    // Where the active track's successor lands once the earlier ones are gone.
    const shifted = before - [...drop].filter((i) => i < before).length;
    queue = queue.filter((_, i) => !drop.has(i));
    if (activeIndex === undefined) return;
    if (wasActive) {
      if (!queue.length) {
        activeIndex = undefined;
        element().removeAttribute("src");
        element().load();
        setState(State.None);
        return;
      }
      load(Math.min(shifted, queue.length - 1));
      return;
    }
    activeIndex = shifted;
  },
  async move(fromIndex: number, toIndex: number) {
    const [moved] = queue.splice(fromIndex, 1);
    if (!moved) return;
    queue.splice(toIndex, 0, moved);
    if (activeIndex === fromIndex) activeIndex = toIndex;
    else if (activeIndex !== undefined) {
      if (fromIndex < activeIndex && toIndex >= activeIndex) activeIndex -= 1;
      else if (fromIndex > activeIndex && toIndex <= activeIndex)
        activeIndex += 1;
    }
  },
  async skip(index: number, initialPosition?: number) {
    if (index < 0 || index >= queue.length) {
      throw Object.assign(new Error("The track index is out of bounds"), {
        code: "index_out_of_bounds",
      });
    }
    load(index, initialPosition);
  },
  async skipToNext(initialPosition?: number) {
    const next = (activeIndex ?? -1) + 1;
    if (next < queue.length) load(next, initialPosition);
    else if (repeatMode === RepeatMode.Queue && queue.length)
      load(0, initialPosition);
    else
      throw Object.assign(new Error("There is no tracks left to play"), {
        code: "no_next_track",
      });
  },
  async skipToPrevious(initialPosition?: number) {
    const previous = (activeIndex ?? 0) - 1;
    if (previous >= 0) load(previous, initialPosition);
    else
      throw Object.assign(new Error("There is no previous track"), {
        code: "no_previous_track",
      });
  },
  async reset() {
    queue = [];
    activeIndex = undefined;
    setPlayWhenReady(false);
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    syncMediaSessionMetadata();
    setState(State.None);
  },
  async stop() {
    setPlayWhenReady(false);
    audio?.pause();
    if (audio) audio.currentTime = 0;
    setState(State.Stopped);
  },
  async play() {
    setPlayWhenReady(true);
    if (activeIndex === undefined) return;
    await element().play().catch(onPlayRejected);
  },
  async pause() {
    setPlayWhenReady(false);
    audio?.pause();
  },
  async retry() {
    if (activeIndex !== undefined) load(activeIndex, audio?.currentTime ?? 0);
  },
  async seekTo(position: number) {
    if (audio) audio.currentTime = Math.max(0, position);
    syncPositionState();
  },
  async seekBy(offset: number) {
    if (audio) audio.currentTime = Math.max(0, audio.currentTime + offset);
    syncPositionState();
  },
  async setRate(rate: number) {
    element().playbackRate = rate;
  },
  async getRate() {
    return audio?.playbackRate ?? 1;
  },
  async setVolume(volume: number) {
    appVolume = Math.min(1, Math.max(0, volume));
    element();
    applyVolume();
  },
  async getVolume() {
    return appVolume;
  },
  async setRepeatMode(mode: RepeatMode) {
    repeatMode = mode;
  },
  async getRepeatMode() {
    return repeatMode;
  },
  async getQueue() {
    return [...queue];
  },
  async getTrack(index: number) {
    return queue[index];
  },
  async getActiveTrack() {
    return activeIndex === undefined ? undefined : queue[activeIndex];
  },
  async getActiveTrackIndex() {
    return activeIndex;
  },
  async getPlayWhenReady() {
    return playWhenReady;
  },
  async setPlayWhenReady(next: boolean) {
    if (next) await playerApi.play();
    else await playerApi.pause();
  },
  async getPlaybackState(): Promise<PlaybackState> {
    return { state };
  },
  async getProgress() {
    return progress();
  },
  async updateMetadataForTrack(index: number, metadata: Partial<Track>) {
    if (!queue[index]) return;
    queue[index] = { ...queue[index], ...metadata };
    if (index === activeIndex) syncMediaSessionMetadata();
  },
  async updateNowPlayingMetadata(metadata: Partial<Track>) {
    if (activeIndex !== undefined) {
      await playerApi.updateMetadataForTrack(activeIndex, metadata);
    }
  },
};

export default playerApi;

/** For specs: forget the player, the queue and every listener. */
export const resetWebTrackPlayerForTests = () => {
  audio?.pause();
  audio = null;
  queue = [];
  activeIndex = undefined;
  state = State.None;
  playWhenReady = false;
  repeatMode = RepeatMode.Off;
  options = {};
  if (progressTimer) clearInterval(progressTimer);
  progressTimer = null;
  isSetUp = false;
  appVolume = 1;
  listeners.clear();
};

export function useTrackPlayerEvents(events: Event[], handler: Listener) {
  const saved = useRef(handler);
  saved.current = handler;
  const key = events.join(",");
  useEffect(() => {
    const subs = key
      .split(",")
      .filter(Boolean)
      .map((event) =>
        playerApi.addEventListener(event as Event, (payload) =>
          saved.current({ ...payload, type: event }),
        ),
      );
    return () => {
      for (const sub of subs) sub.remove();
    };
  }, [key]);
}

export function usePlaybackState(): PlaybackState | { state: undefined } {
  const [value, setValue] = useState<PlaybackState>({ state });
  useEffect(() => {
    setValue({ state });
    const sub = playerApi.addEventListener(Event.PlaybackState, (payload) =>
      setValue(payload),
    );
    return () => {
      sub.remove();
    };
  }, []);
  return value;
}

export function useIsPlaying() {
  const playback = usePlaybackState();
  const [ready, setReady] = useState(playWhenReady);
  useEffect(() => {
    const sub = playerApi.addEventListener(
      Event.PlaybackPlayWhenReadyChanged,
      ({ playWhenReady: next }) => setReady(next),
    );
    return () => {
      sub.remove();
    };
  }, []);
  const buffering =
    playback.state === State.Buffering || playback.state === State.Loading;
  return {
    playing: playback.state === State.Playing || (ready && buffering),
    bufferingDuringPlay: ready && buffering,
  };
}

export function useActiveTrack(): Track | undefined {
  const [track, setTrack] = useState<Track | undefined>(
    activeIndex === undefined ? undefined : queue[activeIndex],
  );
  useEffect(() => {
    const sub = playerApi.addEventListener(
      Event.PlaybackActiveTrackChanged,
      (payload: PlaybackActiveTrackChangedEvent) => setTrack(payload.track),
    );
    return () => {
      sub.remove();
    };
  }, []);
  return track;
}

export function useProgress(updateInterval = 1000): Progress {
  const [value, setValue] = useState<Progress>(progress);
  useEffect(() => {
    const tick = () =>
      setValue((prev) => {
        const next = progress();
        return prev.position === next.position &&
          prev.duration === next.duration &&
          prev.buffered === next.buffered
          ? prev
          : next;
      });
    tick();
    const timer = setInterval(tick, updateInterval);
    return () => clearInterval(timer);
  }, [updateInterval]);
  return value;
}
