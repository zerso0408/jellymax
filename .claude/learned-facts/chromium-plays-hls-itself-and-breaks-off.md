# Chromium Plays HLS Itself by Now, and Breaks Off After a Seek in a Transcode

**Date**: 2026-12-22
**Category**: native-modules
**Key files**: `modules/mpv-player/src/web/htmlVideoEngine.ts`

## Detail

`video.canPlayType("application/vnd.apple.mpegurl")` used to be empty everywhere but in Safari, so the web engine took hls.js only where it was. Chromium answers it now, and the engine handed the playlist to the browser. After a seek in a Jellyfin transcode that player ended with `PipelineStatus::CHUNK_DEMUXER_ERROR_APPEND_FAILED: Parsed buffers not in DTS sequence`.

The engine takes hls.js wherever `Hls.isSupported()` holds, and the browser's own player only where it does not (Safari on an iPhone). A `blob:` address on the video element says hls.js is at work.
