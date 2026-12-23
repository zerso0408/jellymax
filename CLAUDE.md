# CLAUDE.md

Guidance for Claude Code (claude.ai/code) when working in this repository.

This file is an index, not a manual. When a topic below points at a document, read that
document before relying on assumptions: most of these rules exist because their absence
already broke something, and the reason is written down where the rule lives.

## Keeping this file true

This file is loaded into context on every session, so a stale line in it is not a missing
answer, it is a confident wrong one. When a change makes something here inaccurate, or
adds something worth knowing, update it in the same PR. The triggers:

- a tab group, route group or top-level directory added or removed
- a native module added or removed
- a provider added to the stack in `app/_layout.tsx`, or moved within it
- an SDK, runtime or major dependency bump that dates the stack section
- a new convention worth writing down: it goes to `docs/conventions/` with a row in the
  table below
- a fact that cost you an afternoon to find: it goes to `.claude/learned-facts/` with a
  line in the index

`CLAUDE.test.ts` pins the architecture lists, the convention and learned-facts indexes,
and the `review-pr` and agent-doc references in both directions, so drift fails the
suite instead of surviving for months. Everything else depends on you noticing.

## Conventions

Read the relevant one before writing code in that area.

| Document | Read it when |
| --- | --- |
| [docs/conventions/constants.md](docs/conventions/constants.md) | Adding a threshold, interval, ratio, storage key, or any value used twice |
| [docs/conventions/contributing-flow.md](docs/conventions/contributing-flow.md) | Opening, describing, or reviewing a PR |
| [docs/conventions/images.md](docs/conventions/images.md) | Building or rendering a Jellyfin item image |
| [docs/conventions/performance.md](docs/conventions/performance.md) | Claiming a change is faster, or writing a Reassure scenario |
| [docs/conventions/testing.md](docs/conventions/testing.md) | Before writing or reviewing tests, adding or changing mocks, or claiming a fix works |
| [docs/conventions/tv.md](docs/conventions/tv.md) | Touching anything that renders on Apple TV or Android TV |
| [docs/conventions/window-dimensions.md](docs/conventions/window-dimensions.md) | Reading window width or height in a component, screen, or hook |

Deep dives: [tv-modal-guide.md](docs/tv-modal-guide.md),
[tv-focus-guide.md](docs/tv-focus-guide.md), [tv-discovery.md](docs/tv-discovery.md),
[nested-modals.md](docs/nested-modals.md), [custom-headers.md](docs/custom-headers.md).

## Learned facts

One file per hard won fact in `.claude/learned-facts/`. Read the relevant one before
debugging in that area.

Navigation:
- `native-bottom-tabs-userouter-conflict` | useRouter() at provider level used to cause tab switches; since expo-router 57 it is the imperative router, and useAppRouter is safe at the root
- `introsheet-rendering-location` | IntroSheet in IntroSheetProvider affects native bottom tabs via nav state hooks
- `intro-modal-trigger-location` | Trigger in Home.tsx, not tabs _layout.tsx
- `expo-router-top-tabs-runtime-peers` | js-top-tabs requires react-native-tab-view (+ pager-view) at runtime; no import shows it, removing them crashes on launch
- `shared-route-from-outside-tabs-lands-in-first-group` | a shared route pushed from outside the tabs opens in the alphabetically first tab group; keep `(home)` first
- `use-segments-redraws-every-open-page` | useSegments/usePathname render their component on every navigation, and every open page stays mounted: read in a row, a poster or a provider, one tab switch drew some 40,000 components; a handler asks `currentTab()` (`utils/currentTab.ts`)
- `web-hidden-pages-remeasure` | on web the router hides tabs and covered pages with `display: none`, so every list in them measured and drew itself again, twice per switch; `utils/webStyles.ts` keeps them laid out with `content-visibility: hidden`. An element of a hidden page has a size there: ask `checkVisibility`, not its box
- `web-tab-view-keyed-by-visible-tabs` | expo-router keys the tab view by its visible tabs, so on web showing or hiding one remounted every page; `patches/expo-router@58.1.1.patch` gives web a fixed key. `useSettings()` in a provider draws the app again for every setting: read one through `selectAtom`
- `foreign-link-lands-on-library-route` | the library route is /[libraryId], so an unknown one-word link opens it with that word as the id; the music notification's trackplayer://notification.click did, and app/+native-intent.ts drops it
- `top-tabs-lazy-tab-lands-one-further` | a lazy js-top-tabs tab is a placeholder route, and the first press on it landed on the tab after it (Albums opened Artists); top tab layouts set `lazy: false`, `topTabs.test.ts` holds them to it

UI and headers:
- `macos-header-buttons-fix` | macOS Catalyst: use RNGH LegacyPressable, not RN TouchableOpacity or the new RNGH Pressable
- `header-button-locations` | Defined in _layout.tsx, HeaderBackButton, OutputButton, RoundButton, etc.
- `stack-screen-header-configuration` | Sub-pages need explicit Stack.Screen with headerTransparent + back button
- `switch-pointerevents-ignored` | Switch ignores its own pointerEvents (Android); wrap in a View pointerEvents="none"
- `nativewind-classname-arrives-as-style` | a className passed to one of our own components reaches it as `style`; forward that, reading `className` drops it silently
- `nativewind-drops-ratio-class` | an `aspect-[10/15]` class can be missing from the browser build, and the box has no height; give the ratio as a style
- `bottom-sheet-dismiss-before-present` | dismiss() on a BottomSheetModal that is not on screen leaves it unable to present, silently; follow `open` with useSheetOpenState
- `sheets-draw-under-the-android-nav-bar` | use `@/hooks/useActionSheet`, which also supplies the dark palette; `showModal` content goes in `SheetView` / `SheetScrollView`, a sheet's FlatList takes `useSheetContentPadding()`
- `swiftui-host-dead-while-keyboard-is-up` | an @expo/ui Host honors the keyboard safe area, so a small one draws but takes no taps while a keyboard is up; set ignoreSafeArea='keyboard'
- `accessibility-value-undefined-clears-label` | on Android an accessibilityValue that turns undefined wipes the whole content description, label included; keep it an object with a text
- `android-alert-lost-while-paused` | an Alert asked for while MainActivity is paused (the Cast expanded controls, the background) is dropped on Android with no error; wait for AppState "active"

State and data:
- `use-network-aware-query-client-limitations` | Object.create breaks private fields; only for invalidateQueries
- `mark-as-played-flow` | PlayedStatus -> useMarkAsPlayed -> playbackManager with optimistic updates
- `shared-value-js-write-lands-later` | a shared value set from JS is applied later on the UI thread, the next JS read still gets the old one; keep JS-only state in a ref
- `jellyfin-unknown-parent-answers-400` | GET /Items with a parentId the server no longer has is a 400 "Error processing request.", not a 404; a renamed library has a new id, and the cache restores the old one for a day. Not reported nor retried, one WARN line in the local log
- `jellyfin-collection-ignores-most-filters` | under a collection or playlist GET /Items drops filters like is4K silently; list it, then filter by `ids`. GET /Items/Filters answers empty lists without a parentId and for a collection
- `jellyfin-has-no-runtime-or-hdr-filter` | `GET /Items` filters neither by running time nor by HDR (12.0); `utils/library/localFilters.ts` lists slim and matches in the app, with the HDR films looked up once and kept
- `browser-websocket-takes-no-headers` | React Native's third WebSocket argument (headers) makes Chromium close the socket at once with 1006, so nothing arrived live in the browser and the desktop app; pass it off web only
- `unobserved-query-reports-its-first-failure` | a query whose key changed under it has no observer left, so React Query cancels its retries and its first failure goes to Sentry; one failing request and an instant event in the breadcrumbs is that
- `polling-query-rewrites-persisted-cache` | a persisted query with `refetchInterval` re-serializes the whole persisted cache every tick, even when its data never changes (`withoutRedundantSaves` only skips the ticks of queries that are not persisted); enable it only while a consumer is focused, with `gcTime: 0`

Playback and native player:
- `exoplayer-loadcontrol-time-not-bytes` | prioritize=true is the stuck-buffer fix; the 256MB heap needs a 96MiB byte target (min 5s/max 30s) + 3s back buffer: the forward buffer holds min(bitrate × 30s, 96MiB) but never less than bitrate × 5s, plus bitrate × 3s behind (75MB forward at 20Mbps, ~150MB in all at 150Mbps), where the old setup filled bitrate × 20s and OOM'd a ~100Mbps DV remux (loader → error_code_io_unspecified, or an unrelated thread kills the process); constants duplicated in ExoPlayerView.kt AND ExoPlayerEngine.kt, keep in lockstep
- `exo-chrome-rebuilds-player-per-load` | the chrome's ExoPlayerEngine releases and rebuilds the player on every accepted load; preparing a new source on the instance that just hit STATE_ENDED stalled the next-episode swap for minutes; ExoPlayerView.kt deliberately keeps one instance (onTracksReady is once-per-view)
- `mpv-tvos-player-exit-freeze` | mpv_terminate_destroy deadlocks main thread; use DispatchQueue.global()
- `mpv-avfoundation-composite-osd-ordering` | MUST follow vo=avfoundation, before hwdec options
- `simulator-draws-image-subtitles-at-layer-size` | the Simulator and tvOS overlay subtitles at the display layer's size with no video margins, so PGS bitmaps are scaled as if the video filled it (oversized in portrait, gone after rotating); devices composite into the video frame. Judge PGS geometry on a device
- `thread-safe-state-for-stop-flags` | Stop flags need synchronous setter (stateQueue.sync not async)
- `mpv-android-transport-off-the-ui-thread` | on Android every mpv property write and command waits for the core; pause, play, seek, speed and mute go through MpvTransportQueue, a remote key's pause on the UI thread was a 10 s ANR on a weak TV (upstream #2412); load and stop drop the queued seeks, never the pause or the mute
- `engine-agnostic-native-chrome` | The native chrome holds a ChromeEngine (transport and queue faces, both platforms) and reaches rendering through a cast; the engine rides config.engine (mpv, exoplayer or aether), the picture goes through attachVideo/layoutVideo, an unknown one is refused at presentPlayer; resolvers split engine vs renderer; the phone chrome's controls follow ChromeCapabilities
- `amlogic-dts-decoder-silent` | Amlogic's platform DTS decoder emits silence on DTS-HD without erroring; on bitstream-capable output DTS decode is steered to FFmpeg via dtsExcludingMediaCodecSelector (twin files)
- `native-player-ignores-js-controls` | the iPhone/iPad default player is a presented native view controller; Controls.tsx and its hooks never mount there, so input (keyboard) needs a native counterpart
- `mpv-view-first-progress-tick-is-zero` | the MPV renderer emits its position cache once the duration is known; load() seeds it from startPosition, and JS player reports read resolveSessionPositionTicks, never progress.get()
- `movie-mode-takes-the-volume-on-wired-headphones` | on iOS `.moviePlayback` leaves the sound about as loud whatever the volume on wired headphones; play in `.default`. mpv's `audiounit` sets the movie mode back each time it opens, so on `MPV_EVENT_AUDIO_RECONFIG` the renderer reads `current-ao` and, if it names an output, `PlayerEngine.activateAudioSession` applies the session again (not after a shutdown, not with `backgroundPlayback` off)
- `mpv-file-loaded-is-not-playback-start` | FILE_LOADED is the demuxer opening; picture and clock start at the load's first PLAYBACK_RESTART, seconds later on a slow server, and time-pos before it is 0 or the seek target. Ending the loading at FILE_LOADED ran the clock over a black screen and let Auto count the open as a stall; iOS waits for the restart, Android not yet
- `native-player-presented-after-dismiss` | iOS keeps the player session until the cross-dissolve ends, so present() right after onDismiss is refused; a new player waits for the closing one, and a swap whose player closed is dropped unless its stream ended and another item was asked for
- `mpv-surface-loss-drops-video-track-and-seeks` | a detached surface fails mpv's VO, the video track is dropped and the refresh seek can restart at byte 0 of an unindexed MKV (20 s+ stall at 2h in); detachSurface attaches an offscreen ImageReader sink instead, on Android 10 and later only
- `display-layer-interrupted-needs-flush` | iOS fails the player's AVSampleBufferDisplayLayer in the background, picture in picture included (Operation Interrupted, requiresFlushToResumeDecoding); it shows no frame until flushed. Resetting mpv's decoder cleared it only when the frame format changed, so the picture froze, sound on, until a seek
- `download-subtitle-labels-follow-the-planned-stream` | PlaybackInfo labels subtitles for the stream it plans, even with no transcode on offer; the download profile states mpv's real capabilities, and an original file played or downloaded with no transcode on offer is labelled as direct play would. Image subtitles stay in the stream or are burned in, as in Jellyfin Media Player and Swiftfin: a PGS file cut out of the source comes only after the server extracts every track, and the app's MPVKit has no `sup` demuxer
- `aether-engine-lives-in-its-own-dylib` | AetherEngine links into the dynamic `StreamyfinAether` package (`modules/mpv-player/aether-host`), never the app: MPVKit's static FFmpeg n8 symbols would win over its n9; library evolution, app-target link and embed come from `plugins/withAetherEngine.ts`
- `aether-paused-background-needs-restore` | AetherEngine releases a paused session's video after 15 s in the background (a Mac desktop switch counts) and leaves the rebuild to the host: `needsForegroundVideoRestore`, then `reloadAtCurrentPosition()` before `play()`; a bare play() did nothing, only a quality or track change reloaded
- `libmpv-wrapper-node-property-crashes` | the desktop app's mpv plugin segfaulted the whole app on `getProperty("track-list", "node")`, in libmpv-wrapper's node conversion; read node properties field by field (`track-list/N/type`) with plain formats
- `mpv-plugin-numbers-are-doubles` | the desktop app's mpv plugin sends every number as a double, which mpv refuses for `aid` and `sid`, silently: set tracks as text (`setTrack`)
- `chromium-plays-hls-itself-and-breaks-off` | Chromium answers canPlayType for HLS by now, and its own player ends a transcode after a seek ("Parsed buffers not in DTS sequence"); the web engine takes hls.js wherever it runs
- `track-player-queue-is-not-the-app-queue` | the native music queue only holds the tracks loaded so far, so a state queue index does not address it; on iOS `add` past the end rejects with the same message as `skip`

Cast:
- `cast-discovery-needs-no-mounted-button` | Android Cast discovery is a MediaRouter callback in the target port with CALLBACK_FLAG_REQUEST_DISCOVERY and CALLBACK_FLAG_PERFORM_ACTIVE_SCAN, run while a hub owner asks (app, sheet, probe); no hidden MediaRouteButton, which the library needed
- `sdk-expanded-controller-cast-button-is-ours` | the SDK's ExpandedControllerActivity has an empty toolbar; the Cast button (the only "Stop casting" there) is a menu the subclass inflates and wires with CastButtonFactory
- `cast-resume-rebuilds-the-client` | a Cast resume hands a new media client and drops channel callbacks; register again on resume, never keep either across one. On iOS the resumed session object keeps its old channel and refuses a second, so the hub takes a port's channels off before it drops the port
- `cast-session-id-goes-null-when-ended` | an ended Android CastSession answers null for its id, so an end matched against the live id matches nothing; keep the id the binding was made with
- `cast-stop-from-tv-leaves-an-idle-status` | stopped from the TV, the session stays connected and the SDK keeps an idle status with its media, at position 0; play() does nothing there, send the item or queue again from your own position
- `cast-switch-ends-the-old-session` | a receiver switch is two sessions: iOS startSession(with:) answers NO while one is established, so end it first; Android ends the old one with status 2155, the same code as a network loss, so only the request tells them apart; asked back, the old route is selected only on the turn after its end, or the SDK's cleanup selects the default route over it
- `cast-launching-session-stops-the-receiver` | the session that launched the receiver app stops it at its end whatever stopCasting says, on both SDKs; only a joined session leaves the TV playing, so the stop reporter checks the receiver after a disconnect without stop
- `cast-session-setters-freeze-android-volume` | on Android, CastSession.setVolume or setMute stops the session following the receiver; set the level through the MediaRouter route of the session's receiver, as the Cast dialog does, and mute the stream (the SDK's own toggle mutes the device); a fixed-volume receiver (a Google TV on HDMI-CEC) has no level to publish
- `cast-media-status-position-is-the-last-report` | the media status a sender holds is the receiver's last report, sent on events only, so its position (and the SDK's estimate from it) falls behind a receiver playing undisturbed; requestStatus() first, as requestMediaStatus does
- `cast-custom-data-keeps-the-loaded-tracks` | the Jellyfin receiver's custom data keeps the stream indexes it was loaded with; subtitles picked on the TV switch the active text track, whose id is the subtitle stream index, so read activeTrackIds
- `jellyfin-receiver-tells-audio-by-content-type` | the Jellyfin receiver's metadata type follows the item Type (an audiobook is generic, 0, like a video); its content type follows the media type, audio/ for every audio item, so test audio there

Background and lifecycle:
- `avaudiosession-calls-block-on-the-audio-server` | every AVAudioSession setter AND getter is a synchronous XPC call that can take seconds; never on main, session changes go through PlayerAudioSession
- `foreground-service-start-must-be-answered` | every startForegroundService() needs startForeground() first in onStartCommand, unconditionally; a refused call still answers it, a skipped one kills the process
- `android-js-timers-pause-in-background` | Delayed timers don't fire while the Android app is paused (incl. under the Cast expanded controls); zero-delay ones and fetch still do
- `android17-background-audio-needs-media-fgs` | Android 17 mutes an app with no visible activity and no foreground service (`AudioHardening ... level: partial` in logcat); mpv stalls on the muted sink. The player screen holds the mediaPlayback service from MediaPlaybackController while it is open, paused included; a start refused in the background leaves it without one until the next play in front
- `native-view-dies-with-a-recreated-activity` | a view added with addContentView stays on the old activity when the system recreates it (font size, display size, a background kill: not in configChanges); watch ON_DESTROY and close it

Native iOS and Android:
- `expo-view-props-fail-silently` | `try? prop.set()` drops failed prop conversions with NO error; use a JSON string prop
- `native-swiftui-view-sizing` | Need explicit frame + intrinsicContentSize override in ExpoView
- `sentry-native-options-fail-silently` | sentry-cocoa ignores an option key it does not know, with no error; check the spelling in Options+Dictionary.swift
- `keychain-accessibility-set-at-creation` | before SDK 58 a SecureStore item kept the accessibility it was created with, `setItem` over it changed only the data; a default item throws on read when iOS launches the app on a locked phone
- `drax-drop-needs-patch-in-release` | drax 1.1.0 on Gesture Handler 3 springs a dropped row back in release builds only; `patches/react-native-drax@1.1.0.patch` fixes it, keep it until a release passes its spec

TV platform:
- `tv-modals-must-use-navigation-pattern` | Use atom+router.push(), never overlay/absolute modals
- `tvos-closes-presented-screen-on-menu` | tvOS dismisses a presented route on Menu by itself and JS never hears the press, so a sheet's levels must be routes of their own; a push from a page under a modal is dropped until the modal is gone
- `tv-grid-layout-pattern` | Paginated TV grids use a FlatList of rows packed by packTVRows. Avoid numColumns for mixed-width cards.
- `tv-horizontal-padding-standard` | TV_HORIZONTAL_PADDING=60, not old TV_SCALE_PADDING=20
- `streamystats-components-location` | components/home/Streamystats*.tv.tsx, watchlists/[watchlistId].tsx
- `platform-specific-file-suffix-does-not-work` | .tv.* only resolves under EXPO_TV=1; require the TV file explicitly behind Platform.isTV
- `tvfocusguideview-ignores-display-style` | TVFocusGuideView sets its own display last, so `display: "none"` in its style is ignored; hide it with `enabled={false}`
- `tv-nav-tab-catches-short-grid-edge-press` | from the end of a grid narrower than the TV tab bar, a left or right press goes to the outermost tab; trap left/right on the grid (a full-width guide row is never the target)
- `android-tv-modal-close-loses-focus` | a dismissed TV modal route leaves Android TV with nothing focused; the page must hand the focus back with requestTVFocus(). BlurView only tints there
- `amlogic-fra-fires-before-real-framerate` | the vendor HDMI frame-rate adaptation switches on the codec's 30fps default, before MKV's real rate is known, and never corrects; app-side preferredDisplayModeId matching (matchRefreshRate setting) is the fix
- `tvos-modal-route-ignores-focus-requests` | in a modal route hasTVPreferredFocus and requestTVFocus() do nothing on tvOS and the first reachable card wins; keep the others `focusable={false}` until the right one has the focus
- `native-tabs-inset-a-first-child-scroll-view` | the tvOS tabs inset a page's first-child scroll view by the bar even with contentInsetAdjustmentBehavior 'never'; use TVPageScrollView
- `tv-preferred-focus-grabs-on-mount` | hasTVPreferredFocus takes the focus as the view enters the window, out of the tab bar too (tvOS when the bar lands on a tab, Android TV on every press that opens one); tab roots must not set it on mount, Home only once per session
- `android-tv-splash-predraw-freezes-launcher` | Android 14+ TV creates no OS starting window, so expo-splash-screen's pre-draw gate freezes the launcher for 4s+ while Hermes boots; TV builds strip it in `plugins/withAndroidTVLaunchBackground.ts` and hand off from `windowBackground` to `TVLaunchCover`

Build and tooling:
- `eas-archive-drops-gitignored-tracked-files` | EAS uploads skip anything matching .gitignore even if tracked; re-include required assets, keep asset require() at module scope
- `bun-test-discovery-leaks-fds` | bare `bun test` leaves ~14k fds open; child processes spawned from tests get dead stdio, so do the work in-process
- `require-hooks-leak-across-jest-specs` | a require hook (tsx/cjs) registered from a spec stays on the Jest worker's Node loader and breaks later specs; map it to a stub
- `expo-image-prebuilt-glide-logs` | Expo's prebuilt expo-image AAR ships with Glide logs on, every image URL (trickplay ApiKey included) reaches logcat; built from source instead
- `repack-shrunk-resources-missing-attrs` | AGP 9's R8 resource shrinking leaves XML naming attributes it removed; apktool cannot relink them, so the Android repack declares them and builds again
- `expo-prebuilt-modules-need-matching-rn` | the prebuilt ExpoModulesCore uses React core classes of the RN patch the SDK targets; expo-modules-core 58.0.30 on react-native-tvos 0.88.0-0 dies in dyld at every iOS launch while the build stays green
- `new-swift-file-needs-pod-install` | a Swift file added to a local module joins its Pods target only after `pod install`; until then xcodebuild fails on the types it declares
- `robolectric-idle-hangs-on-a-playing-player` | a PlayerViewModel told it plays reposts a Choreographer frame callback every frame, so `shadowOf(getMainLooper()).idle()` never returns and the Gradle test task hangs with no error; a spec over a playing engine pauses it first or does not idle

## Project overview

Streamyfin is a cross platform Jellyfin client built with Expo and React Native. It runs
on iOS, Android, Apple TV and Android TV, with offline downloads, Chromecast and
Seerr integration. A browser build (`bun run web`) shares the phone UI; it has no
downloads, Cast or push (`utils/downloadsSupported.ts`), plays video in a `<video>`
element (hls.js for transcodes) and music through an HTML5 stand-in for the track
player. The desktop app in `tauri/` (Windows only, the Mac has the iPad app) is that
build in a Tauri window, with video through libmpv under the page; see
[docs/research/windows-app.md](docs/research/windows-app.md). Music and audiobooks play through `react-native-track-player` on
phones; `services/audioOwner.ts` decides which of the two holds it.
E-books and comics (Jellyfin `Book` items) are read on phones and tablets in
`app/(auth)/reader.tsx`, with "Send to Kindle" by mail; see
[docs/research/books-and-comics.md](docs/research/books-and-comics.md).

## Commands

**Always use `bun`. Never `npm`, `yarn` or `npx`.**

```bash
# Setup
bun i

# Mobile
bun run prebuild
bun run ios
bun run android

# Web (browser build, the base of the desktop app)
bun run web                  # dev server
bun run build:web            # static export to dist-web/

# Desktop (Tauri + libmpv, see tauri/README.md)
bun run --cwd tauri setup-lib   # fetch libmpv and the plugin's wrapper, once
bun run desktop                 # dev window over the web dev server
bun run desktop:build           # installers from the web build

# TV (same commands, :tv suffix)
bun run prebuild:tv
bun run ios:tv
bun run android:tv

# Quality
bun run typecheck            # TypeScript
bun run check                # Biome, read only
bun run lint                 # Biome with fixes
bun run format               # Biome formatter
bun run test:unit            # Jest, the whole suite
bun run test:coverage        # Jest plus a coverage report in coverage/
bun run perf                 # Reassure performance scenarios (*.perf-test.tsx)
bun run perf:baseline        # Reassure baseline to compare `bun run perf` against
bun run perf:baseline:branch # Baseline from the PR's base branch (or a ref you name)
bun run perf:stability       # Reassure self-comparison, the run-to-run noise check
bun run test                 # The full gate: typecheck, unit, e2e bench, lint, format, i18n, web build, doctor

# iOS specific
bun run ios:install-metal-toolchain   # Fixes "missing Metal Toolchain" build errors
```

## Stack

- **Runtime and package manager**: Bun
- **Framework**: Expo SDK 58, React 19, `react-native-tvos`
- **Language**: TypeScript, strict mode
- **State**: Jotai for global state, React Query for server state
- **API**: Jellyfin SDK 1.0 (`@jellyfin/sdk`)
- **Navigation**: Expo Router, file based
- **Lint and format**: Biome
- **Tests**: Jest with the `jest-expo` preset, React Native Testing Library
- **Storage**: `react-native-mmkv`

## Repository layout

| Path | Holds |
| --- | --- |
| `app/` | Expo Router screens, file based routing |
| `components/` | Reusable UI |
| `providers/` | React context providers |
| `hooks/` | Custom hooks |
| `utils/` | Utilities, including the Jotai atoms in `utils/atoms/` |
| `constants/` | Shared and tunable values, see the constants convention |
| `modules/` | Local native modules |
| `services/` | Long lived services (playback) |
| `packages/` | Local shims resolved by Metro; `packages/web/` holds the browser stand-ins `metro.config.js` swaps in (`WEB_STAND_INS`), `packages/ipad/` the iOS switch that gives the iPad the same sheets (`IOS_STAND_INS`) |
| `targets/` | Extra native targets (top shelf, download activity) |
| `plugins/` | Expo config plugins |
| `patches/` | Patch package overrides |
| `augmentations/` | Type augmentations |
| `test-utils/` | Shared test doubles: Jellyfin API, MMKV, the file system, custom headers, React Native, Reanimated, @expo/ui, drax, the Cast module, the native player module |
| `tests/native/` | Standalone native checks (subtitle geometry, app container paths, the hero's Dynamic Type cap, the Cast mapping, the engine protocols, the receiver protocol, the receiver channel hub, the Cast engine, the native engine kind, the chrome capabilities, the remote target, the output sheet, the audio session's queues, the remote player's fake engine, its layout, its arrangement, its gestures, its navigation, its screen model and its volume indicator, the remote playback holder, the display layer recovery, the download backup exclusion), each run by its script in `scripts/ios/`, and subtitle playback fixtures |
| `translations/` | i18n catalogues, `en.json` is the only source |
| `scripts/` | Repo tooling run through bun |
| `biome-plugins/` | Custom Biome (Grit) lint rules, wired up in `biome.json` |
| `docs/` | Conventions and deep dives |
| `tauri/` | The desktop app: the web build in a Tauri window, libmpv for video, the system media controls (`src-tauri/src/media_controls.rs`), built for Windows by `.github/workflows/desktop.yml`; see `tauri/README.md` |
| `e2e/` | End-to-end bench and suites (test server, devices, Cast sender, Maestro flows), see `e2e/README.md` |

## Key patterns

**State**
- Global state is Jotai atoms in `utils/atoms/`.
- `settingsAtom` in `utils/atoms/settings.ts` holds app settings. A new setting must also
  be toggleable in the settings UI, mobile or TV depending on its scope, or it is dead.
- `apiAtom` and `userAtom` in `utils/atoms/api.ts` hold auth state. The provider
  re-exports them, but code the provider imports, `utils/atoms/` among it, reads
  them from `@/utils/atoms/api`: going through the provider is a require cycle.
- Server state goes through React Query.

**Jellyfin API**
- Authenticated calls use `apiAtom`, the current user comes from `userAtom`.
- Use SDK operations from `@jellyfin/sdk/lib/utils/api` for core Jellyfin requests:
  `getLibraryApi` for items/latest/resume, `getShowApi` for seasons/episodes,
  `getUserDataApi` for watched/favorite state, `getSessionApi` for playback reports,
  and `getAuthenticationApi` for sign-in and Quick Connect.
- Direct HTTP is reserved for endpoints outside the SDK: Streamyfin and
  intro-skipper plugins, Web's static configuration, configurable custom sections,
  and external services (Seerr, StreamyStats, OpenSubtitles, Wikidata).
  One SDK endpoint is the exception: Auto quality's speed test
  (`utils/jellyfin/bitrateTest.ts`) times the body of `/Playback/BitrateTest` as it
  streams in, through expo/fetch, which Axios cannot; it sends the same headers.
  The SDK itself uses Axios; keep its custom-header transport and error handling.
  Plugin requests use the explicitly named `pluginGet` / `pluginPost` /
  `pluginPut` / `pluginDelete` extensions, not generic `Api.get` / `post` /
  `put` / `delete`.
- Native images, players and downloads need URLs rather than response bodies.
  Use SDK URL helpers where available, retaining server-supplied streaming URLs
  and protocol-specific playback parameters. Item images are the exception: they
  come from `getItemImageUrl`, never `getImageApi` or a hand-built `/Images/` path.

**Navigation**
- File based routing under `app/`.
- Tab groups: `(home)`, `(search)`, `(libraries)`, `(more)`, `(tv-favorites)`,
  `(tv-watchlists)`, `(tv-settings)`. The phone bar shows Home, Search, Library and
  More, a menu for what it has no room for: favorites, watchlists, custom links,
  sessions and settings. The user may put one of favorites and watchlists in the bar
  as well (`phoneTabs`, `utils/phoneTabs.ts`), through the TV groups below; one, since a
  second sent More into iOS's own overflow tab; the web header shows both. Downloads stay a button in Home's header. The TV bar has room
  for every section, so favorites, watchlists and settings stay tabs there, in the
  `(tv-*)` groups, and More is hidden (`utils/tvTabs.ts`). Routes shared by several
  tabs live in the combined group
  `(home,libraries,search,more,tv-favorites,tv-watchlists)`. No tab group may sort
  before `(home)`, see `shared-route-from-outside-tabs-lands-in-first-group`.
- **IMPORTANT**: use `useAppRouter` from `@/hooks/useAppRouter`, never `useRouter` or the
  static `router` from `expo-router`. The wrapper preserves offline mode across
  navigation.

  ```typescript
  // Correct
  import useRouter from "@/hooks/useAppRouter";
  const router = useRouter();

  // Never
  import { useRouter } from "expo-router";
  ```

**Offline mode**
- Wrap pages that serve downloaded content in `OfflineModeProvider` from
  `@/providers/OfflineModeProvider`.
- `useOfflineMode()` reports whether the current context is offline.
- `useAppRouter` injects `offline=true` when navigating inside an offline context.

**Provider stack** (`app/_layout.tsx`, outermost first). The order is load bearing: each
provider below depends on the ones above it.

```text
PersistQueryClientProvider
  JellyfinProvider          auth, api
    InactivityProvider
      WifiSsidProvider
        ServerUrlProvider
          NetworkStatusProvider
            PlaySettingsProvider
              LogProvider
                WebSocketProvider
                  SyncPlayProvider          group playback, needs the socket
                    DownloadProvider
                      NativePlayerProvider
                        MusicPlayerProvider
                          AudiobookPlayerProvider   shares the track player with music
                            GlobalModalProvider
                              BottomSheetModalProvider
                                IntroSheetProvider
                                  ThemeProvider
```

`JotaiProvider` and `ActionSheetProvider` wrap the tree higher up, at the root layout.

**Native modules** in `modules/`: `mpv-player` (the native player and the Cast support, iOS and Android;
on Apple the native chrome decodes with AetherEngine, `FallbackPlayerEngine` handing an item it cannot
play to mpv, which the JS hears as `onEngineFallback` and reports to Sentry),
`exoplayer-player`, `background-downloader`, `book-pages` (PDF pages as images and RAR/7z comics unpacked for the book reader), `hero-carousel`, `notification-settings-link`
(the iOS Settings link to the Notifications screen), `system-volume`, `top-shelf-cache`,
`tv-recommendations`, `tv-search`, `tv-user-profile`, `wifi-ssid`.

**Path aliases**: `@/` maps to the repo root.

```typescript
import { useSettings } from "@/utils/atoms/settings";
import { apiAtom } from "@/utils/atoms/api";
```

## Coding standards

- TypeScript everywhere. The only exceptions are the config files whose loaders cannot
  parse TypeScript: `babel.config.js`, `fingerprint.config.js`, `jest.perf.config.js`, `metro.config.js`,
  `react-native.config.js`, `tailwind.config.js`.
- Functional components with hooks.
- Biome formatting: two space indent, semicolons, LF endings.
- Reuse the existing atoms, hooks and utilities before adding new ones.
- Comments explain why, not what. Reach for one at a hook, an early return, or a
  non obvious decision, and leave the obvious lines alone.
- Shared or tunable values go to `constants/`. See
  [docs/conventions/constants.md](docs/conventions/constants.md).
- Behaviour changes come with tests. A bug fix starts with a test that fails on the
  reported behaviour. See [docs/conventions/testing.md](docs/conventions/testing.md).
- **Translations**: add keys to `translations/en.json` only. Every other catalogue is
  generated by Crowdin and hand edits are overwritten. Check for an existing key first,
  and keep one key per whole sentence instead of assembling sentences from fragments.
- **Server images**: for images hosted by Jellyfin or Seerr, import `Image` from
  `@/components/common/ServerImage` rather than `expo-image`, so the user's custom proxy
  auth headers are attached. Bundled assets and data URIs can use `expo-image` directly.
  See [docs/custom-headers.md](docs/custom-headers.md). Build the URL with
  `getItemImageUrl`, see [docs/conventions/images.md](docs/conventions/images.md).
- Conventional Commits for commits and PR titles: `feat(scope):`, `fix(scope):`,
  `chore(scope):`. CI validates the PR title.

## Platform notes

- Platform checks: `Platform.isTV`, `Platform.OS === "android" | "ios" | "web"`.
- `@expo/ui`'s SwiftUI views load only where `hasSwiftUI` (`utils/swiftUI.ts`) holds:
  iPhone, iPad and the Mac, never tvOS or web, where loading them crashes the route tree.
- In the browser, react-native-web's `Alert.alert` does nothing: `utils/webAlert.ts`
  routes it to `WebAlertHost`. Action sheets and `PlatformDropdown` open a
  `PopoverMenu` at the button or the right click there; `HoverTouchable` takes the
  mouse's hover and right click; swipe actions show inline. Esc goes back and `/`
  opens the search (`hooks/useDesktopShortcuts.ts`); a horizontal row shows arrows
  under the mouse (`utils/webRowArrows.ts`).
- On web, every bottom sheet opens as a dialog in the middle of the window:
  `packages/web/bottom-sheet.tsx` stands in for `@gorhom/bottom-sheet` there. An export
  of the package the app starts to use needs one there too.
  The iPad takes the same dialogs through `packages/ipad/bottom-sheet.tsx`, which
  passes the iPhone the real sheets.
- On web and on an iPad, a window at least 800 wide hides the tab bar and `AppSidebar`
  (`components/navigation/AppSidebar.tsx`, `hooks/useAppSidebar.ts`) stands in its
  place: the tabs, every library and the More menu in one list. The Libraries and More
  frames draw no menu of their own; the settings keep their categories
  (`components/common/WebSidebar.tsx`). A page added to More gets an entry there, and its
  place in `utils/moreSidebar.ts`. Put away (☰), the page takes the whole
  window and a ☰ comes back in the header's leading corner where a screen offers it
  (`useSidebarToggleSpot`, none where a back button stands); Home has it in its group.
  On web the ☰ is always there, and a search beside it
  (`components/navigation/WebSearchButton.tsx`), the header moving aside for both. On a
  touch screen a swipe from the left edge brings it out on those same pages, and one to the left
  takes it away (`AppSidebarFrame`, `useSidebarSwipeSpot` for a page with its own ☰).
  The music and audiobook players there take the browser's wide layout
  (`useWideAudioPlayer`, `components/music/WebAudioPlayer.tsx`) and fill the screen,
  with the device's volume in the bar (`DeviceVolumeControl`).
- Beside that sidebar `useWindowDimensions()` answers the page's width on web
  (`utils/desktop/paneWindow.ts`), so pages need nothing of their own; what asks for the
  whole window takes `useFullWindowWidth()`. On an iPad it stays the window's: a page
  there sizes by `useSidebarPane()` or `usePaneWidth()`.
- The accent is white (`constants/accentPalette.json`): text on it takes `Colors.onPrimary`,
  and an icon lit in it looks as it does unlit. On web a header icon that is on or has news
  gets a `HeaderDot`.
- On web, SyncPlay plays in the player screen (`hooks/useWebSyncPlayPlayer.ts`), not in
  a native player; see `utils/syncplay/README.md`.
- On web, the player's buttons stand in one bar under the timeline
  (`components/video-player/controls/WebControlBar.tsx`), not over the picture, and the
  header keeps only the way out: a control added to the player goes in both. The volume
  there is the player's own (`utils/atoms/webPlayerVolume.ts`), a page cannot set the
  system's.
- On web, a window at least 800 wide shows the music and audiobook players in two columns
  (`components/music/WebAudioPlayer.tsx`), their controls in one bar at the bottom;
  a control added to a player goes in both layouts. Music and books take the same
  volume as the video player there (`packages/web/react-native-track-player.ts`).
- On web, the pages under the open player keep the size they had when it opened
  (`holdPagesBehind.ts`, `utils/desktop/heldWindow.ts`): rendering them again held up
  full screen for seconds. `metro.config.js` swaps react-native-web's
  `useWindowDimensions` for it.
- On web, `MpvPlayerView.web.tsx` plays through a `WebPlayerEngine`
  (`modules/mpv-player/src/web/`): the browser's `<video>`, or mpv in the desktop app,
  which `isTauri()` (`utils/desktop/tauri.ts`) tells apart. The device profile follows:
  the browser's codecs in a tab, mpv's in the desktop app (`utils/profiles/browser.ts`).
  mpv draws under the WebView, so the player screen punches a hole through the page
  (`punchThrough.ts`).
- TV builds use the `:tv` script suffix.
- Some features are off on TV, notifications and Chromecast among them.
- The rest of the TV rules, covering focus, modals, typography and lists, live in
  [docs/conventions/tv.md](docs/conventions/tv.md). Read it before touching TV code.
