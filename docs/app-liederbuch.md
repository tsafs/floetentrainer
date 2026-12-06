# Flötentrainer: vom Notentrainer zum Liederbuch

Abgestimmt mit der Nutzerin am 01.12.2026. Ersetzt das Training (Üben, Notenband, Hören, Stufen) und alles
mit Mikrofon. Ziel: Lieder digital sammeln, ansehen, vorspielen lassen und dazu üben – kein Papier mehr.

## Entfällt
- Üben (Karten), Spielen (Notenband), Hören/Echo, Stufen, Serie, Willkommens- und Startpunkt-Seite,
  Sitzungsende, Fortschritt.
- Mikrofon ganz: Mitspielen, Stimmgerät, Flöte einstellen (Flötenprofile, Stimmton), Testboard, Diagnose,
  Verzögerung abgleichen. Die Abhängigkeit `pitchy` fällt weg.
- Kapitel aus dem Heft als Gliederung der Liste (ersetzt durch Rubriken).
- Die kurzen „Ersten Übungen“ des Hefts (Übung 1–5): keine Lieder, stehen nicht im Liederbuch
  (`app/scripts/heft-songs.py` liest EXERCISES nicht mehr; im Heft bleiben sie).
- Noten einscannen in der App: **nicht** selbst gebaut. Fotos erkennt eine externe App (z. B. Andromr, frei,
  Android), die MusicXML ausgibt; die App liest MusicXML und ABC. Keine Bilder-Ansicht.
  MusicXML wird intern nach ABC übersetzt und vom ABC-Leser gelesen (eine Regel für beide Formate);
  gelesen wird die erste Stimme der ersten Notenzeile, Akkorde → oberster Ton, Vorschläge entfallen.
  Seit 05.12.2026: alle Stimmen werden gelesen; auf der Liedseite schaltet ein Knopf 1. Stimme → 2. Stimme →
  Beide Stimmen (untereinander, beide klingen). Fine, Da Capo und Dal Segno werden erkannt und so gespielt;
  fehlen sie (Andromr), erkennt die App sie an einer Fermate am Abschnittsende (siehe UEBERGABE.md).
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
  - Stimmung: fröhlich, schwungvoll, verspielt, kraftvoll, ruhig, verträumt, besinnlich, feierlich,
    romantisch, wehmütig, traurig, geheimnisvoll, sonstiges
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

## Tonart (alle Lieder)
- Knopf „Tonart G-Dur“ über den Noten öffnet ein Feld: − / + verschiebt um einen Halbton, „Oktave tiefer/höher“,
  „Original“. Darunter Tonumfang, „Original: … · +n Halbtöne“ und ein Hinweis, wenn Töne außerhalb der Flöte
  (c¹–d³) oder über g² liegen. Gemerkt je Lied (`songs[id].transpose`, −24…24).
- Die neue Tonart ist die mit den wenigsten Vorzeichen; Noten rücken um dieselbe Zahl Stammtöne wie der Grundton
  (Logik `app/src/songs/transpose.ts`, Tests `transpose.test.ts`).

## Lied hinzufügen und bearbeiten
- Je gewähltem Stück: Titel (änderbar; Hinweis, wenn der Titel schon im Liederbuch steht – nur der Titel wird
  verglichen), Tonart (− / +; vorgeschlagen so, dass alles in c¹–d³ und möglichst bis e² liegt; passt ein
  Stück und geht höchstens bis g², bleibt es), Grundtempo (− / + in 4er-Schritten), Vorschau des Notenbilds
  und „Probe hören“. Bei mehreren Fassungen steht „passt ohne Verschieben“ an den passenden.
- Gespeichert: `ownSongs[].shift` (Halbtöne, ersetzt die Oktav-Verschiebung), `ownSongs[].bpm` (nur, wenn
  vom Grundtempo der Datei abweichend). Das so verschobene Lied ist das „Original“ der Liedseite.
- „Lied bearbeiten“ auf der Liedseite eigener Lieder: Titel, Komponist, Rubriken, Stimmungen, Grundtempo und
  Notentext (ABC; MusicXML wird dafür umgewandelt und danach als ABC gespeichert) mit Vorschau beim Tippen;
  Fehler im Text sperren „Übernehmen“. Während des Bearbeitens treten Notenbild und Bedienleiste der Seite
  zurück (sonst stünden die Noten doppelt da). Kein Liedtext-Nachtragen, keine zusammengeführten Fassungen.

## Töne lernen (Menüpunkt)
- `#/lernen`, im Menü nach „Lied hinzufügen“. Nur Noten lernen: kein Mikrofon, kein Vorspielen, keine Stufen.
- Zuerst die Töne wählen, die sie schon kann („Ich kann noch keinen“, „Alle ohne Vorzeichen“, einzeln
  antippen). Neue Töne kommen **nicht alle auf einmal**, sondern in der Reihenfolge der früheren Lernstufen
  (Git-Stand 44330f2, `src/music/levels.ts`): h¹ a¹ g¹ · c² d² · e¹ d¹ · fis¹ · e² f¹ · c¹ · cis² f² g² ·
  a² h² c³ · b¹ es¹ · cis¹ gis¹ fis² · es² gis² b². Dran ist jeweils die erste Gruppe mit unbekannten Tönen;
  sitzen sie (fünfmal hintereinander richtig), kommt die nächste. Bekannte Töne kommen seltener zur
  Wiederholung dazu; falsche Antwortmöglichkeiten zuerst aus bekannten und gerade gelernten Tönen. Die
  Auswahlseite und die Auswertung nennen, was als Nächstes kommt.
- **Start** (06.12.2026): Wer schon Töne gewählt hat, kommt beim Öffnen auf eine Startseite: was als Nächstes
  kommt, Wahl „Namen“ / „Griffe“ / „Abwechselnd“ (jede Note fragt zufällig nach Name oder Griff, höchstens
  dreimal dieselbe Art hintereinander) und „Üben“ bzw. „Töne auswählen“. Die Wahl steht auch auf der
  Auswahlseite. Beenden ohne Antwort führt zurück zur Startseite.
- **Notenband** (02.12.2026, wie das frühere Notenband, Git-Stand 44330f2 `src/ui/band.ts`, CSS `.bandview` …):
  eine durchlaufende Notenzeile mit fester Lesemarke bei etwa einem Drittel, Schlüssel fest links; rechts die
  nächsten Noten, links die gespielten (grün = gleich richtig, rot = mit Fehler). Unten Antwortknöpfe, **für
  jede Note neu gezogen und gemischt** (06.12.2026): der richtige Ton und meist 5 falsche, bevorzugt Töne des
  Bands, dazu wechselnde andere Töne der Grifftabelle in der Nähe – so lässt sich die Reihenfolge nicht
  auswendig tippen. Nach einer falschen Antwort bleiben die Knöpfe stehen, bis die richtige getippt ist.
  Richtig: das Band gleitet sofort weiter (220 ms, Auslösen schon beim Antippen) – schnelles Tippen geht.
  Falsch: Note rot, Knopf blinkt rot, „Nicht ganz – das war …“, das Band wartet auf den richtigen.
- Ein Band hat 32 Noten (Viertel im 4/4-Takt), melodisch aus den neuen Tönen der aktuellen Gruppe und bis
  zu sieben Tönen insgesamt (bekannte zur Wiederholung, zuerst unsichere und benachbarte); die übrigen
  bekannten Töne tauchen ab und zu dazwischen auf. Neue Töne werden
  vorher wie früher vorgestellt („Neuer Ton“). Am Ende Auswertung wie früher („Wunderbar“/„Geschafft“, gleich
  richtig, schwierig waren, neu gelernt). Fünfmal hintereinander gleich richtig → der Ton kommt zu „kann ich“.
  Daten `learn: { known, streak, mode?: "griff" | "mix" }` (optional, ohne Versionssprung). Logik `app/src/music/learn.ts`,
  Seite `app/src/ui/learn.ts`.

## Übungen und Tonleitern (Menüpunkte)
- Menü: Liederbuch, Lied hinzufügen, **Übungen**, **Tonleitern**, Töne lernen, Grifftabelle, Einstellungen.
  Einträge öffnen sich wie Lieder (`#/lied/ub-…` bzw. `#/lied/tl-…`, mit Vorspielen, Tempo, Tonart,
  Wiederholen, Griff, „kann ich“, Favorit), oben steht die Anleitung; nicht unter „zuletzt gespielt“,
  Zurück führt zur Liste.
- Beide Listen sind wie das Liederbuch aufgebaut (`app/src/ui/collections.ts`): oben **Favoriten** als
  Kacheln, darunter „Alle Übungen“ bzw. „Alle Tonleitern“ mit Anzahl, **Suche** (Titel, Bereich,
  Schwierigkeit bzw. Tonart und Art; jedes Wort für sich) und den Filter-Chips hinter dem Filter-Knopf.
  Jede Zeile hat „kann ich“ und einen Stern. „Zuletzt gespielt“ gibt es dort bewusst nicht (wenige
  Einträge; was man gerade übt, markiert man als Favorit). Favoriten von Übungen und Tonleitern stehen
  nicht im Liederbuch. Suche, Filter und Scrollstand bleiben während der Sitzung erhalten.
- **Übungen** (`app/src/songs/exercises.ts`, Inhalt `exercise-data.ts`): 29 Übungen, 16–24 Takte, nach
  gängiger Praxis recherchiert (Linde, Heyens, Staeps, Dolmetsch Recorder Method, ARS Thumb Technique) in
  neun Bereichen – lange Töne & Atem, Bindungen über den Bruch (z. B. d²–e²), Sprünge hoch und tief (bis
  c³/d³), Zunge (du, dü-gü), Rhythmus von langsam bis schnell (Halbe → Sechzehntel), Gabelgriffe & Halbtöne,
  hohe Töne (Daumen), Dreiklänge & Terzen, melodische Übungen (Kadenzen, Quintfall, Modulation zur Dominante
  und Paralleltonart) – je Einsteiger, Fortgeschritten, Anspruchsvoll. Filter nach Bereich und Schwierigkeit.
  Jede Übung wird geprüft (Taktlängen, Umfang c¹–d³, Länge; `tests/unit/exercises.test.ts`).
- **Tonleitern** (`app/src/songs/scales.ts`, erzeugt): Dur und Moll bis fünf Vorzeichen im Quintenzirkel,
  je Tonleiter (erst Viertel, dann Achtel; C-, D-Dur und c-, d-Moll über zwei Oktaven), bei Moll natürlich,
  harmonisch und melodisch, dazu Dreiklänge (I–IV–V–I, Dominante in Moll mit Leitton) und gebrochene Terzen.
  Filter Dur/Moll und Art. Tests `tests/unit/scales.test.ts`.

## Datenformat Version 3
Umwandlung aus Version 2: Lernstand, Flöten und Mitspiel-Einstellungen entfallen; Tempo je Lied und eigene
Lieder bleiben. Eine ältere App lehnt Version 3 ab und überschreibt nichts.

```
{ version: 3, app: "floetentrainer",
  settings: { theme, sound: "melody" | "click" | "silent", zoom },
  songs: { <kennung>: { tempo?, fav?, known?, transpose? } },
  recent: [<kennung>, …]   // höchstens 10, neueste zuerst
  learn?: { known: [<ton>, …], streak: { <ton>: n } },
  ownSongs: [{ id, title, format: "abc" | "musicxml", source, number, index, shift, bpm?, added,
               composer?, genres: [...], moods: [...] }] }
```
In Version 2 hieß `source` noch `abc` (ABC-Text). Tests: `app/tests/unit/data.test.ts`.
