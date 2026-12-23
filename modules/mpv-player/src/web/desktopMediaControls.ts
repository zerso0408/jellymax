import { useEffect, useRef } from "react";
import { useSettings } from "@/utils/atoms/settings";
import type { NowPlayingMetadata } from "../MpvPlayer.types";
import type { WebPlayerEngine } from "./engine";

/** What a media key asks of the player (tauri/src-tauri/src/media_controls.rs). */
export type MediaControlAction =
  | { kind: "play" }
  | { kind: "pause" }
  | { kind: "toggle" }
  | { kind: "seekBy"; seconds: number }
  | { kind: "seekTo"; seconds: number };

/** The action of a `media-control` event, with the user's skip times. */
export const mediaControlAction = (
  name: string,
  skip: { forward: number; rewind: number },
): MediaControlAction | null => {
  if (name.startsWith("position:")) {
    const seconds = Number(name.slice("position:".length));
    return Number.isFinite(seconds) ? { kind: "seekTo", seconds } : null;
  }
  switch (name) {
    case "play":
      return { kind: "play" };
    case "pause":
    case "stop":
      return { kind: "pause" };
    case "toggle":
      return { kind: "toggle" };
    case "seek-forward":
      return { kind: "seekBy", seconds: skip.forward };
    case "seek-backward":
      return { kind: "seekBy", seconds: -skip.rewind };
    default:
      return null;
  }
};

/** How often the overlay's position is brought up to date while nothing changes. */
const REFRESH_EVERY_MS = 5000;

/**
 * The system's media controls for mpv in the desktop app (Windows' media
 * overlay and media keys): told what plays and whether it plays, and their
 * keys sent to the engine. A browser does this itself for its video element.
 */
export const useDesktopMediaControls = (
  engine: WebPlayerEngine | null,
  metadata: NowPlayingMetadata | undefined,
  enabled: boolean,
) => {
  const { settings } = useSettings();
  const skip = useRef({ forward: 30, rewind: 10 });
  skip.current = {
    forward: settings.forwardSkipTime ?? 30,
    rewind: settings.rewindSkipTime ?? 10,
  };
  const { title, artist, albumTitle, artworkUri } = metadata ?? {};

  useEffect(() => {
    if (!enabled || !engine) return;
    let stopped = false;
    let unlisten: (() => void) | undefined;
    let lastPlaying: boolean | null = null;
    let lastSent = 0;

    const run = async () => {
      const [{ invoke }, { listen }] = await Promise.all([
        import("@tauri-apps/api/core"),
        import("@tauri-apps/api/event"),
      ]);
      const stop = await listen<string>("media-control", ({ payload }) => {
        const action = mediaControlAction(payload, skip.current);
        if (!action) return;
        switch (action.kind) {
          case "play":
            void engine.play();
            return;
          case "pause":
            void engine.pause();
            return;
          case "toggle":
            void engine
              .isPaused()
              .then((paused) => (paused ? engine.play() : engine.pause()));
            return;
          case "seekBy":
            void engine.seekBy(action.seconds);
            return;
          case "seekTo":
            void engine.seekTo(action.seconds);
            return;
        }
      });
      if (stopped) stop();
      else unlisten = stop;

      const update = async () => {
        const playing = !(await engine.isPaused());
        const now = Date.now();
        if (playing === lastPlaying && now - lastSent < REFRESH_EVERY_MS) {
          return;
        }
        lastPlaying = playing;
        lastSent = now;
        await invoke("media_controls_update", {
          title: title ?? "",
          artist: artist ?? null,
          album: albumTitle ?? null,
          coverUrl: artworkUri ?? null,
          duration: await engine.getDuration(),
          position: await engine.getCurrentPosition(),
          playing,
        }).catch(() => {});
      };
      const timer = setInterval(() => void update(), 1000);
      void update();
      return () => {
        clearInterval(timer);
        void invoke("media_controls_clear").catch(() => {});
      };
    };

    const cleanup = run();
    return () => {
      stopped = true;
      unlisten?.();
      void cleanup.then((stop) => stop?.());
    };
  }, [enabled, engine, title, artist, albumTitle, artworkUri]);
};
