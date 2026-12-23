# Constants

Values that steer behaviour live in `constants/`, not inline in the component or provider
that happens to use them first.

## The test

A value belongs in `constants/` when either is true:

1. **It is used by more than one file.** Two definitions of one value is two places to
   fix and one silent divergence waiting to happen.
2. **It is policy, not layout detail.** Thresholds, intervals, timeouts, ratios, retry
   counts, storage keys, feature limits: anything a reviewer might want to tune without
   reading the surrounding code.

Everything else may stay next to the code that uses it, but it still gets a name. A bare
`0.85` in a style block is unreadable whether it lives in `constants/` or not.

## Why this rule exists

`PROGRESS_REPORT_INTERVAL` was defined twice, as `10000` in
`app/(auth)/player/direct-player.tsx` and as `10_000` in
`providers/NativePlayerProvider.tsx`. Same policy, two owners. Changing the reporting
cadence meant knowing both existed, and nothing would have failed if only one had moved.

## Where each kind goes

| File | Holds |
| --- | --- |
| `constants/DevProxy.ts` | The path under which the dev server passes a browser tab's requests on to Seerr and Streamystats |
| `constants/Values.ts` | Cross cutting app values with no better home (tab height, carousel height, sheet ratio) |
| `constants/Keyboard.ts` | What the app passes to the keyboard: the start of the id that keeps the toolbar away from an iOS number pad |
| `constants/Colors.ts` | Colour tokens |
| `constants/MediaTypes.ts` | Media type unions |
| `constants/Images.ts` | Server image requests: the detail page logo height, and the pixel caps and steps on what is asked for |
| `constants/LibraryOverview.ts` | A library's overview rows: page size, the cap on rows that cannot page, how many recommendation rows, how long the TV sidebar waits before the preview follows, the web's posters beside its sidebar |
| `constants/TVSizes.ts` | TV poster sizes, gaps, padding, animation timings, how close to the end a growing grid asks for more, where Android TV's top tab bar ends |
| `constants/TVLaunch.ts` | Android TV launch background color, logo dp size and asset path shared by `plugins/withAndroidTVLaunchBackground.ts` and `components/tv/TVLaunchCover.tsx` |
| `constants/TVTypography.ts` | TV type scale and the `useScaledTVTypography` hook |
| `constants/TVSheet.ts` | How TV sheets come in: backdrop fade, slide, and the delays before their cards mount and take focus, and how long a library sheet holds the others back for it |
| `constants/Filters.ts` | The filters on lists of titles: the widths that tell resolutions apart, the rating steps and decades offered, how many of a collection's titles are read for its choices and how many are named in one request, the running times offered, how the HDR films are looked up and how long the answer lasts, how many titles a suggestion draws from, how many picks name a saved filter, and for Seerr's lists the votes a rating needs and which streaming services come first |
| `constants/TVPosterSizes.ts` | TV poster size keys |
| `constants/TVDetailLayout.ts` | A TV detail page's layout shares of the window: the poster beside the header, the overview's widest, the header's lowest, which the loading skeleton reads too |
| `constants/LiveTVGuide.ts` | The phone's Live TV guide: an hour's width, the channel column, and how far before a program's end its pinned title stops |
| `constants/Playback.ts` | Playback policy shared by the JS and native players (progress report cadence, next-episode countdown window, play queue size cap, the sidecar-subtitle fetch budgets), how many minutes the player reads ahead on Apple devices and the memory mpv may use for it, how long a remote repeat or shuffle change waits to be confirmed, how often the stats overlay polls the transcode progress, how long a new native player waits for a closing one, how many times a Live TV stream's close goes out when it gets no answer and the wait between, the query families that show watch progress, and the highest HEVC level the mpv and AetherEngine profiles direct play |
| `constants/Bitrate.ts` | Streaming quality: the keys of Auto and Max and how both travel to the players, the cast receiver's own ceiling, and how Auto is measured (jellyfin-web's speed tests, their sizes and thresholds, the share of the rate kept, the in-network floor, how long a measure is reused and a failed one remembered, when a stream played counts as downloaded, and the choices the Auto settings offer for them), and how Auto adapts during playback (what counts as a stall or a low cache, the grace after a start or a seek, how a step down is sized, when the link is measured again to step back up). The caps themselves, `BITRATES`, are in `constants/Playback.ts` |
| `constants/Logs.ts` | App log storage key and how many entries it keeps |
| `constants/Privacy.ts` | What stands in for a secret in anything the app writes out (log, Sentry) |
| `constants/SettingsSync.ts` | Settings synced with the account: which settings follow the user, which stay with the device, which are secrets or kept elsewhere (`constants/SettingsSync.test.ts` fails on a setting with no side), where on the server they live, how long a change waits before it is sent, and the storage key of what a device last agreed with the server |
| `constants/Series.ts` | The storage key of the season each series was last left on; the stand-in season number of downloaded episodes without one |
| `constants/Music.ts` | Music player policy: the volume normalization modes, their default, and the gain ceiling; how far into a track Previous goes back to its start, on the phone and on a receiver; how close to its end a track the phone finished counts as played to the end; the storage key of the stored tracks index; the Documents folder of downloaded music, kept out of the iCloud backup; how long the library search waits for typing to pause, how many results of each kind it asks for and how many artists it lists |
| `constants/Audiobooks.ts` | Audiobook player policy: the skip, speed and sleep timer choices and their defaults, the sleep fade, how far a resume rewinds after a pause of each length, how close to a part's end its queue ending counts as the end, when previous chapter restarts the one playing, how often progress is saved, when the server's point counts as another device's and how long a pause lasts before a resume asks for it, how many positions saved while a sync runs it sends in turn, the library page size and row length, the fields a library list and a book's detail ask for, how many files of a book one request reads the detail of, the cap on caching the next part, and the storage keys of progress, session, downloads and bookmarks |
| `constants/Books.ts` | Reading policy for e-books and comics: how jellyfin-web stores a reader's place in ticks, how long what a books library holds is trusted, the library page size and row length, how long the reader waits before saving, when a book counts as finished, how many comic pages are prepared ahead, the PDF render width cap, page zoom limits, the EPUB text sizes, what Send to Kindle accepts, the storage folders and keys, the fields a book list asks for |
| `constants/Streamystats.ts` | Streamystats server: how long a watchlists request waits for an answer, and how many times a refresh behind lists already shown is retried |
| `constants/Search.ts` | Library search: results asked for per section, the person types the People section leaves out, a studio page's size |
| `constants/ServerAdmin.ts` | Managing the server: how often its state and tasks are polled, the key of the library scan task, from when a disk counts as nearly full, the activity log's page size, and how large a log file the app opens and how much of it is listed |
| `constants/RemoteControl.ts` | The phone as a remote: how often the devices are asked what they play, how soon after a command, how long a search waits, how many titles it lists |
| `constants/Inactivity.ts` | The TV inactivity sign-out's storage key for the last activity |
| `constants/StillWatching.ts` | The "Still watching?" presets, jellyfin-web 12's episode counts and session minutes |
| `constants/Sentry.ts` | Error reporting policy: which builds report, the per session dedupe cap, the failure storm window |
| `constants/Query.ts` | The app's query client: how many times a failed query is tried again |
| `constants/Jellyfin.ts` | The Jellyfin server itself: the name the app gives itself there, the product name that identifies one in its public system info, how long that info is trusted, the two ways it writes an item id, the bracketed forms it also reads one in, and how long a sign-out lets it take to end the session |
| `constants/Upcoming.ts` | Upcoming episodes: how many are asked per request, on the screen and in the home row |
| `constants/Hover.ts` | The pointer's hover on iPad and Mac: how much cards, wide rows and buttons grow, the spring, the right-click gesture's hold on an unpatched build, and how long a card stays the anchor of the menu opened on it |
| `constants/PopoverMenu.ts` | The menus a mouse opens in the browser (`components/common/PopoverMenu.tsx`): their narrowest and widest, the margin kept from the window's edges, the gap to the button they open from |
| `constants/WebDialog.ts` | How wide a dialog gets in the web build and the desktop app, a question and a phone's bottom sheet |
| `constants/WebHeader.ts` | The top bar of the web build and the desktop app (`utils/webHeader.ts`): its height, the height of the tabs in it, the inset of its buttons, and the width of a scroll bar there |
| `constants/WebPlayer.ts` | The player's control bar in the web build and the desktop app: its icon size, the volume's width, storage key and level after silence, how far the skip buttons stay above it, the size of the episode list over it, the color of intro and credits in the timeline |
| `constants/WebSidebar.ts` | The app's sidebar on a wide iPad, in the web build and the desktop app: its width, slide and storage key, the narrowest window that gets it, the settings' categories beside it and how wide their rows get |
| `constants/WindowChrome.ts` | The desktop app's own window buttons on Windows (`utils/desktop/windowChrome.ts`): their width, the room the three take from the header |
| `constants/RowArrows.ts` | The arrows on a horizontal row under a mouse in the browser (`utils/webRowArrows.ts`): their size, their inset from the row's edge, how far one click moves the row |
| `constants/Login.ts` | The login form's widest, so it stays a form on a tablet, a Mac or a browser window |
| `constants/Hero.ts` | The home hero cards: the largest font scale they follow on a phone, and the window width from which they follow the system's |
| `constants/TVDiscovery.ts` | TV home screen tiles: Top Shelf and Android TV recommendations (play link lookup timeout) |
| `constants/Recommendations.ts` | Similar item rows: how many items a detail page asks the server for, and for which kinds of item |
| `constants/Notifications.ts` | Push notifications: the plugin route a device registers at and is deleted from on sign out |
| `constants/QuickConnect.ts` | Quick Connect: how long a code stays valid, the wait between two polls of it, how long one request may take, and how long the login waits before opening the browser again |
| `constants/QueryPersistence.ts` | The query cache written to disk: which query key families are kept, and how many pages of an infinite query |
| `constants/Cast.ts` | Official Jellyfin Cast receiver: its session client name, the name it gets for a TV whose own name it cannot take, the bitrate cap it is sent when the user picked none and the Auto ceiling of the Chromecast stick, how many receivers the remote quality settings remember, how many items one message hands it, how long a cast waits for the TV to start, how long it may stay idle between two items, how long Continue here waits for its status and for the item lookup, how long a Play waits for a connection, how long a send to a TV that just connected waits for its session, how long a Change waits for the next TV and keeps the TV left as the way back, how many times its channel is tried, the window and waits used to tell a stopped receiver from a live one, the music queue's progress tick, end margin and start failure window, and the marker the output sheet puts a receiver's name at. The load wait, the next item wait, the queue page and the cap have native mirrors (`CastEngineConstants`, `ReceiverProtocol`) that `constants/Cast.test.ts` pins |
| `constants/RemotePlayer.ts` | The remote player's colors: the active color, the CIELAB tones of the background's tint at the top and below, the chroma under which an artwork's color gives the neutral, the neutral itself, and how long a new tint fades in. The accent, the neutral and the fade have native mirrors (`PlayerConstants`, Kotlin and Swift) that `constants/RemotePlayer.test.ts` pins |
| `constants/CastCrew.ts` | Cast and crew on item detail pages: how many actors the TV text line and the TV cast cards show, and how many get a "more movies with" row. |
| `constants/Downloads.ts` | Downloads: sizing units and overhead, sidecar and `.part` naming suffixes, failure toast and card removal timings, offline progress sync storage key and timeout, speed averaging/stall thresholds and sanity cap, ETA smoothing, how many downloads fetch their extras at once, and the "keep next episodes downloaded" counts, free space floor and storage key |

Add a new domain file when a group grows its own identity (playback, downloads,
networking). Do not let `Values.ts` become the place where everything lands.

## Rules

- Import through the alias: `import { TAB_HEIGHT } from "@/constants/Values"`.
- `SCREAMING_SNAKE_CASE` for scalars, `PascalCase` for grouped objects, matching what is
  already there.
- Give the constant a comment when the number encodes a decision. `SHEET_MAX_HEIGHT_RATIO`
  explains why the sheet stops at 0.85, and that sentence is worth more than the value.
- A value used by two modules never has two definitions. If you find one, collapse it as
  part of the change you are already making.
- Platform branches are fine inside a constant (`TAB_HEIGHT` does it) as long as callers
  stay unaware.

## When you touch a file that still has magic literals

Move them as part of that change. This is how the codebase converges without a dedicated
cleanup that nobody schedules.
