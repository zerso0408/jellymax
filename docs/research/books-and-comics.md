# Bücher, Comics und „An Kindle senden“

Plan und Stand der Umsetzung, Branch `feat/books-comics` (Worktree `../jellymax-books`).

## Ausgangslage

- Jellyfin hat keinen eigenen Bibliothekstyp für E-Books: Bücher, Comics und Hörbücher
  liegen alle in Bibliotheken mit `CollectionType: "books"`. E-Books und Comics sind
  Items vom Typ `Book` (MediaType `Book`), Hörbücher Items vom Typ `AudioBook`.
- Die App schickte jede `books`-Bibliothek in die Hörbuch-Oberfläche, die nur
  `AudioBook` abfragt. `Book`-Items waren damit unsichtbar; über die Suche landeten sie
  auf der generischen Detailseite ohne Möglichkeit, sie zu öffnen.
- Auf dem TV sind `books`-Bibliotheken ausgeblendet. Das bleibt so: Lesen auf dem
  Fernseher ist kein sinnvoller Anwendungsfall.

## Kompatibilität mit jellyfin-web

Der Lesefortschritt wird so gespeichert wie jellyfin-web es tut, damit man im Browser
und in der App an derselben Stelle weiterliest (`PlaybackPositionTicks` über
`reportPlaybackStopped`):

| Format | jellyfin-web Player | Position in Ticks |
| --- | --- | --- |
| EPUB | bookPlayer (epub.js) | Anteil 0..1 × 10 000 000 |
| PDF | pdfPlayer (pdf.js) | Seitenindex (ab 0) × 10 000 |
| CBZ/CBR/CB7/CBT | comicsPlayer | Seitenindex (ab 0) × 10 000 |

Die Datei kommt in allen Fällen von `/Items/{id}/Download` (`getLibraryApi().getDownloadUrl`).
jellyfin-web markiert ein Buch am Ende nicht als gelesen; die App tut das, wenn die
letzte Seite erreicht ist (kein Widerspruch, nur zusätzlich).

## Was gebaut wird

1. **Bibliothek** (`/books/[libraryId]`, Handy und iPad)
   - Eine `books`-Bibliothek öffnet jetzt diese Seite. Sie fragt, ob die Bibliothek
     `Book`- und/oder `AudioBook`-Items hat. Nur Hörbücher → Weiterleitung in die
     bestehende Hörbuch-Oberfläche (nichts ändert sich für reine Hörbuch-Bibliotheken).
   - Sonst: „Weiterlesen“-Reihe, Suche, Raster aller Titel (sortiert nach Titel,
     Hinzugefügt, Erscheinungsjahr, Zuletzt gelesen), Button „Hörbücher“ im Header,
     wenn die Bibliothek auch welche hat.
   - Raster, Sortierung und Suche laufen seitenweise über den Server (40 Titel pro
     Seite, nachgeladen beim Scrollen): eine Bibliothek mit 26 000 Titeln komplett zu
     laden dauerte zu lange. Die „Weiterlesen“-Reihe ist eine eigene Abfrage
     (`IsResumable`). Einen Filter Bücher/Comics gibt es deshalb nicht: ob ein Titel ein
     Comic ist, steht nur in der Dateiendung, nach der der Server nicht filtern kann.
     In der Praxis liegen Comics ohnehin in eigenen Bibliotheken.
2. **Detailseite** (`/books/book/[bookId]`, in der geteilten Routen-Gruppe)
   - Cover, Titel, Autor(en), Format, Fortschritt, Beschreibung.
   - Aktionen: Lesen/Weiterlesen, Für offline laden / Download löschen,
     An Kindle senden, Teilen / In anderer App öffnen, als gelesen markieren.
   - `Book`-Items aus Suche, Home, Sammlungen und Favoriten führen hierher.
3. **Reader** (`/reader`, Vollbild-Modal wie der Hörbuch-Player)
   - **Comics (CBZ, und CBR/CB7, die in Wahrheit ZIP sind):** reines JS mit `fflate`.
     Die Seitenliste kommt aus dem Inhaltsverzeichnis des Archivs, Bilder werden erst
     beim Blättern einzeln in den Cache entpackt. Seitenweises Blättern, Zoom per
     Doppeltipp/Pinch, Leserichtung links→rechts oder rechts→links (Manga).
   - **Comics als echtes RAR oder 7z:** entpackt `modules/book-pages` nativ, alle Bilder
     auf einmal (solide Archive lassen sich nur von vorn nach hinten lesen) in den
     Cache-Ordner des Buchs, mit `pages.json` für das nächste Öffnen. iOS nimmt das
     libarchive des Systems (zur Laufzeit per `dlopen`: das SDK hat keine Header, und
     der Geräte-Stub nennt nur arm64e), Android junrar (RAR bis Version 4) und
     Commons Compress (7z). RAR 5 auf Android landet beim Hinweis.
   - **PDF:** lokales natives Modul `modules/book-pages` rendert eine Seite als Bild
     (iOS PDFKit, Android `PdfRenderer`). Damit nutzen PDF und Comics denselben
     Seiten-Viewer.
   - **EPUB:** ebenfalls `fflate`; das Buch wird einmal in einen Ordner entpackt, der
     Reader zeigt die Kapitel-XHTML direkt in einer `react-native-webview` an.
     Seitenumbruch über CSS-Spalten, eigene Schriftgröße, Hell/Sepia/Dunkel. Kein
     epub.js nötig, funktioniert offline.
   - Tippen links/rechts blättert, Tippen in die Mitte zeigt/versteckt die Leiste
     (Titel, Seitenregler, Einstellungen).
   - Lesemodus: Nach dem Öffnen verschwinden die Leisten nach 3 Sekunden von selbst,
     und jedes Umblättern auf der Seite blendet sie aus. Per Tipp geholte Leisten
     bleiben, bis wieder getippt oder geblättert wird; Regler und Einstellungen halten
     sie offen.
   - Fortschritt wird lokal (MMKV, pro Konto) und auf dem Server gespeichert.
   - Nicht unterstützt (RAR 5 auf Android, MOBI/AZW3, FB2 …): Hinweis plus „In anderer App
     öffnen“ über das Teilen-Menü.
4. **Offline**: heruntergeladene Bücher liegen in `Documents/books/`, mit einem Index in
   MMKV. Der Reader liest bevorzugt die lokale Datei; die Downloads-Seite zeigt sie in
   einer eigenen Reihe „Bücher“.
5. **An Kindle senden**
   - Einstellung „Kindle-E-Mail-Adresse“ (Einstellungen → Bücher). Funktioniert auch mit
     PocketBook (`@pbsync.com`) oder jedem anderen Send-to-E-Mail-Dienst.
   - Die App lädt die Datei, öffnet den System-Mail-Dialog (`expo-mail-composer`) mit
     Empfänger und Anhang. Gesendet wird von der eigenen Mail-Adresse, die bei Amazon als
     genehmigter Absender eingetragen sein muss (die Einstellung erklärt das).
   - Formate, die Amazon nicht annimmt (CBZ/CBR, MOBI seit 2022), bekommen die Zeile
     gar nicht erst; dort bleibt „In anderer App öffnen“.
   - Ohne Mail-Konto auf dem Gerät: Fallback auf das Teilen-Menü (darüber geht auch die
     Kindle-App selbst, „An Kindle senden“).

## Neue Abhängigkeiten

- `fflate` (reines JS, ZIP)
- `react-native-webview` (nativ, EPUB)
- `expo-mail-composer` (nativ, Kindle)
- lokales Modul `modules/book-pages` (nativ, PDF)

Native Abhängigkeiten brauchen einen neuen Dev-Build (`bun run prebuild`, dann
`bun run ios` / `bun run android`).

## Später / offen

- Server-seitiges Senden an Kindle per SMTP über ein eigenes Jellyfin-Plugin (kein
  Mail-Dialog nötig). Steht in der ROADMAP unter den Plugin-Änderungen.
- RAR 5 auf Android: junrar kann es nicht, ein nativer Decoder (libarchive, 7-Zip)
  wäre eine NDK-Abhängigkeit.
- Fortlaufender Scroll-Modus (Webtoons).
