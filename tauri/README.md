# JellyMax desktop

The web build (`bun run build:web`) in a [Tauri](https://tauri.app) window, with
video played by libmpv under the page, decoded in hardware. Built for Windows
only: the Mac has the iPad app. It runs on the Mac for development, where mpv
opens its own window, since mpv embeds into another window (`--wid`) only on
Windows, Linux and Android. The plan and its status
are in [docs/research/windows-app.md](../docs/research/windows-app.md).

## Setup

- Rust (stable) and, on Windows, the WebView2 runtime (part of Windows 11).
- `bun install` at the repo root and here.
- The native libraries, into `src-tauri/lib/` (not committed):

  ```bash
  bun run setup-lib
  ```

  On Windows this fetches `libmpv-2.dll` (the newest LGPL build of
  zhongfly/mpv-winbuild, or `MPV_RELEASE=<tag>`) and `libmpv-wrapper.dll`,
  each checked against its SHA-256. On the Mac it fetches the wrapper only;
  libmpv comes from Homebrew:

  ```bash
  brew install mpv
  mkdir -p src-tauri/target/debug/lib
  ln -sf /opt/homebrew/lib/libmpv.dylib src-tauri/target/debug/lib/libmpv.dylib
  ```

  The plugin looks for its libraries beside the executable and in `lib/` next
  to it; `DYLD_LIBRARY_PATH` is not enough on the Mac.

## Run and build

```bash
bun run dev      # window over the web dev server on :1420 (starts it; Metro's 8081 stays free for the phones)
bun run build    # web build, then the installers (NSIS and MSI on Windows)
```

From the repo root: `bun run desktop` and `bun run desktop:build`.

CI builds the Windows installers and a portable folder in
`.github/workflows/desktop.yml`; they are not signed yet.

## How it fits together

- The page tells a browser and the app apart with `isTauri()`
  (`utils/desktop/tauri.ts`).
- Video: `modules/mpv-player/src/web/tauriMpvEngine.ts` drives mpv through
  `tauri-plugin-libmpv`. mpv draws into the window under the transparent
  WebView, and the player screen clears every background above it
  (`punchThrough.ts`). Never ask the plugin for a property as a node: it
  crashes the app (`.claude/learned-facts/libmpv-wrapper-node-property-crashes.md`).
- Media keys and the Windows media overlay: `src-tauri/src/media_controls.rs`
  (souvlaki), fed by `modules/mpv-player/src/web/desktopMediaControls.ts`.
- `jellymax://` links and external links: `components/desktop/DesktopIntegration.tsx`.
- The title bar on Windows is the page's own top strip: it drags the window and
  carries the window's buttons (`utils/desktop/windowChrome.ts`). A screen
  without a header keeps its top right corner clear with
  `useWindowChromeInsets`.
- Window size and position are kept (window-state), one instance runs
  (single-instance).
