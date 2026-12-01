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
- Oben **Favoriten** (Stern auf der Liedseite und in jeder Zeile) und **zuletzt gespielt** (die letzten drei, ohne Favoriten – die stehen schon oben).
- Darunter alle Lieder; Suchfeld (Titel, Komponist).
- **Filter-Chips** (mehrere wählbar, innerhalb einer Gruppe „oder“, zwischen Gruppen „und“):
  - Rubrik: Weihnachten, Feste & Geburtstag, Kinderlieder, Wiegen- & Abendlieder, Jahreszeiten & Natur,
    Volkslieder, Wanderlieder, Märsche, Seemannslieder, Liebeslieder, Kirchenlieder & Choräle, Kanons, Tänze,
    Alte Musik, Klassik, Folk, Jazz/Swing/Spirituals, Pop & Filmmusik, Übungen, Sonstiges (ein Lied kann in
    mehreren stehen; neue Rubriken kommen ohne Versionssprung dazu, unbekannte fallen beim Laden weg)
  - Stimmung: fröhlich, ruhig, feierlich, wehmütig
  - Tempo: langsam, mittel, schnell (aus dem Grundtempo)
- Suche, Filter und Sortieren stehen in einer Zeile; Filter und Sortieren öffnen je ein Feld darunter
  (immer nur eins offen, Sortieren schließt nach der Wahl).
- **Sortierung**: Name (Standard), Komponist, Rubrik, Tonumfang. Bei Komponist und Rubrik wird gruppiert (ein Lied kann in mehreren Rubriken stehen). Filter und Sortierung merkt das
  Gerät (localStorage `floetentrainer-liederbuch`, nicht in der Sicherung); die Suche gilt nur bis zum Neuladen.
- **Schwierigkeit** gibt es nicht mehr (Nachsteuerung 01.12.2026): eine automatische Schätzung war zu grob und
  subjektiv; der Tonumfang steht in jeder Zeile.
- **Tempo-Einordnung** aus dem Grundtempo: unter 76 Schlägen langsam, unter 100 mittel, sonst schnell.
- Jede Zeile (kompakt): Titel, Komponist, Tonumfang (z. B. „d¹–e²“), Doppelhäkchen „kann ich“, Stern.
- **„Kann ich“** (Doppelhäkchen links neben dem Stern, in der Liste und auf der Liedseite): markiert Lieder, die sie geübt hat und spielen kann (`songs[id].known`, ohne Versionssprung). Filter „kann ich“ / „noch nicht“ neben „nur Favoriten“. Favoriten oben als schmale Kärtchen nur mit Titel.
- Zurück von einem Lied (Zurück-Pfeil oder Zurück-Geste): Liste steht an derselben Stelle (Scrollstand, Filter, Suche bleiben).
- Merkmale der Heft-Lieder stehen in `app/src/songs/catalog.ts` (`HEFT_META`; ein Test prüft, dass jedes Lied welche hat); eigene Lieder bekommen sie beim Hinzufügen
  und lassen sich auf der Liedseite ändern.

## Liedseite
- **Klang**: Melodie · nur Metronom · still. Die Markierung läuft in jedem Fall im Tempo mit. (Ein eigenes
  Metronom zur Melodie gibt es seit der Nachsteuerung nicht mehr.)
- **Tempo** mit − und + in 5-%-Schritten (50–120 %), Anzeige „♩ = 84“ und Prozent; gemerkt je Lied.
- **Notengröße** mit Lupe − / + über den Noten (60–140 % in 10-%-Schritten, Standard 90 %), gilt für alle
  Lieder (`settings.zoom`). Kleinere Noten bekommen kleineren Liedtext (nicht unter 12 px).
- **Keine Hinweistexte** auf der Liedseite (auch kein ⓘ, Nachsteuerung 01.12.2026).
- Kopfzeile: Komponist, Tonart, Taktart und Grundtempo in einer Zeile (zu lange Komponistennamen werden
  gekürzt). „Volksweise“ heißt: überlieferte Melodie, Komponist unbekannt.
- **Einzählen** immer, auch wenn ein Takt angetippt wird (auch während des Abspielens).
- **Mitlauf**: Die aktuelle Zeile steht im oberen Drittel, darüber höchstens eine vergangene Zeile (blass),
  darunter die kommenden. Die Ansicht rückt nur beim Zeilenwechsel weiter, in einer kurzen Bewegung.
- **Wiederholen**: Schalter in der Leiste. Ohne Auswahl läuft das ganze Lied in Schleife; ersten und letzten
  Takt antippen wählt eine Stelle (eingezählt wird nur am Anfang). **schneller** erscheint nur beim
  Wiederholen: je Durchgang +5 % bis 100 %.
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
  settings: { theme, sound: "melody" | "click" | "silent", zoom },
  songs: { <kennung>: { tempo?, fav?, known? } },
  recent: [<kennung>, …]   // höchstens 10, neueste zuerst
  ownSongs: [{ id, title, format: "abc" | "musicxml", source, number, index, shift, added,
               composer?, genres: [...], moods: [...] }] }
```
In Version 2 hieß `source` noch `abc` (ABC-Text). Tests: `app/tests/unit/data.test.ts`.
