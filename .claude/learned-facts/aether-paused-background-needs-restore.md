# A Paused AetherEngine Session Left in the Background Needs a Reload

**Date**: 2026-12-21
**Category**: native-modules
**Key files**: `modules/mpv-player/aether-host/Sources/StreamyfinAether/AetherPlayback.swift`, `modules/mpv-player/aether-host/Sources/StreamyfinAether/AetherResume.swift`, `tests/native/AetherResumeTests.swift`

## Detail

AetherEngine (7.84.0) releases the video pipeline of a PAUSED session once the app has been in the background for `backgroundTeardownGraceSeconds` (15 s): `releaseVideoPipelineForBackground` runs `stopInternal`, parks the selection and leaves `state` at `.paused`. It does not rebuild by itself. The contract is the host's: when `needsForegroundVideoRestore` is true, call `reloadAtCurrentPosition()` before `play()`. A plain `play()` on the released session does nothing, so the player sat paused with no picture.

The host never did. On a Mac running the app, pausing, swiping to another desktop and coming back reproduced it with every film; changing the quality or the audio track got it going again only because both reload the stream. `AetherPlayback.play()` now asks `AetherResume`: a released session is reloaded at its position first, and the press plays once that returns, unless a pause came in between. The reload replays the first load's autoplay flag, so the host settles the transport itself afterwards, play or pause.

`retainsVideoPipelineWhenBackgrounded` would avoid the teardown, but the engine's own note says the system may invalidate decoders while suspended, requiring a reload anyway. The aether-host package has no Mac Catalyst slices (LibDovi, FFmpegBuild): the Mac runs the iPad build, so the iOS lifecycle applies there.
