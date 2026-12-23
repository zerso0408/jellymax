// ExoPlayer is Android only; the web build plays through the same web view as
// mpv, so importing this file there must not reach requireNativeView.
export { default } from "@/modules/mpv-player/src/MpvPlayerView";
