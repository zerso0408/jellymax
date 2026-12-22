import { useEffect } from "react";
import type { NowPlayingMetadata } from "../MpvPlayer.types";
import type { WebPlayerEngine } from "./engine";

/**
 * What the system shows of the video playing (the Windows media overlay,
 * the media keys, Chrome's media hub), through the Media Session API: the
 * phones' now playing info. The browser hands it on while its video element
 * plays.
 */
export const useMediaSession = (
  engine: WebPlayerEngine | null,
  metadata: NowPlayingMetadata | undefined,
) => {
  const { title, artist, albumTitle, artworkUri } = metadata ?? {};
  useEffect(() => {
    const session =
      typeof navigator !== "undefined" ? navigator.mediaSession : undefined;
    if (!engine || !session || typeof MediaMetadata === "undefined") return;
    session.metadata = new MediaMetadata({
      title: title ?? "",
      artist: artist ?? "",
      album: albumTitle ?? "",
      artwork: artworkUri ? [{ src: artworkUri }] : [],
    });
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => void engine.play()],
      ["pause", () => void engine.pause()],
      [
        "seekbackward",
        (details) => void engine.seekBy(-(details.seekOffset ?? 10)),
      ],
      [
        "seekforward",
        (details) => void engine.seekBy(details.seekOffset ?? 30),
      ],
      [
        "seekto",
        (details) => {
          if (details.seekTime != null) void engine.seekTo(details.seekTime);
        },
      ],
    ];
    for (const [action, handler] of handlers) {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // An action this browser does not know.
      }
    }
    return () => {
      session.metadata = null;
      for (const [action] of handlers) {
        try {
          session.setActionHandler(action, null);
        } catch {}
      }
    };
  }, [engine, title, artist, albumTitle, artworkUri]);
};
