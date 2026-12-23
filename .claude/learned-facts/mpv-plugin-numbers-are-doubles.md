# The desktop app's mpv plugin sends every number as a double

**Date**: 2026-12-22
**Category**: playback, desktop
**Key files**: `modules/mpv-player/src/web/tauriMpvEngine.ts`

`setProperty(name, 2)` from `tauri-plugin-libmpv-api` reaches mpv as a double.
Properties that are doubles take it (`volume`, `speed`, `sub-delay`, `panscan`);
`aid` and `sid` refuse it with "error accessing property". Every caller swallows
that error, so no choice of audio or subtitles did anything in the
desktop app, and turning subtitles on while muted reloaded the stream as if the
track did not exist.

Set tracks as text, `"2"` or `"no"`: `setTrack` in the engine does. Try a property
that is new to the engine once against a running mpv, a mocked plugin accepts
anything.
