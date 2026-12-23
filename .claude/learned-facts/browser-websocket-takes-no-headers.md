# A Browser's WebSocket Takes No Headers, and Chromium Closes One That Is Given Them

**Date**: 2026-12-22
**Category**: state-management
**Key files**: `providers/WebSocketProvider.tsx`

## Detail

React Native's `WebSocket` takes `{ headers }` as a third argument. A browser's takes two. In Chromium (the browser build and the desktop app's WebView2) `new WebSocket(url, undefined, { headers })` was closed at once with code 1006, while the same address without the argument opened. Nothing said so: the provider counted it as a failed connection and retried slowly, and everything that arrives over the socket (watched state, SyncPlay, remote commands) was missing.

Off web the headers are passed as before. On web a server behind an access gateway that wants them on the upgrade cannot be reached by the socket at all.
