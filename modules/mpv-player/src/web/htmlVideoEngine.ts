import type Hls from "hls.js";
import type {
  AudioTrack,
  SubtitleTrack,
  TechnicalInfo,
  VideoSource,
} from "../MpvPlayer.types";
import { bufferedAhead } from "./bufferedAhead";
import {
  progressPayload,
  type WebPlayerCallbacks,
  type WebPlayerEngine,
} from "./engine";

/** Whether a URL names an HLS playlist, as a Jellyfin transcode does. */
export const isHlsUrl = (url: string): boolean => {
  try {
    return /\.m3u8$/i.test(new URL(url, "http://local").pathname);
  } catch {
    return /\.m3u8(\?|$)/i.test(url);
  }
};

type Sidecar = {
  id: number;
  url: string;
  element: HTMLTrackElement;
  objectUrl?: string;
};

/**
 * The browser's own video element as the player's engine. Files it decodes
 * play as they are; a transcode comes as HLS, played through hls.js, or by the
 * browser itself where that does not run (Safari on an iPhone). Sidecar
 * subtitles are WebVTT the server converted (`utils/profiles/browser.ts`),
 * fetched with the source's headers and shown as text tracks; their ids count
 * from 1, as mpv's would with no subtitle in the file.
 */
export const createHtmlVideoEngine = (
  video: HTMLVideoElement,
  callbacks: WebPlayerCallbacks,
): WebPlayerEngine => {
  let hls: Hls | null = null;
  let source: VideoSource | null = null;
  let sidecars: Sidecar[] = [];
  let subtitleDelay = 0;
  let loading = false;
  let destroyed = false;
  let generation = 0;
  // The player screen picks its subtitle when told the tracks are ready, so
  // that waits for the file and for the sidecars both.
  let metadataSeen = false;
  let sidecarsReady = false;
  const tracksReadyIfBoth = () => {
    if (metadataSeen && sidecarsReady) callbacks.onTracksReady();
  };

  const emitState = () =>
    callbacks.onPlaybackStateChange({
      isPaused: video.paused,
      isPlaying: !video.paused && !loading,
      isLoading: loading,
      isReadyToSeek: video.readyState >= 1,
    });

  const setLoading = (value: boolean) => {
    if (loading === value) return;
    loading = value;
    emitState();
  };

  const duration = () => (Number.isFinite(video.duration) ? video.duration : 0);

  const onTime = () =>
    callbacks.onProgress(
      progressPayload(
        video.currentTime,
        duration(),
        bufferedAhead(video.buffered, video.currentTime),
      ),
    );

  const onMetadata = () => {
    const start = source?.startPosition ?? 0;
    if (!source?.isLive && start > 0 && video.currentTime < 1) {
      video.currentTime = start;
    }
    callbacks.onLoad(source?.url ?? "");
    metadataSeen = true;
    tracksReadyIfBoth();
  };

  const onError = () => {
    if (destroyed || hls) return;
    setLoading(false);
    callbacks.onError(
      video.error?.message || `media error ${video.error?.code}`,
    );
  };

  const listeners: [string, () => void][] = [
    ["timeupdate", onTime],
    ["loadedmetadata", onMetadata],
    ["waiting", () => setLoading(true)],
    ["playing", () => setLoading(false)],
    ["canplay", () => setLoading(false)],
    ["seeked", () => setLoading(false)],
    ["play", emitState],
    ["pause", emitState],
    ["error", onError],
  ];
  for (const [name, listener] of listeners) {
    video.addEventListener(name, listener);
  }

  /**
   * Loading from the call on, not from the "seeking" event a moment later: a
   * SyncPlay group asks right after a seek whether this player is ready.
   */
  const seek = (seconds: number) => {
    if (video.readyState >= 1) setLoading(true);
    video.currentTime = Math.max(0, seconds);
  };

  const clearSidecars = () => {
    for (const sidecar of sidecars) {
      sidecar.element.remove();
      if (sidecar.objectUrl) URL.revokeObjectURL(sidecar.objectUrl);
    }
    sidecars = [];
  };

  const textTrackOf = (sidecar: Sidecar) => sidecar.element.track;

  const showOnly = (id: number | null) => {
    for (const sidecar of sidecars) {
      textTrackOf(sidecar).mode = sidecar.id === id ? "showing" : "disabled";
    }
  };

  const addSidecar = async (url: string, select: boolean) => {
    const id = sidecars.length + 1;
    const element = document.createElement("track");
    element.kind = "subtitles";
    element.label = `#${id}`;
    const sidecar: Sidecar = { id, url, element };
    sidecars.push(sidecar);
    try {
      // Fetched, not linked: a link sends no proxy headers and is refused
      // across origins without CORS on the track itself.
      const response = await fetch(url, { headers: source?.headers });
      const text = await response.text();
      sidecar.objectUrl = URL.createObjectURL(
        new Blob([text], { type: "text/vtt" }),
      );
      element.src = sidecar.objectUrl;
    } catch {
      element.src = url;
    }
    video.appendChild(element);
    textTrackOf(sidecar).mode = select ? "showing" : "disabled";
    if (select) showOnly(id);
  };

  const attachHls = async ({
    url,
    headers = {},
    startPosition,
  }: VideoSource) => {
    const { default: HlsClass } = await import("hls.js");
    if (!HlsClass.isSupported()) {
      video.src = url;
      return;
    }
    hls = new HlsClass({
      xhrSetup: (xhr) => {
        for (const [name, value] of Object.entries(headers)) {
          xhr.setRequestHeader(name, value);
        }
      },
      // Jellyfin cuts segments as it transcodes: the first can take a while.
      manifestLoadingTimeOut: 30_000,
      fragLoadingTimeOut: 60_000,
      // Else it asks for the first segments of the film before it seeks.
      startPosition: startPosition || -1,
    });
    let recovered = false;
    hls.on(HlsClass.Events.ERROR, (_event, data) => {
      if (!data.fatal || !hls) return;
      if (data.type === HlsClass.ErrorTypes.MEDIA_ERROR && !recovered) {
        recovered = true;
        hls.recoverMediaError();
        return;
      }
      setLoading(false);
      callbacks.onError(`${data.type}: ${data.details}`);
    });
    hls.loadSource(url);
    hls.attachMedia(video);
  };

  const engine: WebPlayerEngine = {
    load: async (next) => {
      generation += 1;
      const current = generation;
      source = next;
      hls?.destroy();
      hls = null;
      clearSidecars();
      subtitleDelay = 0;
      metadataSeen = false;
      sidecarsReady = false;
      setLoading(true);
      video.loop = next.loop === true;
      video.autoplay = next.autoplay !== false;
      // Without autoplay a browser stops at the metadata, and a player that
      // waits for its SyncPlay group never got ready.
      video.preload = "auto";
      // hls.js wherever it runs, not where the browser says it cannot: Chromium
      // plays HLS itself by now, and its player broke off after a seek in a
      // transcode ("Parsed buffers not in DTS sequence").
      if (isHlsUrl(next.url)) {
        await attachHls(next);
      } else {
        video.src = next.url;
      }
      if (current !== generation) return;
      for (const url of next.externalSubtitles ?? []) {
        await addSidecar(url, false);
      }
      if (current !== generation) return;
      if (next.initialSubtitleId && next.initialSubtitleId > 0) {
        showOnly(next.initialSubtitleId);
      }
      sidecarsReady = true;
      tracksReadyIfBoth();
      if (next.autoplay !== false) {
        // A browser may refuse to start with sound before a click on the
        // page; the player then shows paused, and its play button starts it.
        await video.play().catch(() => emitState());
      }
    },
    play: async () => {
      await video.play().catch(() => emitState());
    },
    pause: async () => video.pause(),
    seekTo: async (seconds) => seek(seconds),
    seekBy: async (seconds) => seek(video.currentTime + seconds),
    setSpeed: async (speed) => {
      video.playbackRate = speed;
    },
    getSpeed: async () => video.playbackRate,
    setMute: async (muted) => {
      video.muted = muted;
    },
    setVolume: async (volume) => {
      video.volume = volume;
    },
    isPaused: async () => video.paused,
    getCurrentPosition: async () => video.currentTime,
    getDuration: async () => duration(),
    getSubtitleTracks: async (): Promise<SubtitleTrack[]> =>
      sidecars.map((sidecar) => ({
        id: sidecar.id,
        codec: "webvtt",
        external: true,
        externalFilename: sidecar.url,
        selected: textTrackOf(sidecar).mode === "showing",
      })),
    setSubtitleTrack: async (id) => showOnly(id),
    disableSubtitles: async () => showOnly(null),
    getCurrentSubtitleTrack: async () =>
      sidecars.find((sidecar) => textTrackOf(sidecar).mode === "showing")?.id ??
      0,
    addSubtitleFile: (url, select = true) => addSidecar(url, select),
    setSubtitleDelay: async (seconds) => {
      // Text tracks have no delay of their own: the cues move.
      const shift = seconds - subtitleDelay;
      subtitleDelay = seconds;
      for (const sidecar of sidecars) {
        const cues = textTrackOf(sidecar).cues;
        if (!cues) continue;
        for (let index = 0; index < cues.length; index++) {
          cues[index].startTime += shift;
          cues[index].endTime += shift;
        }
      }
    },
    // Size and place are the browser's (::cue styles), not settable per cue.
    setSubtitleScale: async () => {},
    setSubtitlePosition: async () => {},
    getAudioTracks: async (): Promise<AudioTrack[]> => {
      if (hls && hls.audioTracks.length > 0) {
        return hls.audioTracks.map((track, index) => ({
          id: index + 1,
          title: track.name,
          lang: track.lang,
          selected: index === hls?.audioTrack,
        }));
      }
      return [{ id: 1, selected: true }];
    },
    setAudioTrack: async (id) => {
      if (hls && hls.audioTracks.length >= id) hls.audioTrack = id - 1;
    },
    getCurrentAudioTrack: async () => (hls ? hls.audioTrack + 1 : 1),
    setZoomedToFill: async (zoomed) => {
      video.style.objectFit = zoomed ? "cover" : "contain";
    },
    isZoomedToFill: async () => video.style.objectFit === "cover",
    getTechnicalInfo: async (): Promise<TechnicalInfo> => {
      const quality = video.getVideoPlaybackQuality?.();
      const level = hls ? hls.levels[hls.currentLevel] : undefined;
      return {
        videoWidth: video.videoWidth || undefined,
        videoHeight: video.videoHeight || undefined,
        videoCodec: level?.videoCodec,
        audioCodec: level?.audioCodec,
        videoBitrate: level?.bitrate,
        droppedFrames: quality?.droppedVideoFrames,
        cacheSeconds: bufferedAhead(video.buffered, video.currentTime),
        voDriver: hls ? "hls.js" : "html5",
      };
    },
    destroy: async () => {
      if (destroyed) return;
      destroyed = true;
      generation += 1;
      for (const [name, listener] of listeners) {
        video.removeEventListener(name, listener);
      }
      hls?.destroy();
      hls = null;
      clearSidecars();
      video.pause();
      video.removeAttribute("src");
      video.load();
    },
  };
  return engine;
};
