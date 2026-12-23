# libmpv-wrapper crashes on node properties

**Area:** desktop app (`tauri/`), `modules/mpv-player/src/web/tauriMpvEngine.ts`

## What happens

The desktop app plays video through `tauri-plugin-libmpv` 0.3.2, which reaches
libmpv through its own `libmpv-wrapper` library (pinned at v0.1.1 in
`tauri/scripts/fetch-libmpv.ts`). Asking it for a property in `"node"` format,
`getProperty("track-list", "node")` or observing `track-list` as a node, killed
the whole app with a SIGSEGV, no JS error, no log line. The macOS crash report
(`~/Library/Logs/DiagnosticReports/jellymax-desktop-*.ips`) shows the fault in
`mpv_wrapper_get_property` → `MpvNode::from_node` → `format_to_string`.

## What to do

Read a structured property field by field, each with a plain format:
`track-list/count` as `int64`, then `track-list/N/id` (`int64`),
`track-list/N/type` (`string`), `track-list/N/external` (`flag`) and so on.
`readTrackList()` in `tauriMpvEngine.ts` does this, and its spec checks that
`track-list` is never asked for as a node. Strings, numbers and flags are safe.

Check again when the plugin or the wrapper is bumped: a fixed wrapper would let
the list come in one call.
