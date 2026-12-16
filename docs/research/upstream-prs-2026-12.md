# Upstream-PRs von Streamyfin: was JellyMax übernimmt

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

Dazu ein Test-Fix: #2697 und #2678 zusammen brauchten `burnedInLabel` in einem neuen Spec.

Geprüft: `bun run typecheck`, `bun run check`, `bun run test:unit` (568 Suites, 7297 Tests).
Nicht geprüft: Swift und Kotlin sind nicht kompiliert. #2666, #2667, #2668, #2632, #2687 und
#1878 ändern nativen Code und brauchen einen Build auf dem Gerät.

## Empfohlen, braucht deine Entscheidung

Größere Features. Jedes davon ist eine Produktentscheidung oder berührt Bildschirme, die wir
gerade umgestalten.

| PR | Was | Warum noch nicht |
| --- | --- | --- |
| #2664 | Downloads pausieren und fortsetzen, Verbindungsverlust pausiert statt abzubrechen | Großer Nutzen. Konflikt in `DownloadCard.tsx` (unser Akzent). Ersetzt #2493 (gleiches Feature, älter). |
| #2386 | Download-Sheet: Original oder Transcode, mit Standardwerten | Lässt sich sauber mergen, ~1700 Zeilen. Überschneidet sich mit #2568, nur einen von beiden nehmen, besser #2386. |
| #2440 | Hauptschalter für alle Player-Gesten | Lässt sich sauber mergen, klein. Neue Einstellung. |
| #2441 | Android: nur Audio bei ausgeschaltetem Bildschirm | Lässt sich sauber mergen. Spart Akku bei Video-Podcasts. |
| #2583 | Login-Link `…://login?server=…` füllt den Server aus | Lässt sich sauber mergen. Passt zu unserem TV-Setup per QR. Mit dem Schema `jellymax://` testen. |
| #2275 | Nächste Folgen einer Serie automatisch heruntergeladen halten | Sehr clever, aber ~4000 Zeilen mit Konflikten im Download-Bereich. Nach #2664. |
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
