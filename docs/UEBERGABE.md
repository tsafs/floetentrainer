# Übergabe

Für eine neue Claude-Code-Sitzung: Stand und nächste Schritte.

## Nutzerin
Erwachsene Anfängerin auf Sopranblockflöte (barocke Griffweise), programmiert nicht selbst.
Antworten auf Deutsch, Technik in Worten erklären statt Code zu zitieren. Vor größeren Änderungen
kurz den Plan abstimmen. Design: ruhig, elegant, viel Weißraum, schwarz-weiß druckbar.

## Stand
- `heft/pdf/Liederheft-Blockfloete-sw.pdf` – 27 Seiten, aktuell (33 Stücke). Vorn das Inhaltsverzeichnis; es wird automatisch zweiseitig, wenn es nicht auf eine Seite passt.
- Bauen mit `heft/bauen.sh`. Das Skript misst die echten Höhen der Liedblöcke im Browser und
  verteilt sie auf Seiten (kein Lied über einen Umbruch); am Ende gibt es je Seite die Unterkante in mm
  aus – Werte über ca. 276 heißen: Seite läuft über.
- Lieder: `heft/songs.py` (Notation oben in der Datei erklärt). Jede Melodie wird beim Bauen auf
  Taktlängen und Silbenzahl geprüft. Wiederholungszeichen `|:` und `:|` sowie Klammern `[1` / `[2` (nach einem Taktstrich) werden unterstützt;
  Vorzeichen gelten bis zum Taktende
  (erklärt auf der Seite „Noten lesen“). Alle Notenzeilen laufen im Blocksatz über die volle Breite
  (Wunsch der Nutzerin) – deshalb pro Zeile genug Takte setzen, sonst wirkt es luftig.
- Regeln für Inhalte und die Wunschliste: `docs/notizen.md` (nur zweifelsfrei Gemeinfreies!).
- Vorlagen, die die Nutzerin selbst besorgt hat: `docs/quellen/`.
- Netz: Cloud-Umgebung „Floetentrainer“ benutzen. Sie erreicht de.wikibooks.org, thesession.org,
  imslp.org, abcnotation.com, de./en.wikipedia.org, upload.wikimedia.org, www.ceolas.org.
  www.cpdl.org und www.tunearch.org stehen auf der Liste, antworten aber mit 403 (sperren Programme aus).
  Freigaben kann die Nutzerin nur am Computer bestätigen, nicht am Handy.

## Prüfen vor dem Abgeben
Jede Seite als Bild ansehen (`pdftoppm`), Details vergrößert: Notenköpfe, Hilfslinien, Bögen,
Silben, Atemzeichen, Seitenumbrüche.

## Offene Aufgaben
1. Wunschliste in `docs/notizen.md` ist abgearbeitet; weitere Themen aus van Eycks „Fluyten Lust-hof“ möglich.
2. **App = Liederbuch** (seit 01.12.2026, Plan und Regeln `docs/app-liederbuch.md`). Das Training (Üben,
   Notenband, Hören, Stufen, Startpunkt) und alles mit Mikrofon (Mitspielen, Stimmgerät, Flöte einstellen,
   Testboard, Diagnose) sind entfernt; die Abhängigkeit `pitchy` auch. Die älteren Dokumente
   (`app-entscheidungen.md` Abschnitte 1–5, `app-notenband.md`, `app-startpunkt.md`, `app-tonfolgen.md`,
   `app-uebungen.md`, `erkennung.md`, Mitspielen in `app-lieder.md`) beschreiben diesen alten Stand; der Code
   dazu steht in der Git-Geschichte (letzter Stand vor dem Umbau: Commit `44330f2`).
   - Wo was liegt: Liederbuch-Startseite `app/src/ui/home.ts` (Favoriten, zuletzt gespielt, Suche, Filter,
     Sortierung, Scrollstand), Merkmale der Heft-Lieder, Filter und Sortierung
     `app/src/songs/catalog.ts`, Liedseite `app/src/ui/songs.ts` (Klang, Einzählen, Mitlauf, Wiederholen,
     Schneller werden, Griff-Fenster, Lesemodus quer; „Kann ich“, Favorit, Bearbeiten und Löschen als
     Symbole im Menü links neben dem ×, `setMenuActions` in `app/src/ui/menu.ts`), eigene Lieder `app/src/songs/own.ts` und
     `app/src/ui/own-songs.ts`, MusicXML `app/src/songs/musicxml.ts` (übersetzt nach ABC, dann `abc.ts`),
     XML-Leser `xml.ts`, .mxl-Entpacken `unzip.ts`. Grifftabelle und Tonseite bleiben.
   - **Datenformat Version 3** (`app/src/store/data.ts`): `settings` (theme, sound, zoom), `songs`
     (tempo, fav), `recent`, `ownSongs` (format abc|musicxml, source, Merkmale). Umwandlung aus Version 0–2;
     eine ältere App lehnt Version 3 ab. Tests `app/tests/unit/data.test.ts`.
   - Tests: `npm test` (Vitest, u. a. `catalog.test.ts`, `musicxml.test.ts`, `own-songs.test.ts`) und
     `npm run e2e` (`library.spec.ts`, `songs.spec.ts`, `own-songs.spec.ts`, `menu.spec.ts`, …).
     Bildschirmfotos `SHOTS=1 npx playwright test shots` (optional `SCHEME=dark`) nach `app/shots/`.
   - Notenerkennung von Fotos baut die App bewusst nicht selbst: Die Nutzerin nimmt dafür eine freie App
     (Andromr, Android, nutzt homr) und übernimmt das Ergebnis als MusicXML.
   - Mehrere Stimmen und Sprungzeichen (seit 05.12.2026): `app/src/songs/musicxml.ts` übersetzt jede Stimme
     (alle Parts, je Notenzeile jede Stimme mit Noten) in eine ABC-Stimme `V:1`, `V:2` …; fehlende oder kürzere
     Takte füllen Pausen auf. Der ABC-Leser liest eine gewählte Stimme (`parseAbc(text, { voice })`,
     `AbcTune.voices`); die Liedseite hat bei mehreren Stimmen einen Knopf, der weiterschaltet: 1. Stimme →
     2. Stimme → Beide Stimmen (gemerkt in `SongPrefs.voice`, `ALL_VOICES` = −1). „Beide“: `layoutVoices` in
     `layout.ts` setzt alle Stimmen mit gemeinsamen Einsätzen, `engraveVoices` in `engrave.ts` stellt sie je Zeile
     untereinander in ein SVG (Kennungen der Noten je Stimme ab k · 100 000, `withIdBase`); `withVoices` in
     `timeline.ts` gibt dem Zeitplan `accomp` mit, der Abspieler spielt die Stimmen mit, die Liedseite markiert
     deren klingende Noten. Nur bei gleich langen Takten (`sameBars`). Fine / D.C. / D.S. / Segno: ABC `!fine!`, `!D.C.!`, `!D.S.!`, `S`, Text `"^Fine"`,
     `"^D.C. al Fine"`; MusicXML `<sound fine/dacapo/dalsegno/segno>`, `<segno/>` und Text „Fine“, „Da Capo al
     Fine“. Im Modell `Bar.fine`, `Bar.jump`, `Bar.segno`; `playOrder` spielt nach dem Sprung ohne Wiederholungen
     bis Fine. Andromr überträgt Fine und D.C. nicht: Steht genau eine Fermate am Ende eines Abschnitts (nicht am
     Schluss), setzt die App beim Lesen selbst Fine dort und D.C. al Fine am Ende (`readOwn`, `autoJumps`) – ohne
     Auswahl beim Einlesen. Korrigieren nur unter „Lied bearbeiten“ (`OwnSong.fine`, `OwnSong.dc`; `dc: false`
     ohne fine = keine). Coda wird
     weiterhin nur gemeldet. Testdatei: `app/tests/unit/xml/bourlesque-andromr.musicxml`, `app/tests/e2e/duet.spec.ts`.
   - Teilen nach Android (seit 05.12.2026): Die installierte App ist Ziel im Teilen-Menü (`share_target` in
     `app/public/manifest.webmanifest`). Chrome schickt die Datei per POST an `./teilen`, der Service Worker
     (`app/scripts/sw-plugin.ts`) legt sie im Cache `ft-share` ab und öffnet `#/lied-hinzufuegen?geteilt=1`,
     das sie über `app/src/store/shared.ts` abholt und gleich einliest. Geht nur in der installierten App
     (Chrome: „App installieren“); nach einer Änderung am Manifest übernimmt Android sie mit Verzögerung oder
     nach Neuinstallation. Test: `app/tests/e2e/share.spec.ts`.
   - Offen: weitere gemeinfreie Grundlieder (z. B. „Happy Birthday“, seit 2017 frei) für leere Rubriken
     wie „Feste & Geburtstag“; MIDI-Import, falls gewünscht; Rückmeldung am Gerät zu Mitlauf, Griff-Fenster
     und Lesemodus.
