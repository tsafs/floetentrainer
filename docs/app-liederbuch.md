# Flötentrainer: vom Notentrainer zum Liederbuch

Abgestimmt mit der Nutzerin am 01.12.2026. Ersetzt das Training (Üben, Notenband, Hören, Stufen) und alles
mit Mikrofon. Ziel: Lieder digital sammeln, ansehen, vorspielen lassen und dazu üben – kein Papier mehr.

## Entfällt
- Üben (Karten), Spielen (Notenband), Hören/Echo, Stufen, Serie, Willkommens- und Startpunkt-Seite,
  Sitzungsende, Fortschritt.
- Mikrofon ganz: Mitspielen, Stimmgerät, Flöte einstellen (Flötenprofile, Stimmton), Testboard, Diagnose,
  Verzögerung abgleichen. Die Abhängigkeit `pitchy` fällt weg.
- Kapitel aus dem Heft als Gliederung der Liste (ersetzt durch Rubriken).
- Noten einscannen in der App: **nicht** selbst gebaut. Fotos erkennt eine externe App (z. B. Andromr, frei,
  Android), die MusicXML ausgibt; die App liest MusicXML und ABC. Keine Bilder-Ansicht.
  MusicXML wird intern nach ABC übersetzt und vom ABC-Leser gelesen (eine Regel für beide Formate);
  gelesen wird die erste Stimme der ersten Notenzeile, Akkorde → oberster Ton, Vorschläge entfallen.
- Lizenz bleibt MIT.

## Bleibt
- Liedseite mit Notensatz, Vorspielen, Tempo je Lied, Metronom, Einzählen.
- Lied hinzufügen (ABC), dazu neu MusicXML (`.musicxml`, `.xml`, `.mxl`).
- Grifftabelle und Tonseite (Nachschlagen).
- Einstellungen: Darstellung, Sicherung, Zurücksetzen.

## Liederbuch (Startseite)
- Oben **Favoriten** (Stern auf der Liedseite und in jeder Zeile) und **zuletzt gespielt** (die letzten drei).
- Darunter alle Lieder; Suchfeld (Titel, Komponist).
- **Filter-Chips** (mehrere wählbar, innerhalb einer Gruppe „oder“, zwischen Gruppen „und“):
  - Rubrik: Weihnachten, Kinderlieder, Jahreszeiten & Natur, Feste & Geburtstag, Volkslieder, Tänze,
    Alte Musik, Klassik, Folk, Übungen, Sonstiges
  - Stimmung: fröhlich, ruhig, feierlich, wehmütig
  - Tempo: langsam, mittel, schnell (aus dem Grundtempo)
- **Sortierung**: Name (Standard), Komponist, Rubrik, Umfang, Schwierigkeit. Bei Komponist, Rubrik und
  Schwierigkeit wird gruppiert (ein Lied kann in mehreren Rubriken stehen). Filter und Sortierung merkt das
  Gerät (localStorage `floetentrainer-liederbuch`, nicht in der Sicherung); die Suche gilt nur bis zum Neuladen.
- **Schwierigkeit** (1–3 Punkte) wird geschätzt aus Tonumfang, schweren Griffen (Gabelgriffe, halbe Löcher,
  c¹, Töne ab e²), Rhythmus (Sechzehntel, Triolen, Achtel, Punktierungen), Länge und Tönen pro Sekunde.
- **Tempo-Einordnung** aus dem Grundtempo: unter 76 Schlägen langsam, unter 100 mittel, sonst schnell.
- Jede Zeile: Titel, Komponist, Umfang (z. B. „d¹–e²“), Schwierigkeit als 1–3 Punkte.
- Zurück von einem Lied (Zurück-Pfeil oder Zurück-Geste): Liste steht an derselben Stelle (Scrollstand, Filter, Suche bleiben).
- Merkmale der Heft-Lieder stehen in `app/src/songs/catalog.ts` (`HEFT_META`; ein Test prüft, dass jedes Lied welche hat); eigene Lieder bekommen sie beim Hinzufügen
  und lassen sich auf der Liedseite ändern.

## Liedseite
- **Klang**: Melodie · nur Metronom · still. Die Markierung läuft in jedem Fall im Tempo mit.
- **Einzählen** immer, auch wenn ein Takt angetippt wird (auch während des Abspielens).
- **Mitlauf**: Die aktuelle Zeile steht im oberen Drittel, darüber höchstens eine vergangene Zeile (blass),
  darunter die kommenden. Die Ansicht rückt nur beim Zeilenwechsel weiter, in einer kurzen Bewegung.
- **Stelle wiederholen**: Schalter in der Leiste; dann ersten und letzten Takt antippen. Die Stelle läuft in
  Schleife (eingezählt wird nur am Anfang). **Schneller werden** (nur mit Wiederholen): je Durchgang +5 % bis
  100 %.
- **Griff antippen**: Tippen genau auf einen Notenkopf (auch während des Spielens) zeigt das Griffbild als
  schwebendes Fenster über den Noten, nichts verschiebt sich. Tippen daneben, Scrollen oder Escape schließt.
  Tippen anderswo im Takt startet ab diesem Takt.
- **Querformat**: Lesemodus über das ganze Bild, keine Seitenleiste; ein kleiner schwebender
  Start/Stopp-Knopf, der beim Spielen ausblendet und beim Antippen zurückkommt.

## Datenformat Version 3
Umwandlung aus Version 2: Lernstand, Flöten und Mitspiel-Einstellungen entfallen; Tempo je Lied und eigene
Lieder bleiben. Eine ältere App lehnt Version 3 ab und überschreibt nichts.

```
{ version: 3, app: "floetentrainer",
  settings: { theme, sound: "melody" | "click" | "silent", metronome },
  songs: { <kennung>: { tempo?, fav? } },
  recent: [<kennung>, …]   // höchstens 10, neueste zuerst
  ownSongs: [{ id, title, format: "abc" | "musicxml", source, number, index, shift, added,
               composer?, genres: [...], moods: [...] }] }
```
In Version 2 hieß `source` noch `abc` (ABC-Text). Tests: `app/tests/unit/data.test.ts`.
