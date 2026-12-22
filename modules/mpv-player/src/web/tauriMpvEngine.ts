import {
  command,
  getProperty,
  init,
  listenEvents,
  type MpvConfig,
  type MpvObservableProperty,
  observeProperties,
  setProperty,
} from "tauri-plugin-libmpv-api";
import type {
  AudioTrack,
  SubtitleTrack,
  TechnicalInfo,
  VideoSource,
} from "../MpvPlayer.types";
import {
  progressPayload,
  type WebPlayerCallbacks,
  type WebPlayerEngine,
} from "./engine";
import {
  audioTracksOf,
  mpvHeaderCommands,
  mpvLoadOptions,
  subtitleTracksOf,
} from "./mpvTracks";

const OBSERVED = [
  ["pause", "flag"],
  ["time-pos", "double", "none"],
  ["duration", "double", "none"],
  ["demuxer-cache-duration", "double", "none"],
  ["paused-for-cache", "flag", "none"],
  ["seeking", "flag", "none"],
] as const satisfies MpvObservableProperty[];

/**
 * mpv in the desktop app: drawn into the window under the WebView, decoding
 * in hardware (D3D11 on Windows). The options follow the phones' mpv: keep
 * the last frame at the end, as the player screen's end handling expects.
 */
const MPV_CONFIG: MpvConfig = {
  initialOptions: {
    vo: "gpu-next",
    hwdec: "auto-safe",
    "keep-open": "always",
    "force-window": "yes",
    // HDR goes out as HDR where Windows has it on, and is mapped otherwise.
    "target-colorspace-hint": "yes",
    "sub-auto": "no",
    "input-default-bindings": "no",
    osc: "no",
    "osd-level": 0,
    "tls-verify": "yes",
  },
  observedProperties: OBSERVED,
};

/**
 * mpv's `track-list`, read field by field. The wrapper the plugin goes
 * through crashed the app (SIGSEGV in its node conversion) when asked for
 * the list as one node; plain strings, numbers and flags it reads safely.
 */
const readTrackList = async (): Promise<Record<string, unknown>[]> => {
  const count = Number(
    (await getProperty("track-list/count", "int64").catch(() => 0)) ?? 0,
  );
  const field = <T>(
    index: number,
    name: string,
    format: "string" | "int64" | "flag",
  ) =>
    (
      getProperty(`track-list/${index}/${name}`, format).catch(
        () => null,
      ) as Promise<T | null>
    ).then((value) => value ?? undefined);
  return Promise.all(
    Array.from({ length: count }, async (_, index) => ({
      id: await field<number>(index, "id", "int64"),
      type: await field<string>(index, "type", "string"),
      title: await field<string>(index, "title", "string"),
      lang: await field<string>(index, "lang", "string"),
      codec: await field<string>(index, "codec", "string"),
      external: await field<boolean>(index, "external", "flag"),
      "external-filename": await field<string>(
        index,
        "external-filename",
        "string",
      ),
      "ff-index": await field<number>(index, "ff-index", "int64"),
      selected: await field<boolean>(index, "selected", "flag"),
      "demux-channel-count": await field<number>(
        index,
        "demux-channel-count",
        "int64",
      ),
    })),
  );
};

/**
 * Picks a track, none for a negative id. As text: the plugin hands every
 * number over as a double, which mpv refuses for `aid` and `sid`.
 */
const setTrack = (property: "aid" | "sid", id: number) =>
  setProperty(property, id < 0 ? "no" : String(id));

/**
 * One mpv per window, started on the first video and kept: tearing it down
 * between two episodes raced the next one's start, and stopping it frees the
 * decoder and the file.
 */
let started: Promise<string> | null = null;
const ensureMpv = () => {
  started ??= init(MPV_CONFIG).catch((error) => {
    started = null;
    throw error;
  });
  return started;
};

/** For specs: forget the window's mpv. */
export const resetTauriMpvForTests = () => {
  started = null;
};

export const createTauriMpvEngine = (
  callbacks: WebPlayerCallbacks,
): WebPlayerEngine => {
  let unlisten: (() => void)[] = [];
  let pending: VideoSource | null = null;
  let position = 0;
  let duration = 0;
  let cacheSeconds = 0;
  let paused = true;
  let speed = 1;
  let zoomed = false;
  // A load is loading until its first playback-restart, when the picture and
  // the clock start (mpv-file-loaded-is-not-playback-start), and again while
  // mpv waits for its cache.
  let restarted = false;
  let waitingForCache = false;
  // From the call on: mpv says so a moment later, and a SyncPlay group asks
  // right after a seek whether this player is ready.
  let seeking = false;
  let destroyed = false;

  const emitState = () => {
    const loading = !restarted || waitingForCache || seeking;
    callbacks.onPlaybackStateChange({
      isPaused: paused,
      isPlaying: !paused && !loading,
      isLoading: loading,
      isReadyToSeek: restarted,
    });
  };

  // A view closed while mpv was still starting must not keep listening.
  const keep = (stop: () => void) => {
    if (destroyed) stop();
    else unlisten.push(stop);
  };

  const attach = async () => {
    await ensureMpv();
    if (destroyed) return;
    keep(
      await observeProperties(OBSERVED, ({ name, data }) => {
        switch (name) {
          case "pause":
            paused = data;
            emitState();
            return;
          case "time-pos":
            if (data == null) return;
            position = data;
            callbacks.onProgress(
              progressPayload(position, duration, cacheSeconds),
            );
            return;
          case "duration":
            duration = data ?? 0;
            return;
          case "demuxer-cache-duration":
            cacheSeconds = data ?? 0;
            return;
          case "paused-for-cache":
            waitingForCache = data === true;
            if (restarted) emitState();
            return;
          case "seeking":
            if (seeking === (data === true)) return;
            seeking = data === true;
            if (restarted) emitState();
            return;
        }
      }),
    );
    keep(
      await listenEvents((event) => {
        if (event.event === "file-loaded") {
          void onFileLoaded();
        } else if (event.event === "playback-restart") {
          // After a seek as well: the state goes out again either way.
          restarted = true;
          seeking = false;
          emitState();
        } else if (event.event === "end-file" && event.reason === "error") {
          restarted = true;
          emitState();
          callbacks.onError(`mpv could not open the file (${event.error})`);
        }
      }),
    );
  };
  const attached = attach();

  const onFileLoaded = async () => {
    const source = pending;
    if (!source) return;
    pending = null;
    // Sidecar subtitles join after the file's own tracks, as on the phones,
    // and none is picked: the player screen picks by identity.
    for (const url of source.externalSubtitles ?? []) {
      await command("sub-add", [url, "auto"]).catch(() => {});
    }
    if (source.initialAudioId && source.initialAudioId > 0) {
      await setTrack("aid", source.initialAudioId).catch(() => {});
    }
    if (source.initialSubtitleId && source.initialSubtitleId > 0) {
      await setTrack("sid", source.initialSubtitleId).catch(() => {});
    } else {
      await setProperty("sid", "no").catch(() => {});
    }
    callbacks.onLoad(source.url);
    callbacks.onTracksReady();
  };

  const seek = async (seconds: number, mode: "absolute" | "relative") => {
    if (restarted) {
      seeking = true;
      position = Math.max(
        0,
        mode === "absolute" ? seconds : position + seconds,
      );
      emitState();
    }
    try {
      await command("seek", [seconds, mode]);
    } catch (error) {
      seeking = false;
      if (restarted) emitState();
      throw error;
    }
  };

  const engine: WebPlayerEngine = {
    load: async (source) => {
      await attached;
      if (destroyed) return;
      pending = source;
      position = source.startPosition ?? 0;
      duration = 0;
      // mpv reports pause only when it changes; the load sets it.
      paused = source.autoplay === false;
      restarted = false;
      waitingForCache = false;
      seeking = false;
      emitState();
      for (const args of mpvHeaderCommands(source.headers)) {
        const [name, ...rest] = args;
        await command(name, rest);
      }
      for (const [name, value] of mpvLoadOptions(source)) {
        await setProperty(name, value);
      }
      await command("loadfile", [source.url, "replace"]);
    },
    // Taken at once: mpv's own report of the change comes a moment later,
    // and a toggle that read it in between went the wrong way.
    play: async () => {
      await setProperty("pause", false);
      paused = false;
      emitState();
    },
    pause: async () => {
      await setProperty("pause", true);
      paused = true;
      emitState();
    },
    seekTo: (seconds) => seek(seconds, "absolute"),
    seekBy: (seconds) => seek(seconds, "relative"),
    setSpeed: async (value) => {
      speed = value;
      await setProperty("speed", value);
    },
    getSpeed: async () => speed,
    // Asked for as the player opens, before mpv has started.
    setMute: async (muted) => {
      await attached;
      if (!destroyed) await setProperty("mute", muted);
    },
    setVolume: async (volume) => {
      await attached;
      if (!destroyed) await setProperty("volume", volume * 100);
    },
    isPaused: async () => paused,
    getCurrentPosition: async () => position,
    getDuration: async () => duration,
    getSubtitleTracks: async (): Promise<SubtitleTrack[]> =>
      subtitleTracksOf(await readTrackList()),
    setSubtitleTrack: (id) => setTrack("sid", id),
    disableSubtitles: () => setProperty("sid", "no"),
    getCurrentSubtitleTrack: async () =>
      Number((await getProperty("sid", "int64").catch(() => 0)) ?? 0),
    addSubtitleFile: (url, select = true) =>
      command("sub-add", [url, select ? "select" : "auto"]),
    setSubtitleDelay: (seconds) => setProperty("sub-delay", seconds),
    setSubtitleScale: (scale) => setProperty("sub-scale", scale),
    setSubtitlePosition: (value) => setProperty("sub-pos", value),
    getAudioTracks: async (): Promise<AudioTrack[]> =>
      audioTracksOf(await readTrackList()),
    setAudioTrack: (id) => setTrack("aid", id),
    getCurrentAudioTrack: async () =>
      Number((await getProperty("aid", "int64").catch(() => 0)) ?? 0),
    setZoomedToFill: async (value) => {
      zoomed = value;
      await setProperty("panscan", value ? 1 : 0);
    },
    isZoomedToFill: async () => zoomed,
    getTechnicalInfo: async (): Promise<TechnicalInfo> => {
      const read = <T>(name: string, format: "string" | "double" | "int64") =>
        getProperty(name, format).catch(() => null) as Promise<T | null>;
      const [width, height, videoCodec, audioCodec, fps, hwdec, vo, dropped] =
        await Promise.all([
          read<number>("width", "int64"),
          read<number>("height", "int64"),
          read<string>("video-codec", "string"),
          read<string>("audio-codec-name", "string"),
          read<number>("container-fps", "double"),
          read<string>("hwdec-current", "string"),
          read<string>("current-vo", "string"),
          read<number>("frame-drop-count", "int64"),
        ]);
      return {
        videoWidth: width ?? undefined,
        videoHeight: height ?? undefined,
        videoCodec: videoCodec ?? undefined,
        audioCodec: audioCodec ?? undefined,
        fps: fps ?? undefined,
        hwdec: hwdec ?? undefined,
        voDriver: vo ?? undefined,
        droppedFrames: dropped ?? undefined,
        cacheSeconds,
      };
    },
    destroy: async () => {
      if (destroyed) return;
      destroyed = true;
      for (const stop of unlisten) stop();
      unlisten = [];
      await command("stop").catch(() => {});
    },
  };
  return engine;
};
