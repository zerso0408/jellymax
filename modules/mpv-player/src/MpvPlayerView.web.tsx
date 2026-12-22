import { useAtomValue } from "jotai";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { View, type ViewInstance } from "react-native";
import {
  setWebPlayerMuted,
  webPlayerMutedAtom,
  webPlayerVolumeAtom,
} from "@/utils/atoms/webPlayerVolume";
import { isTauri } from "@/utils/desktop/tauri";
import type { MpvPlayerViewProps, MpvPlayerViewRef } from "./MpvPlayer.types";
import { useDesktopMediaControls } from "./web/desktopMediaControls";
import type { WebPlayerCallbacks, WebPlayerEngine } from "./web/engine";
import { withGroupInput } from "./web/groupInput";
import { holdPagesBehind } from "./web/holdPagesBehind";
import { createHtmlVideoEngine } from "./web/htmlVideoEngine";
import { useMediaSession } from "./web/mediaSession";
import { punchThrough } from "./web/punchThrough";
import { createTauriMpvEngine } from "./web/tauriMpvEngine";
import { usePlayerKeys } from "./web/usePlayerKeys";

/**
 * The player's video on the web. In a browser it is the page's own video
 * element; in the desktop app it is libmpv, drawn under the WebView, and this
 * view only keeps its place see-through. Both answer the same ref and send
 * the same events as the native views, so the player screen and its controls
 * are the phones'.
 */
const MpvPlayerView = forwardRef<MpvPlayerViewRef, MpvPlayerViewProps>(
  function MpvPlayerView(props, ref) {
    const { t } = useTranslation();
    const desktop = isTauri();
    const videoRef = useRef<HTMLVideoElement>(null);
    const holeRef = useRef<ViewInstance>(null);
    const [engine, setEngine] = useState<WebPlayerEngine | null>(null);

    // The events go to the props of the latest render.
    const propsRef = useRef(props);
    propsRef.current = props;

    useEffect(() => {
      const callbacks: WebPlayerCallbacks = {
        onLoad: (url) => propsRef.current.onLoad?.({ nativeEvent: { url } }),
        onPlaybackStateChange: (state) =>
          propsRef.current.onPlaybackStateChange?.({ nativeEvent: state }),
        onProgress: (progress) =>
          propsRef.current.onProgress?.({ nativeEvent: progress }),
        onError: (error) =>
          propsRef.current.onError?.({ nativeEvent: { error } }),
        onTracksReady: () =>
          propsRef.current.onTracksReady?.({ nativeEvent: {} }),
      };
      let created: WebPlayerEngine | null = null;
      if (desktop) {
        created = createTauriMpvEngine(callbacks);
      } else if (videoRef.current) {
        created = createHtmlVideoEngine(videoRef.current, callbacks);
      }
      setEngine(created);
      return () => {
        void created?.destroy();
      };
    }, [desktop]);

    useEffect(() => {
      const player = desktop
        ? (holeRef.current as unknown as HTMLElement | null)
        : videoRef.current;
      return player ? holdPagesBehind(player) : undefined;
    }, [desktop]);

    // The desktop app's video is under the page: clear the way to it.
    useEffect(() => {
      if (!desktop) return;
      const hole = holeRef.current as unknown as HTMLElement | null;
      if (!hole) return;
      return punchThrough(hole);
    }, [desktop]);

    const source = props.source;
    // A new stream is a new URL (an audio switch on a transcode, the next
    // episode); the same URL in a new object is no reason to start over.
    useEffect(() => {
      if (!engine || !source?.url) return;
      void engine.load(source).catch((error: unknown) =>
        propsRef.current.onError?.({
          nativeEvent: { error: String(error) },
        }),
      );
    }, [engine, source?.url]);

    // The bar's slider, the M key and a remote command all set the same two
    // values, and every new engine starts from them.
    const volume = useAtomValue(webPlayerVolumeAtom);
    const muted = useAtomValue(webPlayerMutedAtom);
    useEffect(() => {
      void engine?.setVolume(volume).catch(() => {});
    }, [engine, volume]);
    useEffect(() => {
      void engine?.setMute(muted).catch(() => {});
    }, [engine, muted]);

    // The browser hands its video element to the system itself; mpv in the
    // desktop app has none, and goes through the app (media_controls.rs).
    const input = useMemo(
      () => engine && withGroupInput(engine, () => propsRef.current.groupInput),
      [engine],
    );
    useMediaSession(desktop ? null : input, props.nowPlayingMetadata);
    useDesktopMediaControls(input, props.nowPlayingMetadata, desktop);
    usePlayerKeys(input);

    useImperativeHandle(ref, (): MpvPlayerViewRef => {
      const run = <T,>(
        call: (player: WebPlayerEngine) => Promise<T>,
        fallback: T,
      ) => (engine ? call(engine) : Promise.resolve(fallback));
      return {
        play: () => run((p) => p.play(), undefined),
        pause: () => run((p) => p.pause(), undefined),
        destroy: () => run((p) => p.destroy(), undefined),
        seekTo: (position) => run((p) => p.seekTo(position), undefined),
        seekBy: (offset) => run((p) => p.seekBy(offset), undefined),
        setSpeed: (speed) => run((p) => p.setSpeed(speed), undefined),
        getSpeed: () => run((p) => p.getSpeed(), 1),
        setMute: async (muted) => setWebPlayerMuted(muted),
        isPaused: () => run((p) => p.isPaused(), true),
        getCurrentPosition: () => run((p) => p.getCurrentPosition(), 0),
        getDuration: () => run((p) => p.getDuration(), 0),
        // The browser's own picture in picture; the desktop app has its
        // window, which mpv fills.
        startPictureInPicture: async () => {
          await videoRef.current?.requestPictureInPicture?.();
        },
        stopPictureInPicture: async () => {
          if (document.pictureInPictureElement) {
            await document.exitPictureInPicture();
          }
        },
        isPictureInPictureSupported: async () =>
          !desktop && document.pictureInPictureEnabled === true,
        isPictureInPictureActive: async () =>
          Boolean(document.pictureInPictureElement),
        getSubtitleTracks: () => run((p) => p.getSubtitleTracks(), []),
        setSubtitleTrack: (id) => run((p) => p.setSubtitleTrack(id), undefined),
        disableSubtitles: () => run((p) => p.disableSubtitles(), undefined),
        getCurrentSubtitleTrack: () =>
          run((p) => p.getCurrentSubtitleTrack(), 0),
        addSubtitleFile: (url, select) =>
          run((p) => p.addSubtitleFile(url, select), undefined),
        setSubtitlePosition: (position) =>
          run((p) => p.setSubtitlePosition(position), undefined),
        setSubtitleScale: (scale) =>
          run((p) => p.setSubtitleScale(scale), undefined),
        setSubtitleDelay: (seconds) =>
          run((p) => p.setSubtitleDelay(seconds), undefined),
        // The phones' fine placement and styling of subtitles: mpv's own
        // defaults on the desktop, the browser's in a tab.
        setSubtitleMarginY: async () => {},
        setSubtitleAlignX: async () => {},
        setSubtitleAlignY: async () => {},
        setSubtitleStyle: async () => {},
        setSubtitleFontSize: async () => {},
        setSubtitleBackgroundColor: async () => {},
        setSubtitleBorderStyle: async () => {},
        setSubtitleAssOverride: async () => {},
        getAudioTracks: () => run((p) => p.getAudioTracks(), []),
        setAudioTrack: (id) => run((p) => p.setAudioTrack(id), undefined),
        getCurrentAudioTrack: () => run((p) => p.getCurrentAudioTrack(), 0),
        setZoomedToFill: (zoomed) =>
          run((p) => p.setZoomedToFill(zoomed), undefined),
        isZoomedToFill: () => run((p) => p.isZoomedToFill(), false),
        getTechnicalInfo: () => run((p) => p.getTechnicalInfo(), {}),
      };
    }, [engine, desktop]);

    if (desktop) {
      return (
        <View
          ref={holeRef}
          style={[props.style, { backgroundColor: "transparent" }]}
        />
      );
    }
    return (
      <View style={props.style}>
        {/* biome-ignore lint/a11y/useMediaCaption: the tracks come from the engine */}
        <video
          ref={videoRef}
          title={t("player.mpv_player_title")}
          playsInline
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            backgroundColor: "black",
          }}
        />
      </View>
    );
  },
);

export default MpvPlayerView;
