# mpv commands on Android wait for the player core: never on the UI thread

**Date**: 2026-12-21
**Category**: native-modules
**Key files**: `modules/mpv-player/android/src/main/java/expo/modules/mpvplayer/MpvTransportQueue.kt`, `MPVLayerRenderer.kt`

## Detail

Every libmpv property write and command (`setPropertyBoolean("pause")`, `command("seek")`) blocks
until the player core takes it. A core busy decoding 10-bit HEVC on a weak Android TV (a 32-bit
projector with 1.8 GB) held a pause from a remote key ~10 s on the UI thread, and Android killed the
app for not responding (upstream #2412, the ANR stack sat in `nativeSetPropertyBoolean`).

Pause, play, seek, speed and mute go through `MpvTransportQueue` on the `mpv-transport` worker, in
order. A seek belongs to its file: `load()` and `stop()` call `endForNextFile()`, which drops the
seeks still queued and waits for one being written. Pause, speed and mute belong to the player and
stay queued: the renderer does not set them again for the next file, so dropping one would leave
`isMuted` saying muted over a sound that plays.

The surface size (`surfaceSizeExecutor`) and the video track switches (`VideoTrackSuspension`) were
moved off the UI thread for the same reason earlier. A new mpv call from a key, a gesture or layout
belongs on one of those workers. `MPVLib`'s handle guard keeps a queued call from crossing a destroy.
