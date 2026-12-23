import type {
  AudioTrack,
  OnPlaybackStateChangePayload,
  OnProgressEventPayload,
  SubtitleTrack,
  TechnicalInfo,
  VideoSource,
} from "../MpvPlayer.types";

/**
 * What a web player engine tells its view. The same events as the native
 * views send, so the player screen cannot tell the engines apart.
 */
export type WebPlayerCallbacks = {
  onLoad: (url: string) => void;
  onPlaybackStateChange: (state: OnPlaybackStateChangePayload) => void;
  onProgress: (progress: OnProgressEventPayload) => void;
  onError: (error: string) => void;
  onTracksReady: () => void;
};

/**
 * One engine behind `MpvPlayerView` on the web: the browser's video element
 * (`htmlVideoEngine.ts`), or libmpv in the desktop app (`tauriMpvEngine.ts`).
 * Positions and durations are in seconds, track ids as mpv numbers them.
 */
export interface WebPlayerEngine {
  load: (source: VideoSource) => Promise<void>;
  play: () => Promise<void>;
  pause: () => Promise<void>;
  seekTo: (seconds: number) => Promise<void>;
  seekBy: (seconds: number) => Promise<void>;
  setSpeed: (speed: number) => Promise<void>;
  getSpeed: () => Promise<number>;
  setMute: (muted: boolean) => Promise<void>;
  /** The player's own volume, 0 to 1. */
  setVolume: (volume: number) => Promise<void>;
  isPaused: () => Promise<boolean>;
  getCurrentPosition: () => Promise<number>;
  getDuration: () => Promise<number>;
  getSubtitleTracks: () => Promise<SubtitleTrack[]>;
  setSubtitleTrack: (id: number) => Promise<void>;
  disableSubtitles: () => Promise<void>;
  getCurrentSubtitleTrack: () => Promise<number>;
  addSubtitleFile: (url: string, select?: boolean) => Promise<void>;
  setSubtitleDelay: (seconds: number) => Promise<void>;
  setSubtitleScale: (scale: number) => Promise<void>;
  setSubtitlePosition: (position: number) => Promise<void>;
  getAudioTracks: () => Promise<AudioTrack[]>;
  setAudioTrack: (id: number) => Promise<void>;
  getCurrentAudioTrack: () => Promise<number>;
  setZoomedToFill: (zoomed: boolean) => Promise<void>;
  isZoomedToFill: () => Promise<boolean>;
  getTechnicalInfo: () => Promise<TechnicalInfo>;
  destroy: () => Promise<void>;
}

/** The progress event for a position, as the native views compute it. */
export const progressPayload = (
  position: number,
  duration: number,
  cacheSeconds: number,
): OnProgressEventPayload => ({
  position,
  duration,
  progress: duration > 0 ? position / duration : 0,
  cacheSeconds,
});
