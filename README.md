<h1 align="center">JellyMax</h1>

<h3 align="center">Ein privater Jellyfin-Client für iPhone, iPad, Android, Apple TV und Android TV</h3>

> [!IMPORTANT]
> **JellyMax ist eine private App.** Sie wird für den eigenen Jellyfin-Server und einen kleinen, privaten Nutzerkreis gebaut. Es gibt keine Veröffentlichung im App Store oder bei Google Play, keine öffentlichen Releases und keinen Support. Issues und Pull Requests von außen werden nicht angenommen.

<p align="center">
  <img src="./assets/images/screenshots/01-home.png" width="19%" alt="Startseite mit Hero-Karussell, Weiterschauen und Als Nächstes">
  <img src="./assets/images/screenshots/03-media-details.png" width="19%" alt="Filmseite mit Bewertungen, Fortsetzen-Knopf und Videodetails">
  <img src="./assets/images/screenshots/05-search.png" width="19%" alt="Suche über alle Mediatheken">
  <img src="./assets/images/screenshots/06-request-media.png" width="19%" alt="Seerr-Seite mit Anfrage-Knopf">
  <img src="./assets/images/screenshots/02-library.png" width="19%" alt="Mediatheken des Servers">
</p>

## Herkunft

JellyMax ist ein Fork von [Streamyfin](https://github.com/streamyfin/streamyfin) und steht in keiner Verbindung zum Streamyfin-Projekt oder zu Jellyfin. Der Branch `develop` spiegelt unverändert `develop` von Streamyfin; die eigene Entwicklung läuft auf `main`. Ausgewählte Fehlerbehebungen und Funktionen aus offenen Streamyfin-Pull-Requests werden übernommen, siehe [docs/research/upstream-prs-2026-12.md](./docs/research/upstream-prs-2026-12.md).

Was JellyMax gegenüber Streamyfin ändert, steht in der [Roadmap](./ROADMAP.md).

## Funktionen

- **Wiedergabe mit [mpv](https://mpv.io/)**, sodass der Server deutlich weniger umwandeln muss; auf Android TV wahlweise ExoPlayer.
- **Downloads** zum Offline-Schauen, mit Pause und Fortsetzen und dem automatischen Laden der nächsten Folgen.
- **Intro und Abspann überspringen**, Vorschaubilder beim Spulen (Trickplay).
- **Musik und Hörbücher** auf dem Telefon, auch im Hintergrund.
- **Chromecast**, **SyncPlay** und **Seerr-Anfragen** direkt in der App.
- **Einstellungen folgen dem Konto** auf jedes Gerät; gerätebezogene Einstellungen bleiben auf dem Gerät.
- **Apple TV und Android TV** mit einer Oberfläche für die Fernbedienung, Top Shelf und Launcher-Empfehlungen.
- **Eigene Auth-Header** für Server hinter einem Zugangs-Gateway, siehe [custom auth headers](./docs/custom-headers.md).

JellyMax braucht **Jellyfin 10.10 oder neuer**.

## Entwicklung

Abhängigkeiten und Skripte laufen ausschließlich über [Bun](https://bun.sh), nie über npm, yarn oder npx.

```bash
bun i
bun run prebuild        # Telefon und Tablet
bun run ios             # oder: bun run android
bun run prebuild:tv     # Apple TV und Android TV
bun run ios:tv          # oder: bun run android:tv
bun run test            # Typecheck, Unit-Tests, Lint, Format, i18n
```

Die ausführliche Einrichtung steht im [Setup des Contribution Guides](./CONTRIBUTING.md#setup), die Code-Konventionen in [CLAUDE.md](./CLAUDE.md) und [docs/conventions](./docs/conventions/).

## Danksagung

JellyMax baut vollständig auf der Arbeit von [Fredrik Burmester](https://github.com/fredrikburmester) und allen [Streamyfin-Mitwirkenden](https://github.com/streamyfin/streamyfin/graphs/contributors) auf. Dank auch an das Jellyfin-Team, an [MPVKit](https://github.com/mpvkit/MPVKit), das [Jellyfin TypeScript SDK](https://github.com/jellyfin/jellyfin-sdk-typescript) und [Seerr](https://github.com/seerr-team/seerr).

## Lizenz

JellyMax steht wie Streamyfin unter der [Mozilla Public License 2.0](./LICENSE.txt). Die Lizenz und die Urheberhinweise von Streamyfin bleiben erhalten; Änderungen an MPL-lizenzierten Dateien stehen unter derselben Lizenz.

<p align="center"><sub>JellyMax ist zum Streamen eigener Medien gedacht und enthält selbst keine Medien.</sub></p>
