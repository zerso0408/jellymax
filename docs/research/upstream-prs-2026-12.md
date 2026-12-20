# Upstream-PRs von Streamyfin: was JellyMax übernimmt

## Dritte Runde: neue Commits, offene Bugs und neue PRs (20./21.12.2026)

Durchgesehen: die 4 neuen Commits auf `upstream/develop` seit `c81cfdd0`, alle 254 offenen
Issues (135 Bugs) und die PRs #2698–#2716. Die PRs bis #2697 sind unten bewertet und wurden
nicht noch einmal geprüft. Jeder Bug, der übernommen wurde, kam mit einem Test, der ihn vorher
zeigte; die Commits tragen `(upstream #N)` im Titel.

### Übernommen

| Upstream | Was | Commit | Anmerkung |
| --- | --- | --- | --- |
| #2705 (Commit) | HLS-Untertitel werden über die Sprache zugeordnet | `a1a0f195a` | Cherry-Pick ohne Konflikte |
| #2685 (Issue) | „Immer“ und „Smart“ nehmen ohne Sprachtreffer eine volle Spur statt der ersten Forced-Spur | `960ca3999` | eigener Fix, upstream noch offen |
| #2686 (Issue) | Versionswechsel auf der TV-Titelseite wählt die Spuren nach den Regeln der Seite | `b6fb91b1c` | eigener Fix, `getVersionTrackDefaults` |
| #2525 (Issue) | „Alle löschen“ in der Serverliste entfernt Zugangsdaten, Seerr-Passwörter und Sitzungen | `a31cbad7b` | Teil 1 (Seerr-Passwort) und 2 (späte 401 nach dem Abmelden: `leftTokensRef` in `logoutMutation`, Spec „keeps the next account signed in when the session signed out of answers 401“) waren schon behoben. Teil 4 bleibt bewusst: Die Sitzung, die Seerr auf Jellyfin öffnet, gehört Seerr. Es meldet sich pro Nutzer immer mit demselben Gerät an (`BOT_seerr_<Name>`), die Sitzung häuft sich also nicht, und Seerr braucht ihren Token für den Nutzer. Die App könnte sie nur mit Admin-Rechten beenden |
| #1407 (Issue) | Downloads, Trickplay, Bücher und Musik raus aus dem iCloud-Backup | `9857cec4f` | nativ bei jedem fertigen Download und als Durchlauf beim Start. Neue Swift-Datei, braucht `pod install`. Ein neu angelegter Bücher-Ordner wird erst beim nächsten Start ausgenommen |
| #2704 (Issue) | Folgen ohne Staffelnummer („Season Unknown“) öffnen offline, eigene Staffel „Unbekannte Staffel“ | `eb196626b` | `UNKNOWN_SEASON_NUMBER` in `constants/Series.ts` |
| #1306 (Issue) | Beschreibungen in HTML (meist Biografien) zeigen Text statt Tags | `c6e527849` | `plainText` in `utils/textTools.ts`, in `OverviewText` und `TVActorPage` |
| #2412 (Issue) | Pause, Spulen, Tempo und Stumm auf Android nicht mehr auf dem UI-Thread (ANR auf schwachen TV-Geräten) | `0db1563c0` | `MpvTransportQueue`, Learned Fact `mpv-android-transport-off-the-ui-thread` |

#2696 (AirPlay-Text) war schon in der ersten Runde übernommen.

Geprüft: `bun run typecheck`, `bun run check`, `bun run i18n:check`, `bun run test:unit`
(678 Suites), der Swift-Check `scripts/ios/test-backup-exclusion.sh` und
`:mpv-player:testDebugUnitTest` (993 Tests). Gradle läuft auf diesem Mac nur mit
`JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home` und
`ANDROID_HOME=~/Library/Android/sdk`. Nicht auf Geräten geprüft: #1407 (iPhone, iCloud-Backup)
und #2412 (schwaches Android-TV-Gerät mit 10-Bit-HEVC).

### Abwarten

- **#2641** Cast-Fernbedienung Teil 4 von 5 (11 Konflikte in `buildNativePlayerConfig.ts`,
  `NativePlayerProvider.tsx`, `NativePlayerModule.swift`, `CLAUDE.md`): mit Teil 5 zusammen
  übernehmen, sonst lösen wir dieselben Konflikte zweimal. Dazu die Cast- und Audio-Drafts
  #2711–#2716.
- **#2710** Nachrichten aus dem Dashboard auf Handys (2 Konflikte): upstream will Änderungen.
- **#2702** JS-Player auf Android TV rechnet bei ausgeblendeter Steuerung nicht dauernd
  (0 Konflikte): lohnt sich, wartet auf das Review.
- **#2703**, **#2709** Performance (5 bzw. 16 Konflikte mit unserem Umbau).
- **#2699**, **#2700**, **#2701** iOS-Bild-im-Bild und schwarzes Bild nach dem Sperren (#2654):
  nur der mpv-Pfad, auf Apple läuft bei uns meist AetherEngine.
- **#2390** App vergisst Server und Konto: ein Upstream-Entwickler arbeitet daran.
- **#2694** iOS auf Linux signieren: nur GitHub-CI, wir bauen über EAS.

### Bugs, die bei uns stecken und noch offen sind

| Issue | Was | Aufwand |
| --- | --- | --- |
| #2456 | Endloses Laden, wenn das Transcoding auf dem Server scheitert (HLS-Segmente mit 500) | mittel: der native Player hat keine Ladezeit-Grenze, und JS kann seine Fehlerkarte nicht zeigen. Braucht Arbeit in beiden nativen Playern und einen Server mit kaputtem Encoder zum Testen |

#2534 (leere Elternordner in Hörbuch-Bibliotheken) ist bei uns schon gelöst: Auf dem Handy öffnet
eine Hörbuch-Bibliothek die eigenen Hörbuch-Seiten (#2532), die nur Hörbuch-Dateien zu Büchern
gruppieren; eine verschachtelte Bibliothek (Genre/Autor/Reihe/Buch) zeigt nur die Bücher. Eine
gemischte Bibliothek listet Bücher nach Typ. Auf dem TV bleibt die allgemeine Ansicht, dort spielt
die App keine Bücher.

Nicht verfolgt: die Bugs von 2025 (#379, #442, #974 und andere), meist vor dem Player-Umbau
gemeldet und ohne Rückmeldung der Maintainer. #1701 ist mit `pendingDownloads.ts`, #2663 und
#2664 erledigt, #2450 mit #2536, #2607 mit #2633.

### Ideen aus den Issues

- Untertitelsprache je nach Tonsprache (#2287): deutscher Ton ohne Untertitel, englischer mit
  deutschen.
- Schlaf-Timer für Musik und Hörbücher (#2488), getrennte Qualitätsgrenzen für WLAN und
  Mobilfunk (#2012), Extras auf der Titelseite (#1531), „Problem melden“ an Seerr (#1255),
  Top Shelf im Vollbild-Karussell (#2389), Tailscale in der App (#2719, groß).

## Erste und zweite Runde: offene PRs (16.12.2026)

Stand 16.12.2026. Durchgesehen wurden alle 108 offenen PRs auf `streamyfin/streamyfin`.
Unser `develop` war zu dem Zeitpunkt identisch mit `upstream/develop`, die Fork-Arbeit liegt
auf `feat/library-recommended`. Der Branch `chore/upstream-prs` setzt darauf auf.

Jeder PR wurde mit `git merge-tree` probeweise auf `feat/library-recommended` gemergt. Die
übernommenen PRs sind einzelne Squash-Commits mit `(upstream #N)` im Titel. Fällt einer davon
später upstream anders aus, lässt er sich so gezielt zurücknehmen.

## Übernommen (Branch `chore/upstream-prs`)

| PR | Was | Anmerkung |
| --- | --- | --- |
| #2632 | Lautstärke mit kabelgebundenen Kopfhörern auf iOS | upstream approved |
| #2681 | Gerätesprache behält Schrift und Region (zh-Hant, pt-BR, iw) | upstream approved |
| #2668 | Gesperrte Steuerung bleibt bei Pause gesperrt (iOS) | 4 Zeilen |
| #2687 | Seitenverhältnis im ExoPlayer auf Android TV | |
| #2667 | Eingefrorenes Bild nach Hintergrund oder PiP (iOS) | häufiger Bug |
| #2666 | Zeit läuft erst mit dem ersten Bild (iOS/tvOS) | Konflikt in CLAUDE.md gelöst |
| #2684 | Vollständige Untertitelspur statt der als Standard markierten Forced-Spur | trifft deutsche Releases oft |
| #2697 | Play startet schneller, das Item wird nicht erneut geladen | |
| #2663 | Abgebrochene Downloads werden nicht als fertig gespeichert | |
| #2677 | Eingebettete Untertitel eines Originals bleiben wählbar (Download und Stream) | Konflikt in CLAUDE.md gelöst |
| #2678 | Untertitelmenü zeigt nur, was ein Download wirklich enthält | Konflikt im Test gelöst |
| #2610 | Live-TV-Kanalraster auf dem TV seitenweise | |
| #2696 | AirPlay-Zeile sagt, dass nur der Ton übertragen wird | |
| #2633 | Video-Playlists öffnen im Video-Player statt im Musik-Player | mit unserem „Vom Server löschen“ im Schnellmenü zusammengeführt |
| #2536 | Gemischte Bibliotheken zeigen keine Staffeln und Folgen mehr lose | `collapseBoxSetItems` für Filme und die Typ-Map der TV-Übersicht bleiben erhalten |
| #1878 | mpv verbindet sich nach Verbindungsabbruch neu | von Hand portiert, Timeout 30 s statt 10 s (siehe Commit) |
| #2440 | Hauptschalter für alle Player-Gesten | zweite Runde |
| #2441 | Android: nur Audio bei ausgeschaltetem Bildschirm | zweite Runde |
| #2664 | Downloads pausieren und fortsetzen | zweite Runde. Enthielt eine ältere #2663, deren neuere Prüfung bleibt |
| #2275 | Nächste Folgen einer Serie automatisch heruntergeladen halten | zweite Runde. Seite unter „Mehr“, freier Platz über `Paths`, an #2663/#2664 angepasst |

Dazu zwei Test-Fixes: #2697 und #2441 brachten je einen Spec mit, dem das `burnedInLabel` aus #2678 fehlte.

Geprüft: `bun run typecheck`, `bun run check`, `bun run i18n:check`, `bun run test:unit` (579 Suites, 7460 Tests).
Nicht geprüft: Swift und Kotlin sind nicht kompiliert. #2666, #2667, #2668, #2632, #2687, #1878,
#2441 und #2664 ändern nativen Code und brauchen einen Build auf dem Gerät.

## Empfohlen, braucht deine Entscheidung

Größere Features. Jedes davon ist eine Produktentscheidung oder berührt Bildschirme, die wir
gerade umgestalten.

| PR | Was | Warum noch nicht |
| --- | --- | --- |
| #2386 | Download-Sheet: Original oder Transcode, mit Standardwerten | ~1700 Zeilen, vor #2664/#2275 sauber mergebar, jetzt neu prüfen. Überschneidet sich mit #2568, besser #2386. |
| #2583 | Login-Link `…://login?server=…` füllt den Server aus | Lässt sich sauber mergen. Passt zu unserem TV-Setup per QR. Mit dem Schema `jellymax://` testen. |
| #2690 | TV: Fernbedienungsfokus und Zurück in den Login-Sheets, PIN-Ziffernblock | Wichtig für TV. Konflikte mit unseren TV-Profilen und `settings.tv.tsx`. |
| #1957 | Eigene Geräte-ID je Konto, damit mehrere Konten nebeneinander gehen | Relevant für unsere Profile. Alt, große Konflikte, upstream noch umstritten. |
| #2325 | Sortier- und Filteroptionen je Bibliothekstyp | Konflikte mit unserem Bibliotheks-Umbau. Gut für das Handy. |
| #2445 | Trailer aus der Bibliothek, Quelle wählbar | Konflikte mit unseren Serien- und Detailseiten. Design-Frage. |
| #2265 | Musik: Tabs Songs und Ordner | Erst wenn Musik bei uns wieder Thema ist. |
| #2683 | ExoPlayer liest eingebettete Textuntertitel selbst | Nur für ExoPlayer (Android TV ohne nativen Player). Passt nach #2677. |
| #2620 | VoiceOver auf dem Apple TV | Konflikte mit unserer Bibliothek und dem Hero. Lohnt sich später. |

## Abwarten (Upstream ist noch dran)

- **Cast-Remote-Player-Kette** (#2506–#2531, #2558, #2641, #2646, #2648, #2695) und die
  **Audio-Engine** (#2638, #2640, #2642, #2643): mehrteiliges Landing des Maintainers. Sie
  kommt mit dem nächsten Sync von `develop`, einzeln übernommen würde sie zerfallen.
- **Settings-Registry** (#2589–#2600): ebenso eine Kette. Kollidiert mit unseren Settings-Seiten,
  also lieber den fertigen Stand abwarten.
- **#2584** PiP-Fernsteuerung (Draft des Maintainers), **#2675** große Untertitel bei langsamer
  Verbindung (Draft, CI rot), **#2665** externes Display auf iOS (Nische, enthält #2667).
- **Live-TV-Redesign**: #1479 und #2380 konkurrieren, #2381 hängt daran.
- **#2268** Atmos/DTS:X als Spatial Audio: Fremdbibliothek, Änderungen angefordert.
- **#2121 / #2122** Episodenwähler mit Details und Staffeln: Drafts, 300 Commits hinter develop.
- **#2387** MULTi-Audio von AIOStreams: Nische, die Maintainer haben noch Fragen.
- **#2328** Externer Player auf Android: groß, Reassure rot.

## Nicht übernehmen

- **#1476** NV12 erzwingen: würde 10-Bit-HDR durch einen 8-Bit-Filter schicken, 1000 Commits alt.
- **#1484**, **#1766**: in `develop` schon gelöst (`SeerrAutoLogin`, Anfragen für andere nur mit Recht).
- **#1449** Untertitel-Versatz: der native Player hat `sub-delay` inzwischen selbst.
- **#2493**: Doppel von #2664. **#2568**: von #2386 abgedeckt.
- **#2073**, **#2135**: veraltete Drafts. **#2486** (JS-Player entfernen): Breaking-Refactor, Draft.
- **#2171**, **#2324** KefinTweaks-Watchlist: wir nutzen die Seerr-Watchlist.
- **#922** Jellysleep, **#1539** Wake-on-LAN, **#1589** Bildcache leeren, **#1639**, **#1830**,
  **#1907**, **#1992**, **#1436**, **#1301**, **#2624**, **#1486**, **#2130**, **#2680**:
  zu alt, zu speziell oder upstream noch offen. Einzelne davon (Bildcache, Wake-on-LAN) wären als
  eigene Umsetzung einen Blick wert.
- Werkzeuge und Infrastruktur, die mit dem nächsten Sync kommen: #1458 Nix, #1618 Bottom-Sheet-Migration,
  #1656 Maestro, #1909 Electron, #2694 CI, #2424 Crowdin, Renovate (#2612, #2660–#2673).
