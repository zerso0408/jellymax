# Windows-App (Tauri + libmpv) und Web-Oberfläche

Plan, noch nicht begonnen. Ziel: eine echte Windows-App mit Hardware-Decoding, die aussieht
und sich bedient wie JellyMax auf dem Mac, und als Nebenprodukt eine Web-Version.

## Ausgangslage

Machbarkeitstest vom 2026-12-20 (Wegwerf-Worktree, nichts davon ist im Repo):

- `react-native-web` und `react-dom` dazu, `bun expo export --platform web` baut ohne
  Fehler; Metro findet nur `react-native-track-player` (kein Web-Einstieg) und
  `expo-updates` nicht.
- Mit Platzhaltern für die nativen Module laufen im Browser: Server verbinden (CORS gegen
  `demo.jellyfin.org` geht), Anmelden, Startseite, Bibliothek, Suche, Filmseite, Tab-Leiste,
  gespeicherte Server.
- Nur zwei Stellen im App-Code stürzten ab: `Appearance.setColorScheme` in
  `app/_layout.tsx` und `Image.resolveAssetSource` in `hooks/useSeerr.ts`.
- Kaputt bzw. leer: Abspielen (nativer Player), NativeWind-Klassen (Login, Buttons der
  Detailseite ungestylt), die `@expo/ui`-Ansichten, das Suchfeld in der nativen Kopfleiste,
  `expo-notifications`, Cast, Downloads, Musik.

Die Player-Grenze ist schon sauber: `providers/NativePlayerProvider.tsx` spricht den Player
nur über `modules/mpv-player/src/NativePlayerPresentation.ts` an
(`presentNativePlayer(config)`, `loadNativePlayerStream`, `nativePlayerSeekTo` …, Events aus
`NativePlayerEvents`). Auf iPhone, iPad und Mac ist der Player ein präsentierter nativer
Bildschirm mit eigener Steuerung (`native-player-ignores-js-controls`). Windows bekommt
dieselbe Schnittstelle, nur mit einer anderen Implementierung dahinter.

## Architektur

```text
Tauri-Fenster (transparent)
├─ unten: libmpv rendert ins Fenster          tauri-plugin-libmpv, vo=gpu-next, d3d11,
│                                              hwdec=auto-safe (d3d11va / NVDEC)
└─ oben:  WebView2 mit dem Expo-Web-Build      html/body transparent, solange der Player läuft
          (gebündelt, kein Remote-Laden)
          ├─ App-Oberfläche (dieselben Screens wie iOS/Android)
          └─ Player-Steuerung in React, nach dem Vorbild der Mac-Steuerung
```

- **Eine Codebasis:** Die Oberfläche ist der Web-Build dieses Repos. Windows-spezifisches
  liegt in `*.web.ts`-Dateien plus einer Weiche `isTauri()` (`window.__TAURI_INTERNALS__`).
- **Player:** `NativePlayerPresentation.web.ts` implementiert dieselben Exporte. In Tauri
  gehen sie über `tauri-plugin-libmpv` an mpv; im reinen Browser später optional an
  `<video>` + hls.js (Server transkodiert dann).
- **Rust-Teil klein halten:** mpv-Steuerung über das Plugin, dazu Medientasten (SMTC),
  Dateisystem für Downloads, Updater. Keine App-Logik in Rust.

## Phasen

### 0. Spikes (zuerst, entscheiden über den Rest)

1. **mpv unter der WebView.** Minimale Tauri-App mit `tauri-plugin-libmpv`: transparentes
   Fenster, mpv darunter, ein HTML-Overlay darüber. Prüfen: Hardware-Decoding aktiv
   (`hwdec-current`), 4K HEVC 10 Bit und ein DV/HDR-Remux ruckelfrei, Fenster
   vergrößern/Vollbild ohne Flackern, Overlay bleibt anklickbar, Klick-Durchlass auf das
   Video. HDR-Ausgabe unter Windows mit `docs/research/hdr-mpv.md` abgleichen.
   Fallback, falls das Überlagern nicht sauber ist: zwei Fenster (mpv-Fenster als Owner,
   transparentes WebView-Fenster darüber, Position synchron).
   **Stand 2026-12-21:** Probebau im Worktree `../jellymax-desktop`, Branch
   `spike/tauri-desktop`, Ordner `tauri/` (Prüfliste in dessen README; `desktop/` schließt die `.gitignore` aus). Baut auf macOS
   (Tauri 2.13, `tauri-plugin-libmpv` 0.3.2); ein Workflow baut die Windows-Version in der
   CI. Das Plugin bettet mpv über `--wid` ein (HWND unter Windows, NSView unter macOS);
   laut Doku ist nur Windows getestet. Auf Windows geprüft ist noch nichts.
2. **NativeWind im Web. Erledigt (2026-12-21), kein Umstieg auf v4 nötig.** NativeWind
   2.0.11 übersetzt `className` per Babel auf jeder Plattform. Zur Laufzeit wählt es im Web
   aber die CSS-Ausgabe, sobald `StyleSheet.create` Objekte statt Zahlen liefert (aktuelles
   react-native-web), und erwartet dann eine vorgebaute Tailwind-CSS-Datei; ohne sie bleibt
   alles ungestylt. Ein Aufruf vor dem Router genügt:
   `NativeWindStyleSheet.setOutput({ default: "native" })` (eigene Datei, als erster Import
   in `index.ts`). Danach sehen Startseite und Filmseite aus wie in der App. Offen: die
   runden Aktions-Icons der Filmseite (Trailer, Favorit, Gesehen, Download) bleiben leer.

### 1. Web-Fundament (im Hauptrepo, ändert nichts an iOS/Android)

- `react-native-web`, `react-dom` als Abhängigkeiten; `bun run web` und `bun run build:web`.
- Die zwei Abstürze beheben (`Platform.OS !== "web"` bzw. Fallback für `resolveAssetSource`).
- `*.web.ts`-Varianten bzw. Weichen für: `react-native-track-player`, `expo-notifications`,
  `expo-updates`, `StreamyfinCast` (im Web ausblenden), `BackgroundDownloader` (erst
  ausblenden, Phase 5 ersetzt), `wifi-ssid`, `system-volume`, `book-pages`, die TV-Module.
- Die sieben `@expo/ui`-Stellen bekommen Web-Varianten: `PlatformDropdown`,
  `FixedOrderMenu`, `MediaSourceButton`, `LibraryModeSwitch`, `SearchSortMenu`,
  `SearchTabButtons`, `AudiobookPlayerTabs`.
- Suchfeld: die Kopfleisten-Suche (`headerSearchBarOptions`) gibt es im Web nicht, also ein
  eigenes Eingabefeld im Header.
- Prüfen: MMKV 4 im Web (localStorage), React-Query-Persistenz, Bottom Sheets, Reanimated.
- CI: Web-Build als zusätzlicher Job, damit er nicht wieder bricht.

**Stand (Branch `feat/web`):** erledigt. Login, Startseite, Suche (mit eigenem Feld und
Sortiermenü), Bibliothek, Detailseiten, Einstellungen und Musik laufen im Browser, im
Dev-Server wie im statischen Export (`dist-web/`), ohne Konsolenfehler der App selbst.
Musik spielt über `packages/web/react-native-track-player.ts` (HTML5-Audio plus Media
Session); `packages/web/webStandIns.test.ts` hält die Stand-ins an das, was die App
importiert. Downloads, Cast, Push und die lokale Serversuche sind im Web ausgeblendet
(`utils/downloadsSupported.ts`, `Platform.OS`). `@expo/ui` lädt nur noch, wo `hasSwiftUI`
gilt. Die Kopfleisten-Icons zeigen im Web die Material Symbols von Android. `build:web`
läuft in CI mit.

Bekannt und für später:
- Video spielt nicht (Phase 4). `<audio>` kann keine eigenen Proxy-Header senden.
- Bottom Sheets mit eigenem Inhalt (`showModal`, z. B. Filter) erscheinen weiter unten
  wie auf Android; Aktionsmenüs und Auswahllisten sind seit Phase 2 Aufklappmenüs.
- Plugin-Endpunkte, die ein Server nicht hat (Push-Historie, Home-Screen-Sections),
  erscheinen als CORS-Fehler in der Konsole: Jellyfin setzt bei 404 keine CORS-Header. Die
  App behandelt sie wie auf dem Handy als „nicht vorhanden".
- `expo-file-system` warnt im Web; die Aufrufer fangen das ab.

### 2. Mac-Look und Desktop-Bedienung

- Layout wie auf dem Mac: `utils/largeApple.ts` steuert dort Tab-Leiste oben und das
  iPad-Layout. Daraus eine Plattformweiche machen (z. B. `isLargeLayout`), die auch im
  Web bzw. auf Windows gilt. Im Test stand die Tab-Leiste im Web schon oben.
- Fensterbreite statt Gerät: Breakpoints über die bestehende Konvention
  (`docs/conventions/window-dimensions.md`), weil Fenster frei skaliert werden.
- Maus: Hover-Zustände auf Karten und Buttons, Mausrad scrollt horizontale Reihen,
  Rechtsklick öffnet die Kontextmenüs, die auf dem Handy per langem Druck kommen.
- Tastatur: Fokusringe, Tab-Reihenfolge, Kürzel (Leertaste, F, Pfeile, Esc, Strg+F).
- Wischgesten ersetzen, wo es keine Alternative gibt (z. B. „Für Optionen über einen
  Server wischen" auf der Login-Seite → Buttons oder Rechtsklick).
- Schriften und Abstände wie auf dem Mac (SF auf Mac, Segoe UI Variable auf Windows).

**Stand Phase 2 (erledigt, Branch `feat/web`):**

- Menüs: `components/common/PopoverMenu.tsx` mit Host in `app/_layout.tsx`. Aktionsmenüs
  (`hooks/useActionSheet.ts`) und `PlatformDropdown` öffnen im Web ein Aufklappmenü am
  Button bzw. an der Stelle des Rechtsklicks, mit Pfeiltasten, Enter und Esc. Die
  Platzierung (unten oder oben, am Rand gehalten) steht in `utils/popoverPlacement.ts`.
- Dialoge: react-native-webs `Alert.alert` tut nichts; `utils/webAlert.ts` leitet es auf
  `components/common/WebAlert.tsx` um (Warteschlange, Enter für den bevorzugten Knopf,
  nie für „Löschen").
- Maus: `HoverTouchable` vergrößert beim Hover und öffnet per Rechtsklick das Menü der
  Karte. RNWs PressResponder überschreibt ein `onContextMenu`-Prop, daher hängt der
  Listener direkt am DOM-Element. Horizontale Reihen zeigen unter der Maus Pfeile
  (`utils/webRowArrows.ts`); das Mausrad scrollt weiter die Seite, Trackpad und
  Shift+Rad die Reihe.
- Tastatur: Fokusring in der Akzentfarbe nur bei Tastaturbedienung (`utils/webStyles.ts`),
  Esc geht zurück, `/` öffnet die Suche mit Fokus im Feld
  (`hooks/useDesktopShortcuts.ts`). Weil die Such-URL wie die Startseite `/` ist,
  wechselt `/` den Tab per `TabActions.jumpTo` statt per Pfad. Enter meldet an.
- Suche: Das Web nutzt wie iPad/Mac das Suchfeld der Seite (`SearchBarWide`), weil das
  Kopfzeilen-Feld im Web hinter einer Lupe steckt und nicht fokussierbar ist.
- Wischgesten: Server- und Kontoaktionen stehen im Web direkt in der Zeile.
- Breite: Login-Formular höchstens `LOGIN_FORM_MAX_WIDTH` breit, zentriert.
- Offen für später: eine Karte kann nach dem Rechtsklick vergrößert bleiben, weil das Menü das
  `mouseleave` schluckt.

### 3. Tauri-Hülle

- Neuer Ordner `tauri/` mit `src-tauri/`; lädt den gebündelten Web-Build.
- Fenster: Mica-Hintergrund, eigene Titelleiste in der Farbe der App, Vollbild für den
  Player, Größe und Position merken.
- Netzwerk: Jellyfin erlaubt CORS meist, Reverse-Proxys mit eigenen Headern
  (`docs/custom-headers.md`) oft nicht. Dafür HTTP über `tauri-plugin-http` statt
  `fetch` der WebView, eingehängt in den Axios-Transport des SDK.
- Deep Links `jellymax://`, eine Instanz pro Nutzer (`tauri-plugin-single-instance`).
- Updater (`tauri-plugin-updater`) mit signierten Releases.

### 4. Player

- `NativePlayerPresentation.web.ts` (gleiche Exporte, gleiche Events), damit
  `NativePlayerProvider` unverändert bleibt.
- mpv-Optionen aus `NativePlayerStreamConfig` übernehmen wie auf iOS: Start-Position,
  Header, externe Untertitel, Cache/Puffer, Spurwahl über `initialSubtitleMpvId` /
  `initialAudioMpvId`.
- Bekannte Fallen von iOS/Android gleich mitnehmen: `mpv-file-loaded-is-not-playback-start`
  (Laden endet erst mit dem ersten `PLAYBACK_RESTART`) und
  `mpv-view-first-progress-tick-is-zero`.
- Steuerung in React nach dem Mac-Vorbild: Leiste mit Trickplay-Vorschau, Kapitel,
  Segmente überspringen, nächste Folge mit Countdown, Spurmenüs, Untertitelsuche,
  Geschwindigkeit, Lautstärke, Technik-Info. Maus blendet die Leiste ein, Tastatur steuert.
- Wiedergabe-Berichte an Jellyfin laufen schon in JS und funktionieren damit automatisch.
- Direct Play als Standard: das Geräteprofil für Windows beschreibt, was mpv kann (wie
  das iOS-Profil), damit der Server nicht unnötig transkodiert.

### 5. Weitere Funktionen

- Medientasten und Windows-Medienübersicht (SMTC) über die Rust-Crate `souvlaki`.
- Musik und Hörbücher: über mpv (nur Ton) statt `react-native-track-player`.
- Downloads: Rust lädt in den Benutzerordner, Fortschritt per Event; Offline-Modus wie
  auf dem Handy.
- Nicht auf Windows: Chromecast (Sender gibt es nur im Chrome-Browser), Bild-in-Bild,
  TV-Funktionen, Live Activities, Top Shelf.

### 6. Build und Veröffentlichung

- GitHub Actions auf `windows-latest`: Web-Build, dann `tauri build` → MSI und NSIS.
- libmpv-DLLs mitliefern (`libmpv-2.dll`, `libmpv-wrapper.dll`), Version festschreiben.
- Code-Signierung (z. B. Azure Trusted Signing), sonst warnt SmartScreen.
- Später: winget-Paket, Microsoft Store.

## Stand Phase 3–6 (Branch `feat/web`, nicht committet)

**Was läuft und geprüft ist:**

- **Browser-Player:** `MpvPlayerView.web.tsx` spielt über eine `WebPlayerEngine`
  (`modules/mpv-player/src/web/`). Im Browser ist das ein `<video>`
  (`htmlVideoEngine.ts`): Direct Play, Transkodierung als HLS über hls.js (Safari
  nativ), Untertitel-Dateien als WebVTT-Spuren, Proxy-Header über `xhrSetup` und `fetch`.
  Gegen demo.jellyfin.org geprüft: Direct Play, Fortsetzen an der gespeicherten
  Stelle, Leertaste, Pfeil +30 s.
- **Geräteprofil:** `utils/profiles/browser.ts` fragt den Browser per `canPlayType` /
  `MediaSource` ab (HEVC, VP9, AV1, Dolby-Ton) und bietet sonst H.264-HLS an. In der
  Desktop-App gilt das mpv-Profil wie auf Android, damit der Server nicht unnötig
  transkodiert.
- **Steuerung:** die bestehenden Android-JS-Controls. Die Maus blendet sie ein, nach
  3 s ohne Bewegung verschwinden sie samt Zeiger (`usePointerRevealsControls.ts`).
  Leertaste/K, Pfeile (Sprungzeiten aus den Einstellungen), F für Vollbild,
  Doppelklick für Vollbild, M für stumm (`playerKeys.ts`).
- **Tauri-Hülle** (`tauri/`): ein Fenster mit dem Web-Build. Größe und Position bleiben
  gespeichert, es läuft nur eine Instanz, Deep Links `jellymax://` öffnen ihre Route
  (`utils/desktop/appLinks.ts`), externe Links gehen in den System-Browser
  (`components/desktop/DesktopIntegration.tsx`).
- **mpv in der Desktop-App** (`tauriMpvEngine.ts`): mpv zeichnet unter die durchsichtige
  WebView, die Seite stanzt dafür ein Loch (`punchThrough.ts`). Auf dem Mac
  geprüft: Laden, Fortschritt, Pause/Play, Seek, Technik-Info mit
  `hwdec: videotoolbox` und `vo: gpu-next`, Schließen. mpv bleibt pro Fenster
  bestehen; zwischen zwei Folgen wird nur `stop` gesendet. Das Laden endet erst mit
  dem ersten `playback-restart` (wie auf iOS).
- **Medientasten / Windows-Medienübersicht:** `tauri/src-tauri/src/media_controls.rs`
  nutzt die Rust-Crate `souvlaki` (SMTC auf Windows, Now Playing auf dem Mac). Die
  Seite meldet Titel, Position und Zustand (`desktopMediaControls.ts`) und bekommt die
  Tasten als `media-control`-Events zurück. Im Browser übernimmt das die Media Session
  des `<video>`.
- **Musik und Hörbücher:** laufen in Browser und Desktop-App über den HTML5-Ersatz für
  den Track-Player aus Phase 1 (WebView2 spielt die üblichen Formate). Über mpv laufen
  sie nicht; das brächte nur bei FLAC/Opus in seltenen Containern etwas.
- **CI:** `.github/workflows/desktop.yml` baut auf `windows-latest`: Web-Build,
  libmpv holen (mit SHA-256-Prüfung), `tauri build` → NSIS und MSI, dazu ein
  portabler Ordner (`JellyMax.exe` + `lib/`) als Artefakt.
- **Builds hier:** `cargo build` und `tauri build` (macOS-App, 18,8 MB) laufen,
  `cargo check --target x86_64-pc-windows-msvc` ebenfalls. Rust-Test für die Tasten.

**Entscheidungen:**

- **libmpv-Version:** `tauri/scripts/fetch-libmpv.ts` holt den Wrapper fest in v0.1.1
  und libmpv aus `zhongfly/mpv-winbuild` (LGPL-Build). Dort liegen nur rund 40
  Tages-Releases, ein fester Stand veraltet also; das Skript nimmt den neuesten,
  prüft dessen SHA-256 und schreibt die Version nach `lib/libmpv-version.txt`.
  `MPV_RELEASE=<tag>` legt einen Stand fest.
- **Kein Node-Format:** Der Wrapper des Plugins stürzt bei `track-list` als „node" ab
  (SIGSEGV, ganze App weg); die Spuren werden Feld für Feld gelesen (Learned Fact
  `libmpv-wrapper-node-property-crashes`).
- **Mac zum Entwickeln:** libmpv kommt aus `brew install mpv`; für `bun run desktop`
  muss `tauri/src-tauri/target/debug/lib/libmpv.dylib` auf
  `/opt/homebrew/lib/libmpv.dylib` zeigen (siehe `tauri/README.md`).
  `DYLD_LIBRARY_PATH` hilft nicht.

**Mac:** Die Desktop-App ist nur für Windows gedacht; auf dem Mac gibt es die iPad-App.
Auf dem Mac läuft sie nur zum Entwickeln. Dort öffnet mpv ein eigenes Fenster,
weil mpv sich nur unter Windows, Linux und Android in ein fremdes Fenster einbetten
lässt (`--wid`).

**Offen / nicht geprüft:**

- **Windows selbst** ist nicht getestet, weil es hier keinen Windows-Rechner gibt.
  Der CI-Workflow ist geschrieben, lief aber noch nicht (erst nach Push). Ob der
  Wrapper `libmpv-2.dll` aus `lib/` findet, zeigt erst der erste Lauf.
- **HLS gegen einen echten Server:** Der Demo-Server liefert zu kleine Dateien, um eine
  Transkodierung zu erzwingen; der Pfad ist nur über Unit-Tests abgedeckt.
- **Untertitel-Stil** (Größe, Farbe) und Bild-Untertitel in mpv: die Stil-Methoden sind
  im Web noch leer; mpv zeigt Untertitel mit seinen Standardwerten.
- **Downloads und Offline-Modus** fehlen auf dem Desktop (`utils/downloadsSupported.ts`).
- **Proxy-Header für API-Aufrufe:** Reverse-Proxys ohne CORS brauchen HTTP über
  `tauri-plugin-http` im Axios-Transport. Seerr und Streamystats laufen so
  (`utils/desktop/nativeHttp.ts`), Jellyfin selbst noch über die WebView. mpv sendet die
  Header selbst. Ein Browser-Tab erreicht beide nur über den Dev-Server
  (`scripts/devProxy.ts`), ein fertiger Web-Build gar nicht.
- **Fenster:** Mica, eigene Titelleiste und Updater fehlen noch. Für den Updater
  braucht es signierte Releases (Code-Signatur, z. B. Azure Trusted Signing), sonst
  warnt SmartScreen.

## Reihenfolge und grober Aufwand

| Schritt | Aufwand (grob) | Ergebnis |
| --- | --- | --- |
| 0 Spikes | 2–4 Tage | Entscheidung Overlay-Variante und NativeWind |
| 1 Web-Fundament | 1–2 Wochen | App im Browser ohne Player, gestylt |
| 2 Mac-Look | 1–2 Wochen | Desktop-Bedienung mit Maus und Tastatur |
| 3 Tauri-Hülle | 3–5 Tage | installierbare .exe ohne Player |
| 4 Player | 2–4 Wochen | Wiedergabe mit Hardware-Decoding |
| 5 Weitere Funktionen | je 2–5 Tage | Medientasten, Musik, Downloads |
| 6 Release | 2–3 Tage | signierte Installer aus der CI |

Phase 1 kann als eigener PR auf `main` landen, sobald der Web-Build in der CI grün ist;
sie ändert nichts an den bestehenden Plattformen.

## Offene Fragen

- Web-Version öffentlich anbieten (dann HTML5-Player-Fallback nötig) oder nur als Basis
  für Windows?
- macOS ebenfalls über Tauri (statt Catalyst)? Vorerst nein, Catalyst bleibt.

## Quellen

- [tauri-plugin-libmpv](https://docs.rs/crate/tauri-plugin-libmpv/0.3.2/source/README.md):
  Windows voll getestet, transparentes Fenster und transparentes `html, body` nötig,
  DLLs liegen in `src-tauri/lib`.
- [tauri-plugin-mpv](https://docs.rs/crate/tauri-plugin-mpv/0.5.1/source/README.md):
  Alternative über einen mpv-Prozess per JSON-IPC, braucht installiertes mpv.
- [NativeWind v2 mit Expo](https://nativewind.dev/v2/quick-starts/expo): beschreibt Web nur
  über Webpack; der Test zeigt, dass die Laufzeit-Ausgabe auch mit Metro geht.
