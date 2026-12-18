# Jellymax Roadmap

Fork von [Streamyfin](https://github.com/streamyfin/streamyfin). Hier steht, was wir ändern wollen, wo im Code es ansetzt und in welcher Reihenfolge.

Stand: 16.12.2026, Basis `upstream/develop` @ `c81cfdd0`.

## Reihenfolge

| # | Phase | Punkte | Warum hier |
| --- | --- | --- | --- |
| 0 | Fundament | 5 Umbenennen + Bundle-ID | Hängt an allem anderen (Push, Keychain, App-Group, Sentry). Später umbenennen heißt alles doppelt machen. |
| 1 | Bestandsaufnahme | 7 Plugins (erledigt, siehe unten), 9 Performance-Messung | Entscheidet, was wir bei 3, 4, 6 selbst bauen oder nur anbinden. Ohne Messung vorher keine Aussage „schneller“ hinterher. |
| 2 | Aussehen | 1 Logo, 2 Design (Handy, TV, iPad: Punkt 13) | Unabhängig von Server und Plugins, gut zum Reinkommen in den Code. |
| 3 | Bibliothek | 8 Plex-artige Bibliotheksseite | Größter sichtbarer Gewinn, nur App-Code, kein Server nötig. |
| 4 | Home | 3 Home pro Nutzer, geräteübergreifend | Baut auf den Zeilen aus Phase 3 auf. |
| 5 | Seerr | 4 Watchlist, 6 Benachrichtigungen | Braucht die Ergebnisse aus Phase 1 und eigene Push-Zugänge aus Phase 0. |
| ∞ | Laufend | 9 Performance | Bei jeder Änderung mitmessen. |

## Wo es weitergeht (Stand 16.12.2026)

**Erledigt:** 5 Umbenennen, 1 Logo, Akzentfarbe Orange, 3 Home über Home Screen Sections mit Editor pro Nutzer, 10 Profile (Handy und TV, Kindermodus, Profil beim Start), TV mit dem Handy einrichten (QR-Code), 2 Design Seite für Seite auf Handy, TV und iPad (Punkt 13), 4 Watchlist mit Seerr, 6 Mitteilungszentrale, 11 Einstellungen pro Nutzer, 12 Serienseite und Schnellmenü.

**Offen aus der letzten Sitzung:**
- ✅ TV-Profile im Apple-TV-Simulator angeschaut: „Profil wechseln“ und „Beim Start“ öffnen und schließen sauber, der Fokus kommt auf die Zeile zurück. Mit nur einem Profil kommt beim Start bewusst keine Auswahl (`utils/startProfile.ts`). Der TV-Metro läuft mit `EXPO_TV=1 bunx expo start --port 8082`, der Handy-Metro auf 8081.
- TV-Einrichtung per Handy auf einem echten iPhone mit Kamera testen (Scan in der App und mit der Kamera-App).
- Lokal ist `ios/` gerade für tvOS gebaut. Für das Handy: `bun run prebuild`, dann `cd ios && LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 pod install`. Für den TV: `bun run prebuild:tv`, dann `pod install` mit `EXPO_TV=1` und demselben Locale.

**Als Nächstes (in dieser Reihenfolge vorgeschlagen):**
1. ✅ 8 Bibliothek wie bei Plex (TV und Handy, Reste siehe Punkt 8).
2. ✅ 2 Design Seite für Seite (Handy): Film, Serie, Folge, Person, Suche, Bibliothek, Startseite, Downloads, Mehr/Einstellungen, Entdecken. Gemergt am 16.12.2026. ✅ TV und iPad/Mac ebenfalls, gemergt am 16.12.2026 (`55e2d275d`, Punkt 13).
3. ✅ 4 Watchlist mit Seerr. ✅ 6 Mitteilungszentrale (Glocke, Liste, Schalter pro Art; braucht `push-notifications` 2.1.0.0 auf dem Server).
4. 9 Performance messen.
5. ✅ Reste vom Umbenennen: Absturzbericht-Texte heißen JellyMax, und der Schalter ist ausgeblendet, solange die Berichte nirgends ankommen (kein eigenes Sentry); Android-Wiedergabe zeigt ohne Titel den App-Namen; Top Shelf und Download-Live-Activity heißen „JellyMax …“. Interne Namen (`StreamyfinCast`, App-Group-Schlüssel, Targets) und der Jellyfin-Clientname bleiben bewusst.
6. ✅ 11 Einstellungen pro Nutzer auf dem Server.
7. Gesammelte Plugin-Änderungen (Tabelle unten): ✅ gebaut am 16.12.2026. HSS 3.0.4.11 und Home Sections Plus 1.4.3.0 sind installiert und geprüft. Offen: `push-notifications` 2.1.0.0 installieren (Ordner nach `plugins/` kopieren, alte Version entfernen, Jellyfin neu starten), dann Mitteilungszentrale und Schalter mit dem echten Server testen.
8. Offene Punkte aus dem TV- und iPad-Design (Punkt 13): TV-Builds für die Sprachsuche neu bauen, langes Drücken und Trailer auf echten Geräten ausprobieren.
9. ✅ Punkt 14 Bücher und Comics: gemergt in `main` (`39fd3b49e`). Braucht einen neuen Dev-Build (neue native Teile). Auf echten Geräten testen, siehe Punkt 14.
10. ✅ Suche: Findet die Bibliothek nichts, zeigt die Suche (Handy und TV) automatisch die Treffer von Seerr zum Anfragen, ohne Wechsel auf „Entdecken“ (`seerrFallback` in `app/(auth)/(tabs)/(search)/index.tsx`, `components/search/TVSearchPage.tsx`). Im Simulator geprüft (Handy).

**Grundregel für den Fork:** Je weniger wir an bestehenden Dateien ändern und je mehr in neuen Dateien passiert, desto leichter lassen sich Updates von Streamyfin übernehmen (`git fetch upstream && git merge upstream/develop`).

---

## 5. App umbenennen und Bundle-ID

Zuerst, weil vieles am Bundle-Identifier hängt.

**Wo:**
- `app.json`: `name` („Streamyfin“), `slug`, `scheme` (`streamyfin`, Deep Links), `ios.bundleIdentifier` und `android.package` (`com.fredrikburmester.streamyfin`).
- `app.json`: `ios.appleTeamId` (`MWD5K362T8`) gehört dem Original-Team. Hier kommt deine eigene Team-ID hin.
- `app.json`: `extra.eas.projectId` und `owner: "streamyfin"` gehören dem EAS-Projekt des Originals. Du brauchst ein eigenes, kostenlos unter expo.dev, mit `bunx eas-cli init`. Für Push-Benachrichtigungen ist das Pflicht (siehe Punkt 6).
- `google-services.json` ist das Firebase-Projekt des Originals, gebraucht für Android-Push. Du brauchst ein eigenes Firebase-Projekt mit deinem Paketnamen.
- `plugins/withTVOSTopShelf.ts` leitet die App-Group aus der Bundle-ID ab. Prüfen, ob nach dem Umbenennen alles stimmt.
- `translations/en.json`: 11 Texte nennen „Streamyfin“. Nur `en.json` ändern; die anderen Sprachen kommen von Crowdin. Für einen Fork lohnt sich eine kurze Überlegung, ob wir eigene Übersetzungen pflegen oder die Texte neutral halten.
- **Sentry (Absturzberichte):** `utils/sentry.ts` schickt Fehler standardmäßig an das Sentry-Projekt von Streamyfin. Setze `EXPO_PUBLIC_SENTRY_DSN` auf ein eigenes Projekt (sentry.io, kostenloser Plan) oder schalte Sentry ab. `constants/Sentry.ts` (`OFFICIAL_APPLICATION_IDS`) **nicht** ändern: Daran erkennt der Code einen Fork.
- Danach `bun run prebuild` (macht `ios/` und `android/` neu) und neu bauen.

**Erledigt** (Branch `chore/rebrand-jellymax`):
- Name **JellyMax**, Slug und Scheme `jellymax`, Bundle-ID und Android-Paket **`com.zerso0408.jellymax`**.
- Die Apple-Team-ID des Originals ist entfernt. Für Builds aufs iPhone wählst du dein Team in Xcode unter *Signing*.
- `googleServicesFile` ist aus `app.json` entfernt, weil die Firebase-Datei des Originals nicht zum neuen Paket passt und Android-Builds abbrechen würden. Android-Push ist damit vorerst aus.
- **Sentry ist aus.** `utils/sentry.ts` meldet bei einer fremden Bundle-ID nichts. `constants/Sentry.test.ts` prüft jetzt, dass das so bleibt.
- Der Name auf dem Login-Bildschirm, in der Kamera- und Standort-Erklärung und in den Texten auf Englisch und Deutsch, die die App meinen, ist geändert. Texte, die das Streamyfin-**Plugin** meinen, bleiben, ebenso die Sentry-Texte.
- **Bewusst unverändert:** Jellyfin-Clientname `"Streamyfin"` (`providers/JellyfinProvider.tsx`, `utils/atoms/api.ts`). Server und Plugins erkennen die App daran. Ändern wir erst, wenn geklärt ist, dass nichts daran hängt.

**Noch offen** (sobald du den bezahlten Apple-Account hast):
- Eigenes **EAS-Projekt** (`bunx eas-cli login`, dann `bunx eas-cli init`). Danach `extra.eas.projectId`, `owner` und `updates.url` in `app.json` und `EXPO_PROJECT_ID` in `constants/Notifications.ts` ersetzen. Bis dahin zeigen sie noch auf das Projekt des Originals; Push-Tokens gibt es ohnehin nur auf echten Geräten.
- Team-ID in `app.json` (`ios.appleTeamId`), APNs-Schlüssel im EAS-Projekt hinterlegen.
- Eigenes Firebase-Projekt für Android-Push, `google-services.json` ersetzen und wieder eintragen.
- Andere Sprachen als Englisch und Deutsch nennen noch „Streamyfin“.

---

## 7. Plugins anschauen

**Schon im Code angebunden** (`app/(auth)/(tabs)/(more)/settings/plugins/`):
- **Streamyfin-Plugin** (`/Streamyfin/...`): zentrale Einstellungen, Home-Abschnitte, Push-Registrierung, „Benachrichtige mich, wenn ein Titel da ist“.
- **Seerr** (früher Jellyseerr): Anfragen, Entdecken.
- **Streamystats**: Empfehlungen und Watchlists.
- ~~**Marlin Search**~~: entfernt. Die Suche läuft über Jellyfins `/Items`, wo das Server-Plugin [jellyfin-plugin-meilisearch](https://github.com/arnesacnussem/jellyfin-plugin-meilisearch) (Jellyfin 12, Suchanbieter) antwortet. Personen (`/Persons`) und Studios (`/Studios`) fragt Jellyfin nicht beim Plugin.
- ~~**KefinTweaks**~~: entfernt. Die App hat ihre eigene Watchlist (Seerr), der Bibliotheksfilter „Watchlist“ ist mit der Einstellung weg.
- Intro-/Abspann-Erkennung über Jellyfins Media Segments.

**Deine Plugins** (Quellcode auf `smb://Max-Cloud._smb._tcp.local/home/GIT/Jellyfin/Plugins`, gemountet unter `/Volumes/home/GIT/Jellyfin/Plugins`). Alle zielen auf **Jellyfin 12.0 / .NET 10**.

| Plugin | Herkunft | Was es tut | Bedeutung für die App |
| --- | --- | --- | --- |
| `jellyfin-plugin-home-sections-main` | Dein Fork von Home Screen Sections (IAmParadox27), Version 3.0.4.3 | Home-Zeilen pro Nutzer (`/ModularHomeViews/UserSettings`, GET/POST), Admin-Standard und sperrbare Zeilen, API für andere Plugins. **„Override Streamyfin Home“** ersetzt die Home-Abschnitte in `/Streamyfin/config` durch die Zeilen des Nutzers, die App lädt jede Zeile von `/HomeScreen/Section/{id}`. | **Kern für Punkt 3.** Serverseitig ist das meiste fertig. |
| `home-sections-plus` | Eigenes Plugin | Zusätzliche HSS-Zeilen: saisonal (Weihnachten, Star Wars Day …), „Zuletzt hinzugefügt in …“ pro Bibliothek, „Zuletzt gesehen“, Streamystats-Empfehlungen | Kommt über HSS automatisch in die App. Ideen und Abfragen auch für Punkt 8. |
| `recently-added-picker` | Eigenes Plugin | „Zuletzt hinzugefügt“ pro ausgewählter Bibliothek | **Ersetzt** durch `home-sections-plus`. Kann weg. |
| `streamystats-sections` | Eigenes Plugin | Streamystats-Empfehlungen als HSS-Zeilen | **Ersetzt** durch `home-sections-plus`. Kann weg. |
| `push-notifications` | Eigenes Plugin, Nachfolger von `next-episode-alerts` (gleiche Plugin-ID) | Push „neue Folge“ an alle, die die Serie verfolgen, wie bei Plex; Push „deine Seerr-Anfrage ist verfügbar“ nur an den Anfragenden; Verlauf 30 Tage. Nutzt die Push-Tokens, die die App beim Streamyfin-Plugin registriert, und schickt über Expo. | **Kern für Punkt 6.** Serverseitig ist das meiste fertig. |
| `next-episode-alerts` | Eigenes Plugin | Vorgänger von `push-notifications` | **Veraltet.** Kann weg. |
| `jellyfin-plugin-server-defaults` | Eigenes Plugin | Serverweite Reihenfolge der Bibliotheken (`OrderedViews`), blendet die Web-Startseiten-Einstellungen aus und leitet auf HSS um | Die Reihenfolge wirkt auch in der App. Nichts zu tun. |
| `jellyfin-plugin-streamyfin` | Offizielles Plugin, Klon von GitHub (Commit `451b8e3`, mit lokalen Änderungen an CI-Dateien) | Einstellungen, Push-Geräte, Benachrichtigungs-Endpunkt | Die App braucht es. Kennt bisher nur `/Streamyfin/config`, noch kein `v1/config/resolved`. |

**Was daraus folgt:**
- Bei Punkt 3 und 6 liegt die meiste Arbeit schon auf dem Server. In der App fehlen vor allem die Oberflächen dafür und die eigenen Push-Zugänge.
- **Risiko:** Der HSS-Filter hängt sich nur an die Aktion `getConfig` (`/Streamyfin/config`). Sobald das Streamyfin-Plugin `v1/config/resolved` anbietet, fragt die App zuerst dort (`utils/pluginSettingsSource.ts`), und der Override greift nicht mehr. Dann muss der Filter auch diese Aktion abdecken.
- Jellyfin 12.0: Die App ist laut README für 10.10+ gebaut. Einmal gezielt gegen deinen 12er-Server testen (Login, Home, Wiedergabe, Downloads).
- Aufräumen: `recently-added-picker`, `streamystats-sections` und `next-episode-alerts` vom Server entfernen, falls sie noch installiert sind.

---

## 9. Performance (zuerst messen, dann dauerhaft im Blick)

**Was es schon gibt:**
- Reassure-Messungen für das Rendern (`*.perf-test.tsx`, `bun run perf`), siehe `docs/conventions/performance.md`.
- Der React-Query-Cache wird auf dem Gerät gespeichert (`constants/QueryPersistence.ts`), deshalb ist der Home-Bildschirm beim Start sofort da.
- Bilder laufen über `getItemImageUrl` mit passender Größe (`docs/conventions/images.md`).

**Plan:**
1. **Ausgangswert auf echtem Gerät, im Release-Build.** Der Debug-Build im Simulator ist deutlich langsamer und taugt nicht als Maßstab. Messen: Kaltstart bis Home, Home → Bibliothek, Scrollen in großer Bibliothek, Start einer Wiedergabe.
   - ✅ Kaltstart gemessen (16.12.2026, iPhone 19,2, Release-Build, angemeldet, Cache gefüllt, 10 Läufe): erstes Bild nach **~120 ms** (Instruments, App Launch), Home mit den wichtigsten Reihen nach **~8,2 s** (Median, 8,0–8,4 s; Wanduhr vom Start bis zur Logzeile `Startup: home ready` aus `components/home/useHomeStartupMark.ts`). Die CPU ist nur die ersten 2–3 s beschäftigt, den Rest wartet die App, vermutlich auf Server-Antworten. Zwischenmarken (`utils/startupMarks.ts`, 10 weitere Läufe, Median seit Start von React Native): Root-Layout 18 ms, Cache wiederhergestellt 62 ms, Home gemountet 100 ms, Bibliotheken 102 ms (aus dem Cache), Reihen bekannt 102 ms (vom Plugin, aus dem Cache). Von den 2 wichtigen Plugin-Reihen liegt **eine** im Cache und ist sofort fertig; die **andere** ist nie im Cache und wartet bei jedem Start ~7,6 s auf den Server. Erst danach dürfen die übrigen Reihen laden (`allHighPriorityLoaded`). Gefunden (5 weitere Läufe, Titel und Status je Reihe im Log): Es ist die Event-Reihe **„🎭 Karneval & Fasching“** (`/HomeScreen/Section/hsp-season-*`, zweite Plugin-Reihe). Ihre Anfrage **schlägt bei jedem Start fehl**; React Query versucht es dreimal mit 1 s, 2 s und 4 s Pause (`shouldRetryQuery`), daher ~7,6 s bis zum endgültigen Fehler. Fehler werden nicht gespeichert, deshalb liegt sie nie im Cache. Event-Reihen sind ohnehin ausgeblendet, solange sie laden (`hideWhileLoading`), halten aber als zweite Reihe trotzdem alle übrigen Reihen auf. Status: **500** (Server-Fehler im Plugin), bei allen 16 Saison-Reihen, siehe „Offene Plugin-Änderungen“. App-Seite behoben: Saison-Reihen zählen nicht mehr zu den ersten zwei wichtigen Reihen (`customSectionPriorities` in `utils/homeScreenSections.ts`), fehlgeschlagene Plugin-Reihen stehen einmal mit Status im Log (`utils/customHomeSection.ts`). Ergebnis (10 Läufe): Home komplett nach **~2,3 s**, wenn die Reihen veraltet sind und neu geladen werden (erster Lauf), und nach **~0,5 s**, wenn sie noch frisch sind (unter 1 Minute). Vorher 8,2 s. Die Regel, dass 400/404 wiederholt werden (`utils/queryRetry.ts`), ist bewusst unverändert. Die Startmarken von React Native (`performance.rnStartupTiming`) liegen auf iOS alle auf demselben Zeitpunkt, teilen den Start also nicht auf; die Zeit seit ihnen (~7,9 s) passt bis auf ~0,3 s zur Wanduhr.
2. **Server:**
   - Reverse Proxy (nginx/Caddy) mit Cache für `/Items/*/Images/*`. Bilder sind die meisten Anfragen.
   - HTTP/2 oder HTTP/3, Kompression für JSON.
   - Jellyfin-Datenbank und Metadaten auf SSD, Hardware-Transcoding an.
   - Gegebenenfalls ein eigener schlanker Endpunkt im Plugin, der eine ganze Bibliotheks- oder Home-Seite in **einer** Anfrage liefert statt in 6–8.
3. **App:** Anfragen pro Bildschirm zählen, Bilder vorladen, Zeilen erst laden, wenn sie in Sicht kommen (Home macht das schon teilweise mit „high priority“-Abschnitten).

---

## 1. Logo ändern

**Wo:**
- `assets/images/`: `icon.png` (allgemein), `icon-ios-liquid-glass.icon` (iOS-App-Icon, eine **Icon-Composer**-Datei aus Xcode, damit neu erstellen), `icon-ios-*.png`, `icon-android-plain.png` / `icon-android-themed.png` (Android, adaptiv und einfarbig), `icon-tvos*.png` und `tv-banner.png` (Apple TV / Android TV), `splash.png`, `tv-launch-logo.png`, `notification.png` (Android-Benachrichtigungssymbol, einfarbig weiß), `streamyfin-client-badge.png`.
- Logo im Login: `components/login/Login.tsx`, `components/login/TVServerSelectionScreen.tsx`.
- Android-Hintergrundfarbe des Icons: `app.json` → `adaptiveIcon.backgroundColor`.

**Erledigt:** Logo „Doppel-Play“: ein großes rotes Play-Dreieck (`#EF4444`), darin ein kleineres orangefarbenes (`#F97316`), getrennt durch eine Fuge, auf `#0B0B0F`. Alle Bilder erzeugt `bun scripts/branding/generate-icons.ts` aus einer einzigen Definition (braucht `brew install librsvg`), dazu die Ebenen des iOS-Glas-Icons (`icon-ios-liquid-glass.icon`). Für eine Änderung an Farbe oder Form passt du das Skript an und lässt es neu laufen, danach `bun run prebuild`.

**Noch offen:**
- `providers/WebSocketProvider.tsx` lädt das Bild für Server-Benachrichtigungen (`streamyfin-client-badge.png`) direkt von Streamyfins GitHub. Wenn dein Fork-Repo öffentlich ist, auf dessen Raw-URL umstellen und das Bild ebenfalls erzeugen.
- Das Glas-Icon einmal in Xcodes Icon Composer öffnen und Licht und Transparenz nach Geschmack einstellen.
- Splash und TV-Startbildschirm behalten ihr fast schwarzes `#010101`.

---

## 2. Design ändern

**Ist-Zustand:** Die Akzentfarbe Lila steht in `constants/Colors.ts` (`primary: "#9334E9"`), ist aber zusätzlich **rund 24-mal direkt als Hex-Wert** und in **rund 50 Dateien als Tailwind-Klasse** (`purple-600`, `purple-400`) eingetragen. `tailwind.config.js` hat kein eigenes Farbschema.

**Schritt 1 erledigt (Branch `feat/design-accent`):** Die Akzentfarbe steht jetzt an **einer** Stelle, in `constants/accentPalette.json` (Skala 50–950). `constants/Colors.ts` (`Accent`, `Colors.primary`, `Colors.primaryLight`) und Tailwind (`accent-*`-Klassen) lesen beide daraus. Alle `purple-*`-Klassen und festen Lila-Werte in der App laufen darüber; die Varianten von `Button` und `Badge` heißen `"accent"`. Die nativen Kopien (Cast-Symbol und SyncPlay im iOS-Player, `PlayerTheme.kt`, Download-Widget) prüft `constants/accentPalette.test.ts`. Seerrs eigene Statusfarben (lila für „verfügbar“ und „Serie“) bleiben bewusst Seerr-Lila.

**Schritt 2 erledigt:** Akzent ist jetzt **Orange** (Tailwind-Orange-Skala, `Colors.primary` = `#ea580c`, das Logo-Orange `#f97316` ist `accent-500`). Rot bleibt allein für gefährliche Aktionen (Löschen, Abmelden), damit man die Knöpfe nicht verwechselt. Andere Farbe später: `constants/accentPalette.json` tauschen, `bun run test:unit constants` zeigt die nativen Stellen, die mitmüssen, dann Metro mit `--clear` neu starten.

**Ursprünglicher Plan:**
1. **Erst zentralisieren, dann umfärben.** Eigene Farben in `tailwind.config.js` anlegen (`accent`, `surface` …), alle `purple-*`-Klassen und Hex-Werte darauf umstellen. Danach ist ein neues Farbschema eine Zeile. Das ist eine mechanische Änderung über viele Dateien, deshalb als eigener PR mit Screenshots vorher/nachher.
2. **Dann das eigentliche Design:** Am besten zuerst ein Entwurf (Mockup) der wichtigsten Bildschirme (Home, Bibliothek, Detailseite, Player), bevor wir Code anfassen.

**Entschieden:** dunkel, Akzent Orange, Seite für Seite gemeinsam umgestaltet; Handy, TV und iPad/Mac siehe Punkt 13. Schalter bleiben auf dem Handy iOS-grün, auf dem TV weiß.

---

## 8. Bibliothek wie bei Plex

**Ist-Zustand:** `app/(auth)/(tabs)/(libraries)/[libraryId].tsx` (1075 Zeilen) zeigt ein Raster mit Filtern und den Tabs `items` / `collections` / `playlists` (`utils/library/libraryTabs.ts`). Für Apple TV / Android TV gibt es eigene Komponenten (`components/library/TV*.tsx`).

**Entschieden (16.12.2026):** Erst TV, das Handy folgt danach. Kein „Empfohlen“-Tab und kein Hero: die Bibliothek beginnt direkt mit Zeilen, eine feste Auswahl, nicht konfigurierbar. Musik, Bücher und gemischte Bibliotheken behalten das Raster.

**✅ Umgesetzt auf `feat/library-recommended`, TV und Handy committet:**
- Tab „Bibliothek“ (`components/library/TVLibraryBrowser.tsx`): links eine Seitenleiste mit den Bibliotheken (Symbol + Name, ganz am linken Rand), rechts die Vorschau der fokussierten Bibliothek. Geht der Fokus nach rechts, klappt die Leiste auf die Symbole zusammen; zurück nach links klappt sie wieder auf. OK auf einer Bibliothek setzt den Fokus in die Vorschau.
- Vorschau (`components/library/TVLibraryOverview.tsx`): oben mittig ein Apple-artiger Umschalter „Übersicht / Alle“ (`components/tv/TVSegmentedControl.tsx`), darunter Name und Anzahl, dann die Zeilen. „Alle“ zeigt das ganze Raster mit Filter und Sortierung direkt in der Vorschau, die Seitenleiste bleibt; „Alle anzeigen“ einer Zeile öffnet es dort mit der Sortierung der Zeile. Dafür nimmt `LibraryPage` in `app/(auth)/(tabs)/(libraries)/[libraryId].tsx` seine Parameter auch als Props. Jeder Weg in die Vorschau (von der Seitenleiste, von der Tab-Leiste, aus der ersten Zeile nach oben) landet auf dem Umschalter. Bibliotheken ohne Übersicht zeigen „Öffnen“ und ein Hintergrundbild und öffnen das Raster weiterhin als eigene Seite.
- Handy (`components/library/LibraryBrowser.tsx`): der Bibliothek-Tab zeigt oben eine waagerechte Leiste mit allen Bibliotheken statt der Kartenliste, darunter den System-Umschalter „Übersicht / Alle“ (`components/library/LibraryModeSwitch.tsx`) und die Zeilen wie auf TV. „Alle“ und „Alle anzeigen“ zeigen das Raster mit Filtern und A–Z-Leiste unter der Leiste (`LibraryPage` nimmt dafür `listHeader`). Musik, Hörbücher und Live TV öffnen wie bisher ihren eigenen Bildschirm; Bibliotheken ohne Übersicht zeigen gleich ihr Raster. Das Menü „Darstellung“ der alten Kartenliste entfällt dort.
- A–Z (`components/tv/TVAlphabetRail.tsx`): senkrechte Buchstabenleiste rechts neben dem Raster, solange es nach Name sortiert ist. Ruht der Fokus kurz auf einem Buchstaben, springt das Raster dorthin; OK springt sofort. Ersetzt den Knopf „Buchstaben“ mit seinem Sheet, auch auf der eigenen Rasterseite.
- „Elemente“ zeigt in Filmbibliotheken nur Filme, keine Sammlungen mehr (`getLibraryTabQuery`, `collapseBoxSetItems: false`); die haben ihren eigenen Tab.
- Zeilen (`utils/library/libraryOverview.ts`): Filme: Weiterschauen, Kürzlich hinzugefügt, Zuletzt erschienen, bis zu 2 × „Weil du … gesehen hast“ (`/Movies/Recommendations`), Bestbewertet, Noch nicht gesehen (zufällig), Sammlungen. Serien: Weiterschauen, Als nächstes, Kürzlich hinzugefügt (Serien nach „zuletzt Inhalt hinzugefügt“), Neueste Folgen, Bestbewertet. Die Filmzeilen zeigen Filme, nie die Sammlungen, auch wenn der Server Filme zu Sammlungen gruppiert (`collapseBoxSetItems: false`). „Alle anzeigen“ öffnet das Raster mit derselben Sortierung.

**Offen:**
- ✅ Zurück-Taste (`TVLibraryBrowser`): aus „Alle“ zurück zur Übersicht (Fokus auf dem Umschalter), aus der Vorschau in die Seitenleiste auf die gezeigte Bibliothek; in der Seitenleiste bleibt Zurück beim Tab. Greift auf **Android TV**. Auf **tvOS** nimmt die native Tab-Leiste die Menü-Taste vorher und holt den Fokus zu sich, wie in jeder tvOS-App (im Simulator geprüft); das lassen wir so. Auf einem Android-TV-Gerät noch ausprobieren.
- ✅ Komponenten-Tests für Seitenleiste und Vorschau (`components/library/TVLibraryBrowser.test.tsx`).
- ✅ `components/library/TVLibraries.tsx` bleibt: Upstream-Datei, Löschen gäbe bei jedem Merge Konflikte; ihr Test läuft weiter.
- ✅ Filme-Bibliothek mit den Zeilen im Simulator angesehen.
- ✅ Genres-Zeile (Handy und TV, Filme und Serien): eine Kachel pro Genre mit dem Collage-Bild des Servers; ein Tipp öffnet „Alle“ mit dem Genre als Filter, gespeichert wie ein Filter aus dem Sheet (`components/library/LibraryGenres.tsx`, `TVLibraryGenres.tsx`, Parameter `genre` an `LibraryPage`). Handy im Simulator geprüft, TV nur in Tests.
- Musik-, Hörbuch- und Buchbibliotheken (Hörbücher, Bücher, Comics, Musik, Manga) bleiben auf TV ausgeblendet, weil TV sie weder abspielen noch öffnen kann. Erst einblenden, wenn Musik oder Hörbücher auf TV abspielbar sind.

--- | --- |
| Weiterschauen (nur diese Bibliothek) | `getItemsApi.getResumeItems` mit `parentId` |
| Nächste Folgen (Serien) | `getTvShowsApi.getNextUp` mit `parentId` |
| Zuletzt hinzugefügt | `getUserLibraryApi.getLatestMedia` mit `parentId` |
| Zuletzt erschienen | Items, sortiert nach `PremiereDate` absteigend |
| Neueste Folgen (Serien) | Episoden, sortiert nach `DateCreated` absteigend |
| Empfehlungen | `/Movies/Recommendations` mit `parentId`, oder Streamystats, wenn vorhanden |
| Genres, Sammlungen | Genre-Kacheln, Sammlungen der Bibliothek |

Die Zeilen-Komponenten vom Home (`components/home/ScrollingCollectionList.tsx`, `InfiniteScrollingCollectionList.tsx`) können wir wiederverwenden. Auf TV muss es dieselben Zeilen geben (siehe `docs/conventions/tv.md`, Fokus-Regeln). Die Zeilen sollten konfigurierbar sein, als Vorbereitung für Punkt 3.

---

## 3. Home pro Nutzer, geräteübergreifend

**Ist-Zustand, schon mehr als man denkt:**
- Die Home-Abschnitte kommen aus `settings.home.sections` (`utils/atoms/settings.ts`, Auswertung in `utils/customHomeSection.ts` und `components/home/Home.tsx`). Typen: `items`, `nextUp`, `latest` und `custom`, also ein **beliebiger Server-Endpunkt**. Damit lassen sich auch die Zeilen eines Home-Screen-Plugins anzeigen.
- Gesetzt werden sie vom **Streamyfin-Plugin** auf dem Server, in drei Stufen: für alle → für Gruppen → für einzelne Nutzer (`utils/pluginSettingsSource.ts`). Das ist genau „Admin legt den Standard fest“.
- **Was fehlt:** Ein Nutzer kann sein Home **in der App** nicht selbst einrichten. Die Stufe „pro Nutzer“ setzt bisher nur der Admin.

**Entschieden (nach Punkt 7):** Wir bauen auf deinem **Home-Screen-Sections-Fork** auf. Der kann schon alles Nötige auf dem Server: Admin-Standard, sperrbare Zeilen, Einstellungen pro Nutzer (geräteübergreifend, weil auf dem Server gespeichert) und „Override Streamyfin Home“, das die Zeilen in die App bringt.

**Entschieden am 16.12.2026:**
- Die App liest die Startseite **direkt** aus Home Screen Sections statt über den „Override Streamyfin Home“-Filter: `GET /HomeScreen/Sections?userId&language` für die Zeilen des Nutzers (mit `ViewMode` hoch/quer, übersetzten Titeln), `GET /HomeScreen/Section/{id}` für den Inhalt. Damit sind auch die englischen Titel („Continue Watching“, „Latest“) erledigt, weil die App `language` mitschickt. Ist das Plugin nicht installiert, bleibt die bisherige Startseite.
- **Reihenfolge pro Nutzer:** Das Plugin speichert pro Nutzer nur an/aus (`EnabledSections`), die Reihenfolge ist admin-weit. Wir erweitern den HSS-Fork um eine eigene Reihenfolge pro Nutzer (`SectionOrder`); ohne Eintrag gilt die Admin-Reihenfolge, gesperrte Zeilen bleiben an ihrem Platz.

**Startseite:** Leere Reihen sind ausgeblendet, ohne Lücke; Event-Reihen erscheinen erst, wenn sie Inhalt haben (kein Platzhalter).

**Schritte:**
1. ✅ App: HSS erkennen und die Startseite daraus bauen (Handy und TV, `hooks/useHomeScreenSections.ts`, `utils/homeScreenSections.ts`). Fallback auf die Reihen des Streamyfin-Plugins, dann die eigene Startseite. Titel kommen jetzt auf Deutsch.
2. ✅ App: Editor „Startseite“ in den Einstellungen (`components/settings/HomeScreenSettings.tsx`): Reihen ein/aus, mit Pfeilen sortieren, „Auf Server-Standard zurücksetzen“. Gesperrte Reihen zeigen ein Schloss statt Schalter, lassen sich aber verschieben. Die saisonalen Reihen von Home Sections Plus (`hsp-season-*`) sind eine Zeile „Events“. Speichert sofort über `/ModularHomeViews/UserSettings`.
3. ✏️ Plugin (HSS-Fork): `SectionOrder` pro Nutzer (`Helpers/UserSectionOrder.cs`, `ModularHomeUserSettings.SectionOrder`, angewendet in `HomeScreenSectionService.CacheSectionsForUser`). Geschrieben, aber **noch nicht gebaut und installiert**; bis dahin speichert der Server die Reihenfolge nicht, Ein/Aus geht schon.
4. Zeilen ohne Bibliotheksobjekte (z. B. Seerr „Entdecken“) bekommen eine eigene Darstellung.

Hinweis: Das Streamyfin-Plugin im Clone ist unverändert (nur Zeilenenden). Was die Startseite heute mit HSS verbindet, ist der `StreamyfinConfigFilter` im HSS-Fork.

---

## 4. Richtige Watchlist, am besten mit Seerr

**✅ Umgesetzt (16.12.2026, noch nicht committet):** Watchlist aus Seerr (`utils/seerr/watchlist.ts`, `hooks/useSeerrWatchlist.ts`), Knopf auf den Detailseiten (`components/watchlists/SeerrWatchlistButton.tsx`, TV `components/tv/TVSeerrWatchlistButton.tsx`), eigene Watchlist-Seite auf Handy und TV (`components/watchlists/SeerrWatchlistPage.tsx`, `TVSeerrWatchlistPage.tsx`). Die Streamystats-Watchlists bleiben als eigene Seite (`components/watchlists/StreamystatsWatchlistsPage.tsx`).

**Ist-Zustand:** Die Watchlists der App kommen aus **Streamystats**, einem externen Dienst (`app/(auth)/(tabs)/(more)/watchlists/`, `components/AddToWatchlist.tsx`). Ohne Streamystats gibt es keine Watchlist. Seerrs Datenmodell kennt schon eine Nutzer-Watchlist: Das Feld `onUserWatchlist` und das Recht `WATCHLIST_VIEW` stehen in `utils/seerr/`.

**Plan:**
1. Prüfen, welche Watchlist-API deine Seerr-Version anbietet (eigene Watchlist pro Nutzer; ab welcher Version).
2. Eine Watchlist-Quelle mit **Seerr** hinter einer gemeinsamen Schnittstelle, damit Streamystats als zweite Quelle möglich bleibt.
3. „Auf die Watchlist“-Knopf auf **jeder** Detailseite, also auch für Titel, die schon in Jellyfin sind. Zuordnung über die TMDB-ID.
4. Watchlist-Seite: was schon verfügbar ist (direkt abspielbar), was angefragt ist, was fehlt (mit „Anfragen“-Knopf).
5. Optional: die Watchlist als Zeile im Home (Punkt 3).

---

## 6. Seerr richtig integrieren, mit Benachrichtigungen

**Ist-Zustand, vieles ist schon da:**
- Push-Benachrichtigungen über das Streamyfin-Plugin: Gerät registrieren (`/Streamyfin/device`), Einstellungen pro Person (`/Streamyfin/v1/notifications/mine`), „sag mir Bescheid, wenn dieser Titel da ist“ (`utils/awaitedTitles.ts`, `components/seerr/AwaitTitleButton.tsx`).
- Die App nutzt **Expo-Push-Tokens** (`hooks/useNotificationRegistration.ts`). Das funktioniert für deinen Fork nur mit **eigenem** EAS-Projekt, eigenem APNs-Schlüssel (bezahlter Apple-Account) und eigenem Firebase-Projekt (siehe Punkt 5).

- Dein Plugin **`push-notifications`** (siehe Punkt 7) erledigt auf dem Server schon „neue Folge einer Serie, die du schaust“ und „deine Seerr-Anfrage ist verfügbar“. Es nutzt dafür dieselben Push-Tokens wie die App, und ein Tipp öffnet die Folge oder den Film.

**Plan:**
1. Nach Phase 0, also mit eigenem EAS-Projekt, eigenem APNs-Schlüssel und eigenem Firebase, prüfen, ob die Nachrichten von `push-notifications` auf dem iPhone ankommen und der Tipp richtig öffnet.
2. Fehlende Ereignisse im Plugin ergänzen: Anfrage genehmigt/abgelehnt, neue Anfragen (für Admins), Titel von der Watchlist verfügbar (Punkt 4).
3. ✅ In der App: **Mitteilungszentrale** (Glocke auf der Startseite, Liste nach Tagen, Tipp öffnet Titel oder Seerr-Seite). ✅ Plugin: Anfrage genehmigt/abgelehnt, neue Anfragen für Admins, Watchlist-Titel verfügbar (siehe Plugin-Tabelle, gebaut als 2.1.0.0, noch nicht installiert). ✅ Einstellungen pro Art („Neue Folgen“, „Deine Anfragen“) sind in der App, über `/PushNotifications/Me` (ebenfalls in 2.1.0.0). Bis zur Installation blendet die App Glocke und Schalter aus.

---

## 10. Profile (z. B. Kinderprofil)

**Entschieden am 16.12.2026:** Ein Profil ist ein **eigener Jellyfin-Benutzer**. Der Server sperrt Inhalte über die Kindersicherung (Altersfreigabe, erlaubte Bibliotheken); Fortschritt, Favoriten und Startseite (Punkt 3) sind pro Profil getrennt.

**Schon da:** gespeicherte Konten pro Server mit Schutz „keiner / PIN / Passwort“ (`utils/secureCredentials.ts`, `AccountsSheet`, `PINEntryModal`), auf dem TV ein Nutzerwechsel (inzwischen durch die TV-Profilauswahl ersetzt).

**Was fehlt:**
1. ✅ Profilauswahl „Wer schaut?“ (Mehr → oberste Zeile): Avatar aus Jellyfin, PIN/Passwort für geschützte Profile, „Profil hinzufügen“, Entfernen per Gedrückthalten. ✅ Auswahl beim App-Start und Avatar-Knopf in der Kopfzeile der Startseite; pro Server wählbar „Profilauswahl zeigen / Zuletzt genutztes / Immer <Profil>“. ✅ TV: eigene Profilauswahl (Karten, PIN/Passwort, Profil hinzufügen), Auswahl beim Start, „Profil wechseln“ und „Beim Start“ in den TV-Einstellungen.
2. ✅ Kindermodus (Handy): keine Einstellungen und damit kein Abmelden, kein Seerr, kein Profil hinzufügen/entfernen; Wechsel nur in Profile mit PIN oder Passwort. Erwachsenenprofile lassen sich in der Profilauswahl schützen. ✅ TV: Einstellungen im Kindermodus gesperrt, mit „Profil wechseln“.
3. ✅ Erkennung ohne Plugin: Kinderprofil = Jellyfin-Nutzer mit maximaler Altersfreigabe, kein Admin.
4. ✅ TV mit dem Handy einrichten: Der erste TV-Bildschirm zeigt einen QR-Code (TV-Adresse im Heimnetz + Einmal-Schlüssel). Handy-App oder Handy-Kamera scannen ihn, die App schickt nur die Serveradresse, der TV antwortet mit einem Quick-Connect-Code, das Handy bestätigt. Konto wird auf dem TV ohne Schutz gespeichert (`utils/tvSetupPairing.ts`, `utils/tvSetupSocket.ts`, `hooks/useTVSetupListener.ts`). Offen: auf einem echten iPhone mit Kamera testen.

---

## 11. Einstellungen pro Nutzer auf dem Server (einmal einstellen, überall gleich)

**Ziel:** Wer sich auf einem neuen Handy, nach einer Neuinstallation oder auf dem TV anmeldet, findet seine Einstellungen schon vor. Passt zu Punkt 10: Ein Profil ist ein Jellyfin-Nutzer, also hängen die Einstellungen am Nutzer und nicht am Gerät.

**Bestandsaufnahme (16.12.2026):**

| Was | Wo gespeichert | Richtung |
| --- | --- | --- |
| Audio-/Untertitelsprache, Untertitelmodus, „Auswahl merken“ | Jellyfin-Benutzerprofil (`hooks/useMediaPreferences.ts`, `SERVER_BACKED_KEYS`) | ✅ App ↔ Server, schon geräteübergreifend |
| Startseiten-Reihen ein/aus (Reihenfolge nach dem HSS-Build) | `/ModularHomeViews/UserSettings` (Punkt 3) | ✅ App ↔ Server |
| Bibliotheksreihenfolge | Plugin Server Defaults → `UserConfiguration.OrderedViews` | nur Server → Nutzer |
| Standardwerte und Sperren des Admins | Streamyfin-Plugin `/Streamyfin/config` (`utils/pluginSettingsSource.ts`) | nur Admin → App |
| **Alles andere** aus `settingsAtom` | ein MMKV-Eintrag `settings` (`utils/storedSettings.ts`) | ❌ nur dieses Gerät |

Backend: Das Streamyfin-Plugin (Klon auf dem Share) kennt nur `GET config` und das Admin-`POST config/yaml`. Es gibt keinen Endpunkt, über den ein Nutzer seine eigenen Werte speichert, und `v1/config/resolved` (Stufen für alle, Gruppen und Nutzer) fehlt in unserem Klon noch. Die TV-Einrichtung per QR-Code überträgt nur die Anmeldung.

**Speicherort (Vorschlag): Jellyfins DisplayPreferences**, `client=streamyfin`, Werte in `CustomPrefs` (`getDisplayPreferencesApi`). Pro Nutzer, ohne Plugin-Build, funktioniert auf jedem Server. `CustomPrefs` ist eine Map von Text zu Text: die synchronisierten Einstellungen als ein JSON-Wert (z. B. Schlüssel `settings.v1`) mit Zeitstempel ablegen. Alternative, falls das zu eng wird: eigener Endpunkt `GET`/`PUT /Streamyfin/v1/user-settings` im Plugin; der käme dann in die Liste der offenen Plugin-Änderungen.

**Entschieden am 16.12.2026:** Speicherort sind die **DisplayPreferences**. Alle vier Gruppen links in der Tabelle gehen mit dem Konto: Überspringen und Wiedergabe, Startseite und Bibliothek, Untertitel-Aussehen (auch wenn TV und Handy oft andere Größen wollen) und die Adressen der Dienste. Rechts bleibt pro Gerät, Schlüssel nie.

**Was synchronisiert wird und was am Gerät bleibt:**

| Synchronisieren (gehört zum Nutzer) | Am Gerät lassen (gehört zum Gerät) |
| --- | --- |
| Sprache `preferedLanguage` | Player-Engine `videoPlayer`, `nativeVideoPlayerTV`, `nativeVideoPlayerAndroidTV`, `mpvVoDriver` |
| Untertitel-Aussehen: `subtitleSize`, `subtitleBackground*`, `subtitleFont`, `subtitleColor`, `subtitleMarginY`, `subtitleAlign*`, `subtitlesOnMute*` | Qualität und Netz: `defaultBitrate`, `autoBitrate*`, `downloadQuality`, `remotePlaybackQuality`, `deviceProfile`, `audioTranscodeMode` |
| Überspringen: `skipIntro`, `skipOutro`, `skipRecap`, `skipCommercial`, `skipPreview`, `forwardSkipTime`, `rewindSkipTime` | Puffer und Cache: `mpvCache*`, `mpvDemuxer*`, `audioLookahead*`, `audioMaxCacheSizeMB`, `audiobookCacheNextPart` |
| Wiedergabe: `autoPlayNextEpisode`, `stillWatchingPreset`, `showResumeDialog`, `confirmBeforeStoppingPlayback`, `defaultPlaybackSpeed`, `playbackSpeedPerMedia`, `playbackSpeedPerShow`, `syncPlayIgnoreWait` | TV-Anzeige: `matchRefreshRate`, `tvTypographyScale`, `tvThemeMusicEnabled` |
| Startseite und Bibliothek: `hiddenLibraries`, `libraryOptions`, `mergeNextUpAndContinueWatching`, `showUpcomingOnHome`, `hiddenHomeHero*`, `useEpisodeImagesForNextUp`, `showHomeTitles`, `showHomeBackdrop`, `showHeroCarousel`, `showSeriesPosterOnEpisode`, `hideWatchlistsTab`, `hideRemoteSessionButton`, `showCustomMenuLinks` | Handy-Gesten und Bildschirm: `enable*Swipe`, `enableHoldToSpeed`, `holdToSpeedRate`, `enablePinchToZoom`, `enableDoubleTapToSeek`, `hideVolumeSlider`, `hideBrightnessSlider`, `disableHapticFeedback`, `defaultVideoOrientation`, `safeAreaInControlsEnabled` |
| Musik und Hörbücher: `musicNormalizationMode`, `preferLocalAudio`, `audiobookSkip*`, `audiobookPlaybackRate`, `audiobookAutoRewind` | Gerätedienste: `showDownloadLiveActivity`, `inactivityTimeout`, `sentryEnabled` |
| Dienste ohne Geheimnis: `searchEngine`, `streamyStatsServerUrl`, `streamyStats*`, `seerrServerUrl`, `autoLoginSeerr`, `usePopularPlugin`, `wikidataAwardsEnabled`, `openSubtitlesEnabled` | **Geheimnisse nie:** `seerrApiKey`, `openSubtitlesApiKey` (DisplayPreferences sind kein sicherer Speicher) |

Schon über das Benutzerprofil synchron und hier nicht doppelt: die `SERVER_BACKED_KEYS`. `home` und `mediaListCollectionIds` kommen vom Plugin bzw. von HSS.

**✅ Umgesetzt** (`2ebc74755`):
- `constants/SettingsSync.ts`: jede Einstellung hat genau eine Seite (synchron, Gerät, Geheimnis, anderswo); `constants/SettingsSync.test.ts` schlägt bei einer neuen Einstellung ohne Seite fehl, auch im Typecheck.
- `utils/settingsSync.ts`: liest und schreibt die DisplayPreferences `settings` / Client `streamyfin`, Eintrag `settings.v1` mit Zeitstempel. Andere CustomPrefs bleiben erhalten, fremde Schlüssel vom Server werden ignoriert.
- `hooks/useSettingsSync.ts` (in `app/_layout.tsx`): synchronisiert bei Anmeldung, Profilwechsel, Rückkehr in die App und 2 s nach einer Änderung. Offline bleibt die Änderung gemerkt und geht beim nächsten Mal raus. Neuerer Zeitstempel gewinnt.
- Neues Gerät: erst holt es die Kontoeinstellungen, vorher gemachte Änderungen zählen nicht (sonst würde ein Offline-Start alles überschreiben). Server leer: dieses Gerät lädt einmal hoch.
- Kinderprofil liest nur. Admin-Sperren gelten weiter, weil die Werte über `updateSettings` laufen.
- Hinweis oben in den Einstellungen (Handy und TV). Im Apple-TV-Simulator geprüft: Hinweis sichtbar, erster Upload gelaufen.
- ✅ Mit zwei Geräten getestet (iPhone- und Apple-TV-Simulator, gleicher Nutzer): „Nicht auf dieses Gerät warten“ am Handy eingeschaltet, am TV nach dem Start übernommen; am TV ausgeschaltet, am Handy beim Zurückholen in den Vordergrund übernommen.
- Offen: Der Hinweis ist nur auf Englisch in `en.json`, die Übersetzung kommt über Crowdin. Feiner wäre ein Hinweis pro Einstellung statt einer für alle.

**Plan (ursprünglich):**
1. Schlüsselliste als Konstante festlegen (`constants/`), mit Test, dass jede Einstellung genau einer Seite zugeordnet ist. Eine neue Einstellung ohne Zuordnung lässt den Test fehlschlagen.
2. Laden: nach Anmeldung und Profilwechsel die DisplayPreferences lesen und über die lokalen Werte legen. Admin-Sperren aus dem Plugin gelten weiter vorrangig (`resolveEffectiveSettings`).
3. Schreiben: Änderungen an synchronisierten Schlüsseln gebündelt (Debounce) zurückschreiben. Offline in eine Warteschlange, beim nächsten Netz senden. Bei Konflikt gewinnt der neuere Zeitstempel.
4. Erste Anmeldung auf einem Server, auf dem noch nichts liegt: die lokalen Werte einmal hochladen, damit nichts verloren geht.
5. Kindermodus: Kinderprofile ändern keine Einstellungen, lesen sie aber; der Admin kann sie für das Kinderkonto in Jellyfin vorgeben.
6. In den Einstellungen ein Hinweis „Wird mit deinem Konto synchronisiert“ bzw. „Nur auf diesem Gerät“.

---

## 12. Serien-Detailseite und Schnellmenü (Handy und TV)

**Gewünscht:** Die Staffelauswahl merkt sich die Staffel, am Anfang und Ende einer Staffel geht es per Pfeil zur vorigen oder nächsten, langes Drücken öffnet überall ein Schnellmenü (gesehen usw.), Admins können dort löschen, mit Extra-Bestätigung.

**Umgesetzt (16.12.2026):**
- Die gewählte Staffel bleibt je Serie gespeichert, auch nach einem Neustart der App (`utils/atoms/seasonMemory.ts`, MMKV-Schlüssel in `constants/Series.ts`). Handy und TV teilen sie.
- Handy: unter der letzten Folge „‹ Staffel 1“ und „Nächste Staffel ›“ (`components/series/SeasonStepButtons.tsx`); nach dem Wechsel scrollt die Seite zur ersten Folge hoch (`components/series/useScrollSectionIntoView.ts`).
- TV: Kachel „Vorherige Staffel“ vor der ersten und „Nächste Staffel“ nach der letzten Folge (`components/series/TVSeasonStepCard.tsx`); der Fokus springt danach auf die erste Folge der neuen Staffel.
- Schnellmenü: „Vom Server löschen“ für Admins auf Handy (Action Sheet) und TV (langes Drücken), mit Bestätigung, die den Titel nennt und sagt, dass es endgültig ist (`hooks/useDeleteItem.ts`). Langes Drücken jetzt auch bei Sammlungen (Handy und TV) und in der Folgenreihe auf der Episodenseite (Handy).

**Offen:**
- Langes Drücken auf TV ließ sich im Simulator nicht auslösen (kein Langdruck per Tastatur), nur in Tests geprüft. Auf dem echten Apple TV / Android TV ausprobieren.
- Löschen wurde im Simulator bewusst nicht ausgeführt (echte Daten), nur in Tests.

---

## 13. Design auf TV und iPad/Mac (Seite für Seite)

Gemergt am 16.12.2026 (`55e2d275d`, Branch `feat/tv-design`). Jede Seite im Simulator gezeigt und nach deinen Wünschen umgesetzt.

**TV:**
- Startseite ohne doppelte „Weiter ansehen“-Reihe, Fokusrahmen in Orange; Suche mit letzten Suchen, Vorschlägen und großem Top-Treffer (Hintergrundbild, Logo, Beschreibung, „Abspielen“ und „Details“); Favoriten mit Hinweis, wo man Herzen setzt.
- Serie: Staffel-Cover mit eigener Seite pro Staffel, leicht grüner Gesehen-Haken überall. Filmseite: Knöpfe mit Namen, Bild- und Tonformat neben der Bewertung, Trailer-Knopf neben „Abspielen“, „Endet um …“ neben der Laufzeit.
- Watchlist als Reihen, Bibliothek mit schmaler, einklappbarer Seitenleiste und fester Kopfzeile; am Ende einer kurzen Reihe geht „nach oben“ zum letzten Titel der Reihe darüber. Fortschrittsbalken als Kapsel im Cover wie auf dem Handy.
- Einstellungen in einer Seitenleiste (Profil, Wiedergabe, Audio, Untertitel, Aussehen, Plugins, Info), Profilkarte oben, Kinderschutz/PIN wie auf dem Handy, Untertitel-Vorschau; neue Einstellung, nach wie vielen Folgen „Schaust du noch?“ kommt.
- „11 Filme“ zählt Filme in Sammlungen mit (`collapseBoxSetItems: false`).

**Handy (iPhone), dabei mitgekommen:** Trailer-Zelle als erste Aktion unter „Abspielen“, 1080p/HDR/Ton als Abzeichen statt „Technische Details“, runde Bilder bei der Besetzung, „Endet um …“ unter dem Titel.

**iPad und Mac** (ab 600 pt kürzester Fensterseite, also auch das Mac-Fenster und ein aufgeklappter Faltbarer; ein schmales Split-View-Fenster und ein gedrehtes iPhone bleiben beim Handy-Layout; `hooks/useLargeWindow.ts`):
- Suche ist ein normaler Tab mit Suchfeld auf der Seite; vorher blendete iOS bei laufender Suche alle anderen Tabs aus (`utils/largeApple.ts`). Top-Treffer groß mit Hintergrundbild und „Abspielen“.
- Startseite: Karussell wie auf dem TV, Karten etwas größer (6 pro Reihe auf 11", 7 auf 13").
- Film- und Folgenseite wie auf dem TV: breites Bild mit Logo links, „Abspielen“ und Aktionen in einer Zeile, ganze Beschreibung, darunter Regie, Studio, Erscheinungsdatum, Originaltitel, Land.
- Serie: Staffel-Cover statt Staffel-Knöpfen, Infos und Besetzung; eigene Staffelseite mit den Folgen als Raster (2 pro Reihe, 3 im Querformat/13").
- Bibliothek bleibt wie auf dem Handy (deine Entscheidung).

**Nachgezogen (16.12.2026, `677292a37`):**
- ✅ „Abspielen“ auf der Serienseite nimmt jetzt die nächste ungesehene Folge nach der zuletzt gesehenen, wie „Als Nächstes“ (vorher die erste ungesehene, also eine früh übersprungene: „S4:E11“ statt „S8:E6“). Handy, iPad und TV (`utils/seriesPlaybackTarget.ts`).
- ✅ iPad-Serienseite: „Abspielen“ kompakt, Aktionen daneben, wie auf der Filmseite.
- ✅ iPad-Folgenseite: „Mehr aus dieser Staffel“ vor Regie und Infos.
- Version 0.57.0. EAS-Build iPhone/iPad (`production`, Build 3) gestartet am 16.12.2026 (https://expo.dev/accounts/maxrubs-team/projects/jellymax/builds/170e6090-f311-40bf-985f-dfe5a2b5dade), Einreichung zu TestFlight geplant, sobald er fertig ist.
- tvOS: `production_tv` nimmt jetzt wie das iPhone die von EAS verwalteten Zugangsdaten (`ad2665646`; die lokale `credentials.json` stammte aus einer Zeit, in der eas-cli keine tvOS-Profile anlegen konnte). Das tvOS-Profil der App hat EAS schon angelegt, die Bundle-ID der Top-Shelf-Erweiterung registriert. Für deren Profil und die App Group will EAS einmal den interaktiven Modus mit Apple-Anmeldung: `bunx eas-cli build --platform ios --profile production_tv --auto-submit` im Terminal, vorhandenes Distribution-Zertifikat wiederverwenden. Danach geht es auch ohne Rückfragen. In App Store Connect muss die App die Plattform tvOS haben, sonst scheitert die Einreichung.

**Offen:**
- TV-Sprachsuche (`textRequest`): kommt mit dem neuen tvOS-Build; im Simulator noch nicht ausprobiert.
- Langes Drücken auf dem TV (das Menü am Top-Treffer gibt es dort nicht mehr) und der Trailer-Knopf (YouTube bzw. lokaler Trailer) nur in Tests geprüft, auf echten Geräten ausprobieren.
- Neue englische Texte (z. B. „Released“, „Country“, „Details“) bis Crowdin übersetzt.
- Der mittige Hinweis bei leeren TV-Favoriten nur in Tests geprüft (dafür müssten alle Favoriten weg).

---

## 14. Bücher und Comics, „An Kindle senden“

Plan und Details: [docs/research/books-and-comics.md](docs/research/books-and-comics.md). Umgesetzt am 16.12.2026 auf `feat/books-comics`:

- Eine `books`-Bibliothek öffnet jetzt eine eigene Seite mit „Weiterlesen“, Filter Bücher/Comics, Suche und Sortierung. Reine Hörbuch-Bibliotheken gehen wie bisher in die Hörbuch-Oberfläche, gemischte haben oben einen Knopf „Hörbücher“.
- Detailseite pro Buch (auch aus Suche, Home, Favoriten): Lesen/Weiterlesen, für offline laden, An Kindle senden, in anderer App öffnen, als gelesen markieren.
- Reader: Comics (CBZ, und CBR/CB7, die eigentlich ZIP sind) und PDF seitenweise mit Zoom und Manga-Leserichtung; EPUB in Seiten pro Kapitel mit Inhaltsverzeichnis, Schriftgröße und Hell/Sepia/Dunkel.
- Lesefortschritt wie jellyfin-web gespeichert, man liest also im Browser und in der App an derselben Stelle weiter.
- „An Kindle senden“ öffnet die Mail-App mit dem Buch im Anhang an die Adresse aus Einstellungen → Bücher.

**Noch zu testen (nur mit Build auf echten Geräten möglich):** PDF-Modul (`modules/book-pages`) auf iOS und Android, EPUB-Seitenumbruch in der WebView (iOS und Android), Mail-Dialog mit Anhang, Teilen an die Kindle-App, großes CBZ (Speicher).

**Später:** echtes RAR (CBR) und MOBI/AZW3 lesen, Webtoon-Scrollmodus.

## 15. Server verwalten (Admin, Handy und iPad)

**Entschieden am 18.12.2026:** eigener Bereich „Server verwalten“ unter Mehr, nur für Admins, nur Handy und iPad (TV bleibt unverändert). Wir bauen ihn Seite für Seite. Plugins und Backups sind nicht dabei.

1. ✅ Übersicht und Aufgaben (`components/server-admin/`, `hooks/useServerAdmin.ts`): Name, Version, erreichbar oder nicht, Hinweis auf nötigen Neustart, aktive Streams, Bibliotheks-Scan und geplante Aufgaben starten/stoppen mit Fortschritt, Belegung je Festplatte (ab Jellyfin 10.11), Neustart und Herunterfahren mit Rückfrage. Im Simulator angesehen; Neustart, Herunterfahren und das Starten von Aufgaben dort bewusst nicht ausgelöst (echter Server). Neustart und Starten/Stoppen von Aufgaben sind in Tests geprüft, Herunterfahren nicht.
2. ✅ Benutzer und Geräte (`ServerUsersPage`, `ServerUserPage`, `ServerNewUserPage`, `ServerDevicesPage`, `hooks/useServerUsers.ts`, `hooks/useServerDevices.ts`): anlegen, sperren, zum Admin machen, löschen, neues Passwort setzen, Bibliothekszugriff, höchste Altersfreigabe, Geräte abmelden. Auf der eigenen Seite fehlen Sperren, Admin-Recht, Passwort und Löschen. Änderungen gehen auf die Rechte, die der Server gerade hat, damit nichts zurückgesetzt wird. Im iPhone-Simulator nur angesehen, Änderungen sind nur in Tests geprüft (echter Server); auf dem iPad noch nicht angesehen.
3. ✅ Protokolle und Metadaten (`ServerActivityPage`, `ServerLogsPage`, `ServerLogPage`, `ItemMetadataPage`, `hooks/useServerLogs.ts`, `hooks/useItemMetadata.ts`): Aktivitätsverlauf, Log-Dateien lesen (neueste Einträge zuerst, höchstens 1.000, Schalter „Nur Warnungen und Fehler“, Dateien über 30 MB werden nicht geöffnet), dazu „Metadaten“ im Schnellmenü eines Titels: aus dem Internet aktualisieren, von Hand bearbeiten, sperren. Nicht dabei: Bilder, Mitwirkende und die Zuordnung zu TMDB und Co. Im iPhone-Simulator nur angesehen, Speichern und Aktualisieren sind nur in Tests geprüft (echter Server); auf dem iPad noch nicht angesehen.

---

## 16. Fernbedienung (Handy steuert den Fernseher)

Unter Mehr → „Fernbedienung“, für alle außer Kinderprofilen. Die Geräte kommen vom Server: die eigenen, mit dem Recht „andere Nutzer fernsteuern“ auch fremde.

- ✅ Handy (`components/remote/`, `hooks/useRemoteSessions.ts`): Geräteliste, was läuft, Pause, Spulen, Vor/Zurück, Stumm, Tonspur, Untertitel, Stopp. Darunter „Weiterschauen“ und eine Suche, ein Tipp startet den Titel auf dem Gerät. Eine Serie startet mit der nächsten Folge. Der Knopf auf der Titelseite war nur für Admins und ist jetzt für alle da.
- ✅ TV (`app/(auth)/player/direct-player.tsx`, `utils/directPlayer/openDirectPlayer.ts`): Der Player von Android TV konnte per Fernsteuerung weder spulen noch die Folge oder Spur wechseln, und ein neuer Titel öffnete einen zweiten Player über dem ersten. Der TV braucht dafür die neue Version.
- Offen: auf echten Geräten testen. Die App auf dem TV muss offen sein, starten kann das Handy sie nicht.

---

## Offene Plugin-Änderungen (werden am Ende gesammelt gebaut)

Entschieden am 16.12.2026: Plugin-Änderungen sammeln wir und baut der Nutzer erst am Ende, damit alles in einem Rutsch auf den Server kommt. Bis dahin muss die App ohne sie funktionieren.

| Plugin | Änderung | Wofür | Stand |
| --- | --- | --- | --- |
| Home Screen Sections (Fork) | `SectionOrder` pro Nutzer (`Helpers/UserSectionOrder.cs`, `ModularHomeUserSettings`, `HomeScreenSectionService`, `ModularHomeViewsController`) | Reihenfolge im Editor „Startseite“ (Punkt 3) | committet am 16.12.2026 (`2efab28`; das seitenweise Laden langer Reihen in der Web-Oberfläche als `87b4879`), gebaut in **3.0.4.8**, installiert am 16.12.2026 |
| `push-notifications` | Neuer Endpunkt `GET`/`POST /PushNotifications/Me` für jeden angemeldeten Nutzer, nur für sich selbst (`Api/MyPushNotificationsController.cs`); `EpisodeOptOutUserIds` und `RequestOptOutUserIds` in der Konfiguration, beachtet in `AlertEvaluator` und `AlertDispatcher` | Schalter „Neue Folgen“ und „Deine Anfragen“ unter Einstellungen › Benachrichtigungen › „Von deinem Server“. Bis zum Bau antwortet der Server 404 und die App blendet die Gruppe aus | gebaut am 16.12.2026 in 2.1.0.0 (siehe nächste Zeile) |
| `push-notifications` | Mitteilungszentrale (Punkt 6): `GET /PushNotifications/Me/History` (nur eigene Einträge, ohne Zustelldetails); der Verlauf speichert die Tap-Daten. Neue Ereignisse: Anfrage genehmigt/abgelehnt und neue Anfrage für Admins (`Requests/SeerrRequestWatcher.cs`, fragt Seerr alle 5 Minuten, merkt sich den Stand in `seerr-requests.json`, beim ersten Lauf wird nur gemerkt), Watchlist-Titel verfügbar (`Requests/WatchlistIndex.cs`, liest die Watchlists wie die App über `discover/watchlist` mit `X-API-User`). Schalter `RequestStatusEnabled`, `AdminNewRequestsEnabled`, `WatchlistEnabled`, `SeerrPollMinutes` auf der Konfigurationsseite; pro Nutzer `NewRequestOptOutUserIds`, `WatchlistOptOutUserIds` | Glocke auf der Startseite, Liste „Mitteilungen“, Schalter „Deine Watchlist“ und „Neue Anfragen“ (nur Admins). Bis zum Bau antwortet der Server 404 und die App blendet Glocke und Schalter aus | gebaut am 16.12.2026: `dist/PushNotifications_2.1.0.0` (und `.zip`), 0 Fehler, 0 Warnungen, noch nicht installiert |
| Home Sections Plus (Event-Reihen) | Alle 16 Saison-Reihen (`/HomeScreen/Section/hsp-season-*`: Karneval, Weihnachten, Halloween …) antworten **500**, auch Weihnachten am 16.12. **Ursache:** HSS ruft die Reihe per Reflection auf, mit `resultsClass.GetMethod("GetResults")` (`PluginInterface.cs`). `SeasonalSection` hat aber zwei öffentliche `GetResults` (die zweite mit Datum, für die Vorschau in `HomeSectionsPlusController.cs:174`), also wirft `GetMethod` eine `AmbiguousMatchException`, und HSS antwortet 500. Die anderen HSP-Reihen haben nur eine `GetResults` und laufen. **Fix in HSP:** die Überladung umbenennen, z. B. `GetResultsForDate(payload, date, ignoreWindow)`, und den Aufruf in der Vorschau anpassen. **Zusätzlich im HSS-Fork:** in `PluginInterface.cs` die Methode mit genau einem Parameter nehmen und eine Ausnahme der Reihe als leere Reihe statt 500 beantworten | Saison-Reihen auf Home (auch Weihnachten fehlt gerade); die App versucht jede fehlgeschlagene Reihe noch dreimal, also 64 vergebliche Anfragen pro Start | behoben und gebaut am 16.12.2026, noch nicht installiert: **Home Sections Plus 1.4.3.0** (`dist/HomeSectionsPlus_1.4.3.0`, `.zip`; Überladung heißt jetzt `GetResultsForDate`; der Ordner ist jetzt ein Git-Repo, Commits `f964601` Ausgangsstand 1.4.2.0 und `8545e92` Fix) und **HSS-Fork 3.0.4.8** (`dist/HomeScreenSections_3.0.4.8`, `.zip`; Commit `9d2a579`: Methode mit einem Parameter, eine fehlerhafte Reihe wird geloggt und leer beantwortet; enthält auch `SectionOrder` und den Upstream-Stand vom 29.11.2026). 3.0.4.6 und 3.0.4.7 in `dist/` sind überholt. Einer der beiden reicht schon, beide zusammen sind sicherer. ✅ **Installiert und geprüft am 16.12.2026** (5 Kaltstarts auf dem iPhone): keine Logzeile „Home section … answered“ mehr, „🎄 Weihnachten“ liefert 18 Filme (u. a. „Kevin – Allein in New York“, „Der Grinch“), Reihen außerhalb der Saison sind leer und bleiben ausgeblendet |
| Home Screen Sections (Fork) | Upstream (`IAmParadox27/jellyfin-plugin-home-sections`, `main`) hat seit unserer Basis 3.0.4.0 neun neue Commits, noch ohne neue Version: Daten-Parameter an Sonarr/Radarr mit invarianter Kultur (`6911dac`, betrifft deutsche Server), Cache verfällt bei geänderten Section-Einstellungen (`87b087e`), `/HomeScreen/Sections` hängt nicht mehr, wenn keine Section aktiv ist (`c74c1b3`), Genre-Section ohne doppelte Genres (`dfcfd56`), Discover-Seiten begrenzt (`a5fd1ac`), Übersetzungen (de, fr, pl, pt-BR). Der Upstream hat den `GetMethod`-Fehler aus `PluginInterface.cs` ebenfalls noch | Fixes übernehmen | ✅ gemergt am 16.12.2026 (`2f42e62`), ohne Konflikte, gebaut in 3.0.4.8. Hinweis: Auf dem Mac `git -c core.autocrlf=true` verwenden; die Arbeitskopie hat Windows-Zeilenenden, ohne die Option zeigt `git status` jede Datei als geändert. Unseren `GetMethod`-Fix könnte man upstream als PR anbieten |
| Home Screen Sections (Fork) | Web-Einstellungsseite (Benutzer → Home): eigene Reihenfolge mit Pfeilen, die Saison-Reihen von Home Sections Plus als eine Zeile „Events“, wie in der App | Reihenfolge auch im Web | gebaut am 16.12.2026 als **3.0.4.9** (`015258a`, `dist/home-screen-sections_3.0.4.9.zip`), lokal mit nachgebautem Server getestet, mit 3.0.4.10 installiert und auf dem Server angesehen (Pfeile und „Events (16)“ da; die Seite liegt unter `#/userpluginsettings.html?pageUrl=/ModularHomeViews/settings`, der Menüpunkt „Startseite“ führte beim Test aber noch auf Jellyfins eigene Seite). Wie in der App schaltet „Events“ beim Speichern alle Saisons gleich, auch wenn vorher nur einige an waren |
| Home Screen Sections (Fork) | „Weiter ansehen / Als Nächstes“ braucht auf dem Server rund 1 s (im Web gemessen am 16.12.2026: „Fortsetzen“ allein ~25 ms, „Als Nächstes“ über 365 Tage ~110 ms, die ganze Reihe ~950 ms; beim App-Start mit den anderen Reihen gleichzeitig ~2,1 s). Rest: die Sortierung fragt pro Serie einzeln nach der zuletzt gesehenen Folge | Eine Abfrage für alle Serien | 3.0.4.10 (`2b9cf91`, eine Abfrage statt einer pro Serie) installiert und gemessen: Reihe ~1050 → ~670 ms (inkl. ~50 ms Netz). Teuer ist der Filter „gesehen“ selbst: jede Episoden-Abfrage mit `IsPlayed` kostet auf diesem Server ~300 ms, sortiert oder nicht. Deshalb **3.0.4.11** (`90263c4`, `dist/home-screen-sections_3.0.4.11.zip`): das Datum „zuletzt gesehen“ pro Nutzer und Serie wird gemerkt und verworfen, sobald der Nutzer etwas abspielt oder markiert (höchstens 1 h). ✅ Installiert und gemessen am 16.12.2026: im Web ~680 ms beim ersten Aufruf, danach ~230–280 ms (inkl. ~50 ms Netz), Reihenfolge unverändert. Auf dem iPhone beim Start mit veralteten Reihen: „Weiter ansehen“ nach ~1,2 s statt ~2,1 s, Home komplett frisch nach ~1,4 s statt ~2,7 s (App-eigene Zeitmarken). Dass die gemerkten Daten nach einem Abspielen verworfen werden, ist nicht getestet |
| `push-notifications` | Zahl am App-Icon: jede Nachricht an Streamyfin trägt `badge` = ungesehene Einträge seit dem letzten Öffnen der Mitteilungsliste, diese mitgezählt, ohne Tests (`NotificationSender`, `NotificationHistory.CountUnseen`); neuer Endpunkt `POST /PushNotifications/Me/History/Seen`, gespeichert pro Nutzer in `seen.json`; README-Abschnitt „Zahl am App-Icon“ | Die Zahl am App-Icon zeigt ungelesene Mitteilungen, wie die Glocke, auch bei geschlossener App. Vorher stand dort die Zahl laufender Wiedergaben (eine Admin-Hintergrundaufgabe der App) und blieb stehen. Ohne das Plugin setzt die App die Zahl nur beim Öffnen; ein altes Plugin antwortet 404 auf „gesehen“, das ignoriert die App | gebaut am 18.12.2026: `dist/PushNotifications_2.2.0.0` (und `push-notifications_2.2.0.0.zip`), 0 Fehler, 0 Warnungen, noch nicht installiert. Enthält alles aus 2.1.0.0. Kein Git-Repo; der Stand vorher liegt nur in `dist/PushNotifications_2.1.0.0` |
| neu (oder `push-notifications`) | „An Kindle senden“ über den Server: ein Endpunkt schickt ein Buch per SMTP an die Kindle-Adresse des Nutzers (SMTP-Daten in der Plugin-Konfiguration) | Senden ohne Mail-Dialog und ohne Mail-Konto auf dem Gerät (Punkt 14). Bis dahin sendet die App über die Mail-App | Idee, noch nicht begonnen |

## Befunde aus dem ersten Test mit dem Server (16.12.2026)

iPhone-18-Pro-Simulator, Jellyfin 12 auf `192.168.1.2`, angesehen: Home, Bibliotheken, Filme, Detailseite, More, Einstellungen. Keine Fehler im Metro-Log.

| Befund | Gehört zu | Ansatz |
| --- | --- | --- |
| Home-Zeilen „Continue Watching“ und „Latest“ englisch, „Empfohlene Filme/Serien“ deutsch | 3 | Die Titel kommen vom HSS-Override (`DisplayText` der Sektion). Die App schickt `Accept-Language`; vermutlich fehlt die deutsche Übersetzung der eingebauten HSS-Sektionen im Plugin. Im Plugin prüfen. |
| ✅ erledigt: 209 Texte ohne deutsche Übersetzung, z. B. „More“, „YOUR MEDIA“ | – | Upstream übersetzt über Crowdin und hängt hinterher. Fehlende Schlüssel in `translations/de-DE.json` selbst ergänzen (Skript, das die Lücken auflistet). Konflikte mit Upstream-Updates in Kauf nehmen oder später bei Crowdin beitragen. |
| ✅ erledigt: Links „Quick Connect autorisieren“ und „Mit Telefon koppeln“ in iOS-Blau | 2 | Auf `Colors.primary` umstellen; `text-blue-*` steht noch in 8 Stellen (Plugin-Seiten, Logs, lokales Netz). |
| Bibliotheks-Kacheln zeigen den Namen doppelt (Label der App und Text im Server-Bild) | 2 / 8 | Deine Bibliotheksbilder enthalten den Namen. Entweder Bilder ohne Text, oder die App blendet ihr Label aus. |
| ✅ erledigt: Sammlungen (Netflix, Disney+, Comedy …) stehen zwischen den Filmen, mit Jahreszahlen wie „Paramount+ 1980“ | 8 | Kommt aus Jellyfins „Filme in Sammlungen gruppieren“. Die Plex-artige Seite zeigt Sammlungen als eigene Zeile. |
| ✅ erledigt: Einstellungen zeigen das Zugangs-Token im Klartext | – | Jetzt im Bereich „Info“ am Ende, bis auf die letzten vier Zeichen verdeckt; ein Tipp zeigt es ganz. |
| ✅ erledigt: Speicheranzeige (Downloads) zu niedrig: echtes iPhone mit 256 GB, 139 GB belegt, die App zeigt nur etwa 60 GB frei | – | `useDownloadOperations.ts` liest `Paths.availableDiskSpace`; expo-file-system nimmt dafür auf iOS `systemFreeSize`, also ohne den Platz, den iOS bei Bedarf freiräumt (iCloud-Cache, auslagerbare Apps). Die Einstellungen von iOS zählen den mit. Richtig wäre `volumeAvailableCapacityForImportantUsage` über ein kleines natives Modul, auch für die Download-Prüfung in `useNextEpisodesDownloads.ts`. Gesamtgröße ebenfalls prüfen (`systemSize` ist der Datenbereich, nicht die 256 GB). Umgesetzt ohne neues natives Modul: `utils/freeDiskSpace.ts` liest auf dem iPhone `getFreeDiskStorageAsync` aus `expo-file-system/legacy`, das genau diesen Wert nimmt, für die Speicheranzeige und die automatischen nächsten Folgen. Auf dem echten iPhone noch nachsehen. |

## Arbeitsweise

- Design: Seite für Seite gemeinsam durchgehen. Pro Seite Screenshot, Wünsche sammeln, umsetzen, im Simulator zeigen, dann die nächste.

- Pro Punkt ein eigener Branch und PR in deinem Fork, Commit-Titel nach Conventional Commits (`feat(library): …`).
- Vor jedem PR `bun run test` und `bun run check`.
- Jede Änderung auf Handy **und** TV prüfen (oder bewusst nur Handy, dann notieren).
- Updates vom Original regelmäßig übernehmen, damit die Abstände klein bleiben.
