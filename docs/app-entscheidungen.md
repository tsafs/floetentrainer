# Flötentrainer-App: Entscheidungen

> **Hinweis (01.12.2026):** Die App ist jetzt ein Liederbuch (`docs/app-liederbuch.md`, gilt vorrangig).
> Sitzungen, Karten, Stufen, Übungsarten, Rückmeldung (Abschnitte 1–5) und alles mit Mikrofon sind entfallen.
> Gültig bleiben die Gestaltung (Abschnitt 7) und die Technik (Abschnitt 8), soweit sie nicht das Training
> betreffen.

Ergebnis der Abstimmung mit der Nutzerin (13.11.2026), danach unabhängig geprüft und nachgeschärft.
Ergänzt und präzisiert `docs/app-prompt.md`. **Bei Widersprüchen gilt dieses Dokument.**

Visueller Entwurf: `docs/entwurf/app-mock.html` (im Browser öffnen, `?s=home`, `?s=ok` oder `?s=err`
anhängen) und die Bildschirmfotos daneben. Der Entwurf zeigt Aussehen und Anordnung. Wo er von diesem
Text abweicht, gilt der Text (z. B. Zahl der Stufen, zwei getrennte Fälligkeitszahlen).

## 1. Sitzungen

- Zwei Knöpfe auf der Startseite:
  - **Üben:** Note→Name, Note→Griff und Griff→Note gemischt.
  - **Spielen:** mit Mikrofon. **Seit 19.11.2026 das Notenband** (`docs/app-notenband.md`): neue Töne
    einzeln vorgestellt, danach eine durchlaufende Notenzeile, die auf jeden Ton wartet. Endet nach 3 Minuten
    oder 50 Tönen (einstellbar, „Notenband“/„Töne“), am Ende des laufenden Abschnitts. Was unten zu
    Sitzungen, Karten und Folgen beim Spielen steht, gilt seitdem nur noch, soweit es das Notenband übernimmt
    (Vorstellung, Wertung je Ton und Abschnitt, Wechsel, Stufenlied-Abschnitte, Erkennung).
- Jeder Knopf zeigt die Zahl der fälligen Karten seiner Art.
- Eine Sitzung endet nach **5 Minuten oder 20 Karten**, je nachdem, was zuerst eintritt (beides
  einstellbar). Die angefangene Karte wird noch zu Ende gespielt.
- **Zusammensetzung**, in dieser Reihenfolge:
  1. **Fällige Karten**, die am längsten überfälligen vorn.
  2. **Neue Karten** der freigeschalteten Töne, **höchstens 6 je Sitzung**. Vor der ersten Karte
     eines neuen Tons kommt dessen Vorstellung (Abschnitt 4).
  3. **Zusatzkarten**, bis die Sitzung voll ist: zufällige Karten der freigeschalteten Töne,
     schwache Töne häufiger, ebenso **Töne, die die nächste Stufe aufhalten** (zählen fürs
     Freischalten und sitzen noch nicht, also unter 8 Punkten, Abschnitt 3; seit 15.11.2026 auf Rückmeldung:
     „Ich hänge seit Ewigkeiten auf Stufe 4, nur weil ein Ton bei 17/20 hängt.“ Mit Gewicht 1 kam dieser
     Ton nur in jeder achten Zusatzkarte, und bis ein alter Fehler aus den letzten 20 fiel, vergingen viele
     Sitzungen). Gewicht je Ton: 1, schwach +2, aufhaltend +2 – also dreifach, wenn eins davon zutrifft,
     fünffach bei beidem. So bleibt ein schwacher Ton vorn, auch wenn alle Töne aufhalten (Stufe 1, nach
     dem Senken einer Stufe). Zusatzkarten zählen für Trefferquote und Sicherheit (Abschnitt 3),
     **verändern aber keine Fächer und Termine.**
     **Etwa jede zweite Zusatzkarte ist eine Tonfolge** (seit 14.11.2026, `docs/app-tonfolgen.md`;
     abwechselnd, nicht gehäuft), **beim Spielen drei von vier** (seit 15.11.2026, `docs/app-uebungen.md`;
     dort in Reihe, ohne Abwechseln): mehrere Töne hintereinander lesen bzw. spielen (Abschnitt 4). Sie gibt
     es, sobald in der Spur mindestens 5 Töne vorgestellt sind; sonst bleibt der Platz eine Zusatzkarte.
     Eine Tonfolge ist keine Leitner-Karte, zählt in „7 von 20“ und für die Kartengrenze als **eine**
     Position und im Ergebnis als richtig, wenn alle Töne richtig waren; jeder falsche Ton kommt in
     „Schwierig waren“. Fällige und neue Karten bleiben wie sie sind – **außer beim Spielen** (seit
     15.11.2026, Rückmeldung: „voll oft einzelne Töne … finde ich langweilig“): Dort wird jede **fällige**
     Karte eine Folge, die ihren Ton enthält (an zufälliger Stelle); nach der Folge wird die Karte im
     Leitner-System gewertet, richtig nur, wenn ihr Ton an allen Stellen richtig war. Ist ihr Ton gesperrt
     (Stufe gesenkt) oder gibt es noch keine Folgen, bleibt sie eine Karte. Neue Karten bleiben Einzeltöne.
     Dazu je Sitzung ein **Wechsel-Drill** (der mittlere Folge-Platz der Zusatzkarten): zwei Töne im Wechsel,
     6 lang, „Wechsle ruhig hin und her.“ Das Paar: schwierige Griffwechsel zuerst (ab 2 Fehlern in den
     letzten 10 Versuchen, gemerkt in `pairs`), sonst ein Nachbarpaar (höchstens große Terz) mit
     Gegenbewegung (ein Finger hebt, ein anderer setzt auf, wie h¹ → c²). Ein Versuch ist jeder Übergang
     in einer gespielten Folge von einem richtig gespielten Ton zum nächsten (nach „Weiß nicht“ nur die
     wirklich versuchten).
- Derselbe Ton kommt nie zweimal direkt hintereinander. Sonst würde die Auflösung der einen Karte
  die Antwort der nächsten verraten.
  Das gilt auch an der Grenze zu einer Tonfolge: Die Karte danach fragt nicht ihren letzten Ton ab, und
  eine Folge beginnt nicht mit dem Ton der Karte davor.
- **Fehler in der Sitzung:**
  - Eine falsch beantwortete Karte kommt nach 2–3 anderen Karten nochmal, höchstens zweimal.
  - Diese Wiederholungen zählen nicht zur Kartengrenze, nicht zur Trefferquote und ändern das Fach
    nicht.
  - Steht beim Sitzungsende noch eine Wiederholung aus, entfällt sie.
  - Eine Tonfolge mit Fehler kommt nach 2–3 anderen Schritten **einmal** wieder (ungewertet, wie bei
    Karten). Diese Wiederholung darf direkt nach einer anderen Folge stehen.
- **Vertippt** (seit 15.11.2026, auf Rückmeldung: „Die meisten Fehler kommen wegen Tippfehlern
  zustande.“): Nimmt den letzten Tipp zurück, und sie tippt neu – es geht **nicht** weiter (zuerst sprang
  die App nach „Vertippt“ zur nächsten Aufgabe; Rückmeldung: „kann nicht korrigieren“). Nur beim Lesen
  und nur für getippte Antworten (nicht nach „Weiß nicht“, nicht beim Spielen).
  - **Karte:** Nach einer falschen Antwort steht „Vertippt“ neben „Weiter“. Die Antwort wird ganz
    zurückgenommen (Verlauf samt der dadurch verdrängten ältesten Antwort, Sicherheit, Fach, Übungstag, Stufe und
    Meldung, Wiederholung, „Schwierig waren“, Zähler), die Karte ist wieder offen. Die neue Antwort wird
    ganz normal gewertet, auch falsch.
  - **Tonfolge:** „Vertippt“ steht links in der Zeile von „Weiß nicht“, sobald eine Note getippt ist (vorher unsichtbar,
    damit nichts verrutscht), und nimmt den letzten Tipp zurück – mehrmals hintereinander bis zur ersten
    Note. Gewertet wird erst am Ende der Folge; das Ergebnis erscheint mit dem letzten Tipp. Hat die Folge
    einen Fehler, steht „Vertippt“ auch dort: Es nimmt die Wertung der ganzen Folge zurück und macht sie ab
    der ersten falschen Note wieder auf (die Tipps danach sind mit weg, sie tippt von dort weiter).
    „Weiß nicht“ steht dabei mittig wie auf den Karten, „Vertippt“ ganz links (seit 15.11.2026, wie im
    Fehlerfeld; vorher rechts daneben – Rückmeldung: „Das sollte einheitlich sein.“).
  - Nur solange die Karte bzw. Folge da ist; danach nicht mehr. Die App vertraut ihr hier: Wer es
    ausnutzt, betrügt nur sich selbst.
- **Abbrechen mit ×:** Bereits beantwortete Karten bleiben gewertet, alles andere bleibt unverändert.
- **Nichts fällig, nichts neu:** Der Knopf heißt dann „Weiter üben“ bzw. „Weiter spielen“, darunter
  „Fälliges erledigt · zählt für Stufe n“, auch wenn Spielen gerade an der Lesen-Stufe ansteht (die
  Antworten zählen trotzdem, und Spielen schaltet frei, sobald Lesen steigt). Auf der letzten Stufe:
  „Fälliges erledigt · alle Stufen erreicht“. Die Sitzung besteht dann nur aus Zusatzkarten. Bis 14.11.2026 hieß er „Trotzdem üben“ mit
  „Für heute alles erledigt“; das klang, als brächte Weiterüben nichts, obwohl Zusatzkarten für die
  Trefferquote und Sicherheit und damit fürs Freischalten zählen.

## 2. Karten und Wiederholung (Leitner)

- Eine Karte ist eine Kombination aus Ton und Übungsart.
- Sechs Fächer:

  | Fach | wieder fällig |
  |---|---|
  | 1 | in der nächsten Sitzung |
  | 2 | nach 1 Tag |
  | 3 | nach 3 Tagen |
  | 4 | nach 7 Tagen |
  | 5 | nach 14 Tagen |
  | 6 | nach 30 Tagen |

  „Nach n Tagen“ wird in Kalendertagen der lokalen Zeitzone gezählt.
- Richtig: ein Fach höher, Fach 6 bleibt Fach 6. Falsch: Fach 1.
- Eine neue Karte wird bei ihrer ersten Antwort einsortiert: richtig in Fach 2, falsch in Fach 1.
- **Als bekannt angenommene Karten** (Startpunkt, seit 14.11.2026, `docs/app-startpunkt.md`): Wer bei einem
  späteren Meilenstein beginnt, bekommt für die Töne davor Karten in **Fach 3**, gestaffelt fällig ab
  morgen, höchstens 3 je Spur und Tag (die Töne nahe am Startpunkt zuerst). Als „Tag der letzten Antwort“
  steht dabei der Tag, der zu diesem Termin passt.
- **Serie:** die Kalendertage in Folge mit mindestens einer gewerteten Antwort, egal welcher Art.
  - Hat sie heute noch nicht geübt, zählt die Serie bis gestern und bleibt stehen. Der heutige Punkt
    bleibt offen.
  - Die Wochenpunkte zeigen Mo–So der laufenden Woche.

## 3. Fortschritt: zwei getrennte Spuren

- **Lesen** (die drei Tipp-Übungen zusammen) und **Spielen** haben jeweils eine eigene Stufe.
- **Trefferquote eines Tons** in einer Spur: Anteil richtig unter seinen letzten 20 gewerteten
  Antworten. Gewertet sind normale Karten und Zusatzkarten, aber keine Wiederholungen und keine
  Vorstellungen.
  - **Tonfolgen** (seit 14.11.2026): Jeder Ton einer Folge zählt für seine Trefferquote, aber **jeder
    Ton höchstens einmal je Folge**. Kommt er mehrfach vor, ist er richtig, wenn er an allen Stellen
    richtig war. Fächer und Termine bleiben unberührt (wie bei Zusatzkarten). Danach läuft die Prüfung
    fürs Freischalten wie nach jeder Karte.
- **Sicherheit eines Tons** in einer Spur (seit 15.11.2026): Punkte von 0 bis 10. Jede gewertete Antwort
  (dieselben wie bei der Trefferquote) gibt **richtig +1, falsch −2**. Gespeichert je Spur und Ton; wo
  der Wert fehlt (ältere Daten), wird er aus den gespeicherten Antworten nachgerechnet (ab 0), bis die
  nächste gewertete Antwort des Tons ihn speichert.
- **Freischalten:** Die nächste Stufe einer Spur kommt automatisch, sobald *jeder* freigeschaltete Ton
  dieser Spur **mindestens 8 Punkte** hat. Ein neuer Ton braucht also 8 richtige Antworten; ein Fehler
  kostet höchstens 2 weitere richtige (nahe 0 weniger). Ein voller Ton (10) übersteht einen Ausrutscher (8).

  Bis 15.11.2026 galt: mindestens 10 der letzten 20 Antworten, davon **90 %** richtig. Geändert auf
  Rückmeldung: „Wenn ich 19 mal d² richtig mache und dann aus Versehen falsch, muss ich noch 19 weitere
  Male d² richtig machen, damit ich weiterkomme. Das ist doch Irrsinn.“ Im Fenster der letzten 20 kostete
  ein Fehler je nach seiner Lage nichts oder bis zu 18 weitere richtige Antworten, und bei 17 von 20
  änderte eine richtige Antwort oft gar nichts (sie verdrängte eine ältere richtige). Auch Fehler aus der
  Zeit, als der Ton neu war, hingen 20 Antworten lang nach. Vorbild: Lern-Apps, in denen ein Fehler einen
  festen, kleinen Betrag kostet (Khan Academy: eine Stufe runter) und die Wiederholung das Behalten
  prüft (Anki). Bewusst in Kauf genommen: Auf Dauer hält ein Ton mit etwa 2 von 3 richtig seine Punkte –
  ob er sitzt, prüfen die fälligen Karten (Abschnitt 2), und schwache Töne kommen weiter häufiger dran.

  Bis 14.11.2026 galt zusätzlich: Antworten an mindestens 2 verschiedenen Kalendertagen unter diesen
  letzten 20. Gestrichen auf Rückmeldung: „Ich würde gerne weiter üben, doch für heute kann ich nichts
  mehr erreichen. Fleißige Lerner werden ausgebremst. Wiederholt werden kann ja am nächsten Tag
  trotzdem.“ Wer an einem Tag viel übte, verdrängte außerdem die Antworten vom Vortag aus den letzten
  20 und blockierte sich so selbst. Ob die Töne auch am nächsten Tag sitzen, prüfen die fälligen Karten
  (Abschnitt 2): Jede richtig beantwortete Karte kommt nach 1, 3, 7 … Tagen wieder.

  Die Prüfung läuft nach jeder Antwort. Die Meldung („Lesen · Stufe 2 erreicht · Neu: c² und d²“)
  erscheint am Sitzungsende, und die neuen Töne kommen ab der nächsten Sitzung. Bis 15.11.2026 stand
  dort nur „Stufe 2“; auf Rückmeldung geändert, weil sich das wie „Stufe 2 geschafft“ las und die neuen
  Töne dann wie Töne erst der Stufe danach (fis¹ gehört zu Stufe 4, nicht 5).
- **Spielen kann Lesen nie überholen:** Die Spielen-Stufe ist höchstens so hoch wie die Lesen-Stufe.
- **Von Hand:** In den Einstellungen lässt sich jede Spur verstellen.
  - Spielen bleibt dabei auf die Lesen-Stufe begrenzt. Wird Lesen unter Spielen gesenkt, sinkt Spielen
    mit.
  - Nach einem Senken zählen für das Freischalten nur Antworten ab diesem Zeitpunkt. Sonst würde die
    Stufe sofort wieder steigen.
  - Daten von Tönen, die dadurch wieder gesperrt sind, bleiben erhalten.
  - Senken unter den Startpunkt zieht den Startpunkt mit; Erhöhen von Hand lässt ihn stehen (die Töne der
    übersprungenen Stufe kommen dann als neue Töne mit Vorstellung).
- **Startpunkt** (seit 14.11.2026, Plan und Begründung in `docs/app-startpunkt.md`): Fünf Meilensteine
  „Ich kann schon …“, Start jeweils die Stufe danach – Ganz von vorn (Start 1), Linke Hand: g¹ bis d² (3),
  Erste Oktave: c¹ bis e², mit fis¹ (7), Hohe Töne bis c³, mit cis² (9), Alle Töne von c¹ bis c³, auch b, es
  und gis (12; Spielen dann ganz oben, auch Stufe 11 bekannt). Wählbar für Lesen und Spielen gemeinsam (Standard), nur Lesen oder nur Spielen
  (Spielen höchstens bis zur Lesen-Stufe).
  - Die Töne vor dem Startpunkt gelten als bekannt: als vorgestellt vermerkt, Karten in Fach 3 (Abschnitt 2).
  - **Fürs Freischalten zählen nur die Töne ab dem Startpunkt** (bei „Hohe Töne bis c³“ zunächst nur b¹ und es¹).
    Ohne Startpunkt (ältere Daten) gilt Stufe 1 – alles wie bisher.
  - Zurückgehen (auch „Ganz von vorn“): Zählung fürs Freischalten beginnt neu; Töne ab dem neuen
    Startpunkt, die nie wirklich beantwortet wurden, werden wieder ganz neu (mit Vorstellung). Töne mit
    Antworten behalten Karten und Antworten. Alles löschen bleibt „Alles zurücksetzen“.
- **Stufen** (die Stufe „Rest“ aus dem Auftrag ist auf Wunsch in vier Stufen geteilt):

  | Stufe | Töne | Anmerkung |
  |---|---|---|
  | 1 | h¹ a¹ g¹ | |
  | 2 | c² d² | |
  | 3 | e¹ d¹ | |
  | 4 | fis¹ | |
  | 5 | e² f¹ | |
  | 6 | c¹ | |
  | 7 | cis² f² g² | |
  | 8 | a² h² c³ | hohe Stammtöne |
  | 9 | b¹ es¹ | häufigste ♭-Töne |
  | 10 | cis¹ gis¹ fis² | ♯-Töne |
  | 11 | es² gis² b² | schwierige hohe Griffe |
  | 12 | dis¹ dis² as¹ as² ais¹ ais² | andere Schreibweisen, **nur Lesen** |

  Lesen hat also 12 Stufen, Spielen 11.
- Stufen haben feste Kennungen (z. B. `hoch-stamm`), nicht nur Nummern, damit sich die Einteilung
  später ändern lässt.
- **Andere Schreibweisen (Stufe 12):**
  - Nur dis, as und ais (keine des, ges).
  - Nur in Note→Name und Note→Griff, nicht in Griff→Note: Ein Griff hätte sonst zwei richtige
    Antworten. Auch nicht beim Spielen, weil der Klang derselbe ist.
  - Der Griff ist jeweils der des Partners in der Tabelle (dis¹ = es¹, as¹ = gis¹, ais¹ = b¹).
- **Kapitel** (seit 15.11.2026, `docs/app-uebungen.md`; Frage: „Wieso gibt es 11 Stufen, wenn es nur 4
  Meilensteine gibt?“): Die Meilensteine des Startpunkts teilen die Stufen in vier Kapitel – 1 Linke Hand
  (Stufen 1–2), 2 Erste Oktave (3–6), 3 Hohe Töne (7–8), 4 Alle Töne (9–11, Lesen bis 12). Die Stufen
  bleiben die Lernschritte (wenige neue Töne auf einmal, öfter „nächste Stufe“). Die Anzeige der Kapitel je
  Spur auf der Fortschrittsseite ist mit dieser am 16.11.2026 entfallen; sichtbar sind die Meilensteine nur
  noch beim Startpunkt.
  Logik `app/src/srs/chapters.ts`.
- **Stufenlieder** (seit 15.11.2026): je Stufe ein Heft-Lied, das mit ihr spielbar wird – 1 Übung 1 (aus den
  „Ersten Übungen“ des Hefts, nur h¹ a¹ g¹), 2 Hänschen
  klein, 3 Bi-Ba-Butzemann, 4 Alle Vögel sind schon da, 5 Alle meine Entchen, 6 Kling, Glöckchen, 7 Alle
  Jahre wieder, 9 Innsbruck, ich muss dich lassen, 10 Greensleeves, 11 Musette; Stufe 8 hat keins
  (dort kommen die Abschnitte aus dem Lied von 7). Beim Spielen ist etwa jede vierte Folge der Zusatzkarten
  ein **Abschnitt** davon („Aus „Hänschen klein“ – spiel diese Töne.“): geteilt an Atemzeichen und Pausen,
  als Taktbereich von höchstens 2 Takten, 3–10 Töne, nur vorgestellte Töne; Tonwiederholungen wie im Lied.
  Gezeigt als **Ausschnitt des Notenbilds mit Rhythmus und Liedtext** (Vorzeichnung und Taktart wie im
  Heft, so groß, dass zwei Takte in eine Zeile passen); die aktuelle Note markiert, getroffene grün,
  falsche rot. „Anhören“ spielt ihn im Grundtempo des Lieds. Gewertet nur die Töne (Warte-Wertung), je Ton
  einmal; ändert die Länge der Folgen nicht.
  Im Ergebnis bei einer neuen Spielen-Stufe „Jetzt kannst du *Hänschen klein* ganz spielen.“ mit Link auf
  die Liedseite (der Hinweis „Lied dieser Stufe“ auf der Fortschrittsseite ist mit dieser entfallen).

## 4. Übungsarten im Detail

- **Vorstellung neuer Töne:** Vor der ersten Abfrage eines neuen Tons erscheint eine Vorstellungskarte
  mit Note, Name, Griffbild und einem Satz zur Lage.
  - Beispiele für den Satz: „c² liegt im dritten Zwischenraum“, „c¹ hat eine eigene Hilfslinie unter
    den Linien“.
  - Dazu ein kurzer Griff-Tipp, wo er hilft, z. B. „Daumen nur einen Spalt offen“. Diese Tipps werden
    je Ton von Hand formuliert.
  - Knopf „Verstanden“.
  - In der Spielen-Spur bittet die Karte zusätzlich, den Ton einmal zu spielen. Die App zeigt, was sie
    hört, und es geht weiter, wenn der Ton stimmt oder bei „Weiter“.
  - Eine Vorstellung zählt nicht als Antwort.
- **Alle Antwortknöpfe in einer Zeile, höchstens 5** (seit 15.11.2026, `docs/app-uebungen.md`; vorher
  Note→Name ab Fach 3 acht Namen in zwei Reihen und Notenzeilen 2×2 – Rückmeldung: „finde ich recht
  schwer, mich zurechtzufinden“). Gemessen: 5 Griffbilder passen auf jedem Handy hoch und quer bequem,
  6 werden auf kleinen Handys eng.
- **Note→Name:**
  - In Fach 1 und 2: 4 Namen.
  - Ab Fach 3: **5 Namen** (bis 15.11.2026: 8). Gibt es nicht genug passende Töne, entsprechend
    weniger, mindestens 4.
  - Die Knöpfe stehen nach Tonhöhe geordnet.
- **Note→Griff:** 4 Griffbilder, ab Fach 3 **5**. **Griff→Note:** ein Griffbild, zur Wahl 4 kleine
  Notenzeilen in einer Zeile.
- **Falsche Antworten möglichst verwechselbar:** Nachbartöne, dieselbe Note mit ♯/♭, ähnliche Griffe
  (wenige Löcher anders), derselbe Ton in der anderen Oktave.
  - Ausnahme (seit 15.11.2026): Sind die Antworten **Namen** (Note→Name, Tonfolge), nie derselbe Name in
    der anderen Oktave (bei d¹ kein d²). Die kleine Oktavzahl übersieht oder verliest man leicht, und welche
    Oktave gemeint ist, zeigt die Notenzeile ohnehin. Bei Griffen und Notenzeilen bleibt die andere Oktave.
  - Reichen die freigeschalteten Töne nicht, kommen Töne aus späteren Stufen dazu. Diese werden selbst
    nie abgefragt.
  - Nie zwei Möglichkeiten mit demselben Griff und nie zwei Schreibweisen desselben Tons.
- **Tonfolge** (seit 14.11.2026, Einzelheiten in `docs/app-tonfolgen.md`), in Lesen und Spielen:
  - Töne: nur die in dieser Spur schon vorgestellten und freigeschalteten, keine anderen Schreibweisen.
    Melodisch statt zufällig: nach Tonhöhe geordnet, meist der Nachbarton, oft eine Terz, selten ein
    größerer Sprung (höchstens eine Quinte); Halbtonschritte bevorzugt (f¹–fis¹, h¹–c² …); nie derselbe Ton
    zweimal direkt hintereinander (zu leicht; später in der Folge darf er wiederkommen, z. B. d¹ g¹ d¹ –
    geändert am 14.11.2026, vorher gab es Tonwiederholungen); schwache und aufhaltende Töne häufiger (wie bei Zusatzkarten); in
    einer Sitzung keine Folge zweimal. Erzeugt in `app/src/srs/sequences.ts`.
  - Länge: Beginn mit 4 Tönen (bei genau 5 Tönen 3 oder 4), nach zwei fehlerfreien Folgen in Reihe +1,
    nach einer fehlerhaften −1, 2 bis 6 Töne, ab Stufe 3 bis 8 (seit 19.11.2026; vorher Beginn 3, bis 5,
    ab Stufe 8 bis 6). Griffbilder → Namen höchstens 5. Gilt nur innerhalb der Sitzung.
  - Oben eine breite Notenzeile mit allen Noten (ganze Notenköpfe ohne Takt und Hals), **Vorzeichen an
    jeder Note**. Die aktuelle Note hat einen feinen Strich darunter; darunter wachsen die Namen mit.
  - **Lesen** („Wie heißen diese Noten? Der Reihe nach.“): Namenknöpfe nach Tonhöhe, alle Töne der Folge
    plus verwechselbare, zusammen bis zu **5** in einer Zeile, mindestens **einer** nicht aus der Folge
    (bis 15.11.2026: bis 8, mindestens 2). Darum hat eine Folge beim Lesen **höchstens 4 verschiedene
    Töne**; längere Folgen wiederholen Töne. Unter jeder Note steht *ihre Antwort*: richtig grün, falsch
    rot (der getippte Name), weiter mit der nächsten.
  - **Die Folge erbt die Übungsart** der Karte auf ihrem Platz (seit 15.11.2026; vorher waren alle
    Lese-Folgen Noten → Namen, und Griff-Karten verloren die Hälfte ihrer Plätze):
    Note→Name → **Noten → Namen**; Note→Griff → **Noten → Griffe** („Welche Griffe sind das? Der Reihe
    nach.“, bis zu 5 Griffbilder gemischt, unter der Note der Name des getippten Griffs, im Fehlerfeld die
    richtigen Griffe klein mit Namen, falsche rot); Griff→Note → **Griffbilder → Namen** („Welche Töne
    sind das? Der Reihe nach.“, oben statt der Notenzeile die Griffbilder der Folge, **höchstens 5**,
    darunter Strich und getippter Name; Namenknöpfe wie oben).
  - **Spielen** („Spiel diese Töne nacheinander.“, darunter „Ich höre“): gewertet wie das Mitspielen im
    Warte-Modus (wartet auf jede Note, Tonwiederholung braucht einen neuen Einsatz, Übergangsklänge beim
    Fingerwechsel zählen nicht, Oktave zu hoch nur ein Hinweis), mit Toleranz, Haltedauer und Klarheit
    (0,9) wie bei der Spielen-Karte und Stimmton und Werten der aktiven Flöte. Falscher Ton: Note rot,
    darunter der (erste) falsch gespielte Ton, „Du spielst d²“, die Markierung wartet weiter auf den richtigen Ton; mit Kopfhörern erklingt kurz der
    richtige.
  - Nach der letzten Note wie bei Karten: ganz richtig kurz „Richtig“ und von selbst weiter, sonst ein
    rötliches Feld, alles mittig: „Nicht ganz“ und die ganze richtige Folge (falsche Töne rot) – so stehen
    oben ihre Antworten, unten die Lösung. Kein Griffbild, kein Hinweistext. Darunter „Weiter“. Beim Spielen zusätzlich „Anhören“ (spielt die Folge einmal vor; nach „Richtig“ hält
    es das automatische Weitergehen an).
  - „Weiß nicht“ löst die restlichen Noten auf; sie zählen als falsch, unter ihnen steht nichts.
- **„Weiß nicht“:** Bei jeder Übungsart gibt es einen kleinen Knopf „Weiß nicht“. Er zeigt die
  Auflösung und zählt als Fehler.
- **Notennamen:** Deutsch (c d e f g a h, cis, es, b …), immer mit Oktavzahl.
  - Die Schreibweise in der Notenzeile folgt dem Namen: es¹ mit ♭, cis¹ mit ♯, b¹ mit ♭.
  - Was die App beim Spielen und im Stimmgerät *hört*, benennt sie immer mit der Schreibweise der
    Grifftabelle (cis, es, fis, gis, b).
- **Spielen:**
  - Die Note wird gezeigt, die App hört zu (Bibliothek „pitchy“).
  - Die Sopranflöte klingt eine Oktave höher als notiert: notiertes c¹ ≈ 523,25 Hz bei a = 440 Hz.
    Erwartet wird im Stimmton der aktiven Flöte (seit 14.11.2026, siehe „Stimmton je Flöte“ unten).
  - **Richtig:** Der gesuchte Ton klingt 0,3 s stabil innerhalb der Toleranz (Standard ±40 Cent).
  - **Falsch:** Ein anderer Ton klingt 0,3 s stabil.
    - Gewertet wird erst ab einem neuen Toneinsatz nach der Kartenanzeige, also nach Stille oder einem
      Tonwechsel und frühestens 400 ms nach der Anzeige. Ein Nachklang der vorigen Karte zählt so nicht.
    - Ein Fehler wird höchstens einmal je Karte gewertet. „Erst falsch, dann richtig“ ist ein Fehler.
    - Die App zeigt dann „Du spielst a¹“ und den Namen des gesuchten Tons. Die Nutzerin spielt
      weiter, bis der richtige Ton kommt, oder tippt „Weiter“.
  - **Weiß nicht:** Der Name erscheint, und sie darf den Ton danach spielen. Es zählt als Fehler.
  - **Erkennung, damit nichts ungerecht gewertet wird:**
    - Tonhöhe nur, wenn pitchy eine Klarheit von mindestens etwa 0,9 meldet und die Lautstärke über
      einer Schwelle liegt.
    - Beim Mitspielen seit 19.11.2026 feiner gemessen (≈ 5 ms) und notengestützt: Nahe dem erwarteten
      Ton genügt eine Klarheit ab 0,7 (`docs/erkennung.md`). Die Übung bleibt bei 25 ms und 0,9.
    - Messfenster (`app/src/audio/mic.ts`): die jüngsten 1024 Samples (≈ 21 ms bei 48 kHz), Messung
      alle 25 ms. Bis zum 14.11.2026 waren es 2048 Samples (≈ 43 ms); Rückmeldung: „Wenn ich G, A und H
      schnell im Wechsel spiele, wird oft GIS oder eine andere Zwischennote erkannt“ (im Stimmgerät kurz
      nach dem Wechsel, dann der richtige Ton). Ein Fenster, das einen Tonwechsel überspannt, liefert
      einen Wert zwischen beiden Tönen, mit voller Klarheit. Weil das kürzere Fenster kürzer ist als der
      Messabstand, kann ein Wechsel nur noch eine Messung verfälschen, nie zwei in Folge.
      - Synthetisch gemessen (Flötenklang mit Obertönen und Rauschen, Wechsel an zufälliger Stelle):
        Wechsel mit Zwischenwert 61 % → 31 %, mit zwei Zwischenwerten in Folge 2 % → 0 %.
        In Chromium über den echten Audio-Weg: etwa halb so viele Zwischenwerte, keine zwei in Folge
        mehr (vorher bei 6–30 % der Wechsel).
      - Genauigkeit und Klarheit bleiben für c¹–d³: Die Sopranflöte klingt ab 523 Hz, also mindestens
        11 Perioden im Fenster. Fehler höchstens wenige Cent (bei starkem Rauschen bis 7 statt 6),
        Klarheit eines Flötentons weiter über 0,97. Die Klarheit fällt bei beiden Fenstern erst bei sehr
        starkem Rauschen unter 0,9, an derselben Stelle – die Schwelle 0,9 bleibt.
      - Messabstand und Verzögerungsausgleich im Takt (damals 50 ms, seit 14.11.2026 120 ms bzw. am Gerät
        abgeglichen, siehe `docs/app-lieder.md`) bleiben. Der Messwert liegt jetzt etwa
        10 ms weniger zurück; das liegt in der Spanne, die der Takt-Modus verträgt.
    - Nur Frequenzen zwischen etwa 480 und 2300 Hz gelten (damals für c¹–c³; d³ klänge mit ≈ 2349 Hz darüber, die Mikrofon-Erkennung ist aber entfallen).
    - Ein Oktavfehler, also derselbe Ton eine Oktave daneben, wird erst bei besonders hoher Klarheit
      als falsch gewertet.
    - Glättung (`app/src/audio/smooth.ts`, Rückmeldung vom 14.11.2026: „der Ton wackelt zu viel“):
      Klarheit und Bereich werden weiter je Messung geprüft; unklare Messungen zählen als „kein Ton“.
      - Stabilitätsprüfung vor dem Median (Rückmeldung „GIS zwischen G und A“): Eine gültige Messung
        zählt nur, wenn sie mit mindestens einer direkt benachbarten (davor oder danach) auf etwa
        35 Cent übereinstimmt. Sonst gilt sie als unstet und wie eine unklare Messung, also „kein Ton“
        (und kann wie ein Aussetzer überbrückt werden, siehe unten). Ein einzelner Übergangswert beim
        Tonwechsel verschwindet so, ein echter Ton (mindestens zwei Messungen) nicht.
        - Vibrato ±30 Cent bei 5 Hz ändert sich von Messung zu Messung um höchstens 24 Cent und geht
          durch.
        - Sind beide Nachbarn ungültig (eine Messung zwischen zwei Aussetzern), gibt es nichts zu
          vergleichen; sie zählt wie bisher. Ein Übergangswert liegt immer zwischen zwei Tönen.
        - Ohne zusätzliche Verzögerung: Der Median wartet ohnehin auf die Messungen danach. Nur die
          jüngste Messung im Median-Fenster hat noch keinen Nachfolger und zählt dort vorläufig.
        - Im Mitspielen und in der Übung ist ein Übergangswert damit weder ein falscher Ton noch ein
          neuer Einsatz (25 ms Lücke) und erscheint nicht als „Du spielst gis¹“. Die erkannte Zeit im
          Takt ändert sich nicht (der Übergangswert lag ohnehin außerhalb der Toleranz).
      Die gültigen Messungen gehen durch einen Median über mehrere Messungen (mittig, entfernt
      Ausreißer wie einzelne Oktavsprünge, statt sie zu mitteln), danach je nach Anzeige durch eine
      Zeitkonstante.
      - Spielen-Übung: Median über 5 Messungen (≈ 125 ms), keine Zeitkonstante.
      - Mitspielen (beide Arten): Median über 3 Messungen (≈ 75 ms), keine Zeitkonstante, damit auch
        Sechzehntel erkannt werden.
      - Stimmgerät: Median über 5 Messungen und Zeitkonstante 175 ms für Zeiger und Cent. Der Zeiger
        gleitet zusätzlich 0,1 s nach.
        - Notenname: Er wechselt nur, wenn der neue Ton ununterbrochen anliegt. Bei einem klaren
          Wechsel (mehr als 60 Cent vom angezeigten Ton) sind das 3 Messungen in Folge (≈ 50 ms), knapp
          an der Mitte zwischen zwei Tönen (bis 60 Cent) 100 ms. Früher galt ein klarer Wechsel sofort,
          dadurch erschien jeder kurze Übergangswert als Name.
        - Ein echter Tonwechsel erscheint so zwei Messungen (50 ms) nach seiner ersten Messung.
        - Solange ein klarer Wechsel abgewartet wird, bleiben Zeiger und Cent stehen und werden nicht
          an den Rand gezogen.
        - Nach Stille (ab 50 ms ohne Ton) gilt der nächste Ton sofort.
      - Neubeginn nach 50 ms ohne Ton und bei einem klaren Tonwechsel (über 70 Cent): Der Wert
        springt sofort, Töne verschmieren nicht ineinander.
      - Einzelne Aussetzer werden überbrückt: Eine Messung ohne gültigen Ton (unklar, zu leise oder
        außerhalb des Bereichs, z. B. ein Oktavsprung über 2300 Hz bei d²), also eine Lücke unter
        50 ms, zählt als der umgebende Ton, wenn davor und danach derselbe Ton klingt. Sie startet
        weder die Haltedauer noch die Anzeige neu und unterbricht im Takt die erkannte Zeit nicht.
        Ab 50 ms ohne Ton gilt es wie bisher als Stille bzw. neuer Einsatz. Für den neuen Einsatz
        über einen Lautstärke-Einbruch zählt eine überbrückte Messung nicht.
      - Die geglätteten Messungen behalten ihren Zeitpunkt und kommen nur um den halben Median
        später an (25 bzw. 50 ms). Haltedauer, neuer Einsatz, Nachklang-Schutz und der
        Verzögerungsausgleich im Takt bleiben dadurch unverändert. Lautstärke und Stille gehen
        ungeglättet durch.
  - **Flötenprofil** (seit 14.11.2026, Befund am Gerät: günstige Flöte etwa 30 Cent zu tief, die
    Stimmton-Einstellung half nur bedingt – 437 Hz „zu hoch“, 436 „zu tief“, weil die Töne einzeln
    verschieden abweichen): Je Flöte wird je Ton gespeichert, wie weit er vom Stimmton *der Flöte* abweicht
    („Flöte einstellen“, siehe 6.; beim Mitspielen langsam nachgeführt). In der Spielen-Übung wird die
    Abweichung des gesuchten Tons herausgerechnet: Die Toleranz (±40 Cent) gilt relativ zu diesem Wert, und
    „Ich höre a¹ ±0 Cent“ heißt „genau wie a¹ auf deiner Flöte“. Der gehörte Ton ist der nächste Ton
    *dieser* Flöte (`correctPitch` in `app/src/audio/flute-profile.ts`). Noch nicht gemessene Töne liegen
    beim Stimmton der Flöte (0). Die Übung führt selbst nichts nach (zu wenige, zu kurze Töne).
  - **Stimmton je Flöte** (seit 14.11.2026, Wunsch der Nutzerin: „Was ist, wenn ich weiß, dass meine neue
    Flöte auf 442 Hertz gestimmt ist, aber nicht weiß, auf welchen Stimmton genau meine Kinderflöte gestimmt
    ist?“). Die frühere Einstellung „Stimmton“ für alle (`settings.tuningHz`) entfällt; jede Flöte hat
    `tuning: { hz, known }` (Rechnung an einer Stelle: `app/src/music/tuning.ts`).
    - **Bekannt:** Sie trägt ihn ein (Wahl 440/442/443 Hz, sonst mit + und − in 1-Hz-Schritten, 415–466 Hz).
      Die Angabe ist der Bezug und wird nie von selbst überschrieben – sie ist aber nur der Startwert: Die
      Werte je Ton werden genauso gemessen, gespeichert und angewandt wie bei „unbekannt“ (eine „442er“ kann
      real 442,5 Hz haben, einzelne Töne ±10–20 Cent).
    - **Unbekannt:** „wird beim Einstellen ermittelt“ – der Stimmton ist der Median der absoluten Lagen aller
      gemessenen Töne (die Werte liegen dann um 0), angezeigt auf 0,5 Hz gerundet („etwa 432,5 Hz“). Er wird
      nach jeder Messung beim Einstellen und nach jedem vollständigen Mitspiel-Durchgang neu ermittelt.
      Solange nichts gemessen ist, nimmt die App 440 Hz an.
    - **Werte je Ton** sind relativ zum Stimmton der Flöte („e¹ −15“ = 15 Cent tiefer, als der Stimmton der
      Flöte erwarten lässt), auf 0,01 Cent gespeichert, gemessen und nachgeführt höchstens ±49, gespeichert
      bis ±120 (damit ein Wechsel des Stimmtons die absoluten Lagen erhält). Ungemessene Töne: 0. Der frühere
      Rückfall „Median der gemessenen“ entfällt, weil der Stimmton ihn abdeckt: Bei unbekanntem Stimmton ist er
      genau dieser Median; bei bekanntem gilt ihre Angabe. Nur beim Nachführen eines unbekannten Stimmtons
      folgen ungemessene Töne während des Durchgangs dem Median (dorthin rückt der Stimmton danach).
    - **Absolute Lage** eines Tons = Stimmton + Wert. Jeder Wechsel (andere Angabe, bekannt ↔ unbekannt,
      gemessenen Wert übernehmen) rechnet die Werte so um, dass die absoluten Lagen bleiben.
    - Der Stimmton der aktiven Flöte gilt **überall**: Übung (Spielen-Karten), Stimmgerät, Mitspielen,
      Vorspielen (Synth – passt mit Kopfhörern zu ihrem Spiel), Verzögerungs-Abgleich, Diagnose.
  - **Mitspielen** wertet seit dem 14.11.2026 nach eigenen, großzügigeren Regeln (nächster Halbton,
    Klarheit ab 0,85, „falsch“ erst nach 250 ms, im Takt Verzögerung 120 ms bzw. abgeglichen, Wertung nach
    Anteil im mittleren Teil der Note oder Einsatz am Notenbeginn): siehe `docs/app-lieder.md`, Abschnitt
    „Mitspielen robuster“. Übung und Stimmgerät behalten Toleranz, Haltedauer und Klarheit 0,9.
  - Laufend wird angezeigt, welchen Ton die App hört, mit Abweichung in Cent.
  - Einstellbar sind Toleranz und Haltedauer; der Stimmton gehört seit 14.11.2026 zur Flöte (Einstellungen →
    Flöte).
- **Kein Hinweistext nach einem Fehler** (geändert am 14.11.2026, vorher ein Satz aus festen Vorlagen zu
  Lage, Oktave, Vorzeichen): Der richtige Name reicht.

## 5. Rückmeldung

- **Richtig:**
  - Ein grün getöntes Feld erscheint: Häkchen und „Richtig“, darunter groß der Name. Daneben steht
    das Griffbild, Text und Bild senkrecht mittig zueinander.
  - Nach etwa 1 Sekunde geht es von selbst weiter, Tippen geht schneller.
  - Im Hochformat bleiben die Knöpfe sichtbar (der richtige hervorgehoben, die anderen blass).
    Im Querformat ersetzt das Feld die Knöpfe.
- **Falsch:**
  - Ein rötlich getöntes Feld ersetzt die Knöpfe. Darin steht alles mittig: „Nicht ganz“ (beim Spielen
    „Du spielst a¹“) und groß der richtige Name – kein Griffbild, kein Hinweistext (geändert am
    14.11.2026). Nur wo die Antwort selbst ein Bild ist, bleibt es neben dem Namen: das Griffbild bei
    Note→Griff, die Note bei Griff→Note (das Feld verdeckt die Antwortknöpfe).
  - Darunter ein großer Knopf „Weiter“, es geht nicht von selbst weiter.
  - Die Note bleibt oben stehen, sodass Note und Name zusammen sichtbar sind.
- **Keine Beschreibung in Worten, welche Löcher zu sind.** Das Griffbild reicht. Griff-Tipps gibt es
  nur bei der Vorstellung.

## 6. Seiten

- **Willkommensseite** (seit 14.11.2026): erscheint anstelle der Startseite, solange noch kein Startpunkt
  gewählt und noch nie geübt wurde (keine Sitzung, keine Karten, keine Übungstage). „Willkommen“, ein Satz,
  die ersten drei Töne als Notenzeile, Knöpfe „Von vorn beginnen“ (setzt den Startpunkt Stufe 1) und „Ich
  kann schon Noten“ (→ `#/startpunkt/neu`, Meilensteine für beide Spuren gemeinsam; nach der Wahl ersetzt die
  Startseite diesen Verlaufseintrag, und ist schon ein Startpunkt gewählt, gilt die Adresse als `#/startpunkt`
  mit Spurwahl und Hinweisen). Im Querformat stehen die
  Knöpfe nebeneinander. Auch nach „Neu beginnen“ bei unlesbaren Daten kommt sie.
- **Startpunkt** (`#/startpunkt`): Erreichbar über „Startpunkt ändern“ in den Einstellungen unter „Stufen“
  (seit 16.11.2026 nur noch dort; Zurück führt in die Einstellungen). Oben der aktuelle Stand beider Spuren, darunter
  die Wahl „Lesen und Spielen · nur Lesen · nur Spielen“ und die fünf Meilensteine als Karten: Name, „Start
  bei Stufe n“ bzw. „dein Startpunkt“ (stärker umrandet), alle enthaltenen Töne als Notenzeile nach Tonhöhe
  (neue schwarz, frühere blass, alle im selben Maßstab, höchstens 9 je Zeile) und „17 Töne · danach neu: b¹
  und es¹“. Unten „Dazwischen? Wähle den kleineren und stelle in den Einstellungen unter „Stufen“ eine Stufe
  höher.“ Antippen öffnet darunter die Bestätigung („Diese Töne gelten als bekannt …“; beim Zurückgehen
  zusätzlich, dass ungeübte Töne wieder mit Vorstellung kommen und Antworten bleiben) mit „Hier beginnen“ und
  „Abbrechen“; danach zur Startseite. Für „nur Spielen“ sind
  Meilensteine über der Lesen-Stufe ausgegraut („Erst, wenn Lesen so weit ist.“).
- **Startseite** (seit 16.11.2026 mit Tonleiter; Entwürfe abgestimmt über Artefakte, Notizen unten):
  - Titel, rechts daneben der Menüknopf; die fälligen Karten für Lesen und Spielen jeweils auf ihrem Knopf.
  - „Tage in Folge“ mit den Wochenpunkten Mo–So.
  - **Tonleiter** (`app/src/ui/ladder.ts`, gemeinsam mit der Grifftabelle): alle 31 Töne c¹–c³ (mit den
    anderen Schreibweisen) nach Tonhöhe auf einer Notenzeile. Der Violinschlüssel bleibt links stehen, die
    Töne gleiten darunter durch: wischen mit dem Finger, mit der Maus ziehen (mit Schwung) oder Mausrad;
    Pfeiltasten wandern von Ton zu Ton. Keine Legende, keine Übersichtspunkte, kein Anhören (Wunsch: ruhig).
    Darüber links „Stufe 5“ (Lesen) wie eine Tempoangabe, rechts „10 von 31 Tönen“. Farben: gelernt Tinte,
    unsicher Rot (mindestens 5 Antworten unter 80 % und unter 8 Punkten), nächste Stufe Blau (atmet leise),
    wartend Grau; der gelernte Bereich leicht hinterlegt. Unter jedem gelernten Ton zwei kleine Balken (Lesen,
    Spielen; Punkte 0–10 mit Strich bei 8), unter wartenden „St. 9“ bzw. „neu“.
  - **Karte** zum gewählten Ton darunter: kleines Griffbild, Name, „seit Stufe 3“, Punkte für Lesen und
    Spielen („5 von 10“, Balken mit Strich bei 8; ohne Antworten „noch nicht geübt“ bzw. vor dem Startpunkt
    „gilt als bekannt“) und der Griff-Tipp. Bei wartenden Tönen: „Kommt mit der nächsten Stufe. Dafür noch:
    e¹ 3 richtige, f¹ 6 richtige.“ (die Töne unter 8 Punkten; sitzen alle: „… sobald du wieder richtig
    antwortest“) bzw. „Kommt in Stufe 9, also in vier Stufen.“ Die Karte führt zur Tonseite, ebenso ein
    zweites Tippen auf den gewählten Ton. Beim Öffnen gewählt: der zuletzt gewählte Ton, sonst der erste der
    nächsten Stufe. Passt nicht alles, fällt erst der Griff-Tipp, dann die Karte weg.
  - Ersetzt die Stufenleisten und „Deine Töne beim Lesen“; die Spielen-Stufe steht nicht mehr als Zahl auf
    der Startseite. Steht Spielen an der Lesen-Grenze und ist nichts fällig, sagt der Spielen-Knopf
    „Fälliges erledigt · für Stufe 5 erst beim Lesen weiterkommen“ – aber nur, wenn alle Spielen-Töne
    schon sitzen; sonst zählt Weiterspielen wie bisher („zählt für Stufe 5“).
  - Unten die großen Knöpfe Üben und Spielen. Die frühere Zeile „Lieder · Stimmgerät · Grifftabelle ·
    Einstellungen“ ist seit 14.11.2026 durch das Menü ersetzt (wurde auf schmalen Handys zweizeilig).
  - Darunter klein „Hören: vorgespielte Töne erkennen“ (seit 15.11.2026) → `#/hoeren`.
- **Hören** (`#/hoeren`, seit 15.11.2026, `docs/app-uebungen.md` Abschnitt 4; Rückmeldung: „Wenn ich einen
  Ton höre, fällt es mir schwer zu sagen, welcher das ist.“): Auswahl „Nachspielen (mit Flöte und Mikrofon)“
  oder „Namen tippen (leise, auch unterwegs)“. Je Durchgang 10 Aufgaben: Die App spielt eine Folge vor
  (0,6 s je Ton, Stimmton der aktiven Flöte); **der erste Ton ist genannt** („Der erste Ton ist g¹.“) und als
  Note zu sehen, die anderen sind verdeckt und werden beim Antworten aufgedeckt (grün/rot, darunter die
  Antwort). Während des Vorspielens sind die Knöpfe gesperrt bzw. hört das Mikrofon nicht zu (danach 0,35 s
  Nachklang abwarten – so geht es ohne Kopfhörer). Tippen: ab dem zweiten Ton, Namenknöpfe wie bei Folgen
  (höchstens 5, eine Zeile); Nachspielen: alle Töne, Warte-Wertung wie bei Folgen. „Anhören“ beliebig oft,
  „Weiß nicht“ löst auf. Länge 2–3 Töne zu Beginn, nach zwei richtigen +1, nach einem Fehler −1, bis 5;
  bis 3 Töne nur Schritte zum Nachbarton, danach melodisch wie die Folgen (auch Terzen und Sprünge). Töne: freigeschaltete der Spielen- bzw. Lesen-Spur. Zählt
  **nicht** für Trefferquote, Fächer und Übungstage. Am Ende „7 von 10 richtig gehört“, „Nochmal“ und „Zur
  Startseite“. Kein Menüeintrag (die Menüreihenfolge ist abgestimmt; bei Bedarf nachtragen).
- **Menü** (seit 14.11.2026, `docs/app-navigation.md`): Knopf mit drei feinen Strichen **immer oben rechts in
  der Bildschirmecke**, auf allen Seiten hoch wie quer an derselben Stelle (Nachsteuerung: quer stand er auf der
  Startseite mitten im Bild) – nicht in der Übung, auf dem Sitzungsende, der Willkommensseite, „Wo steigst du
  ein?“ und auf der Fehlerseite „Daten nicht lesbar“. Auf der Liedseite quer rückt der Umschalter „Anhören |
  Mitspielen“ dafür links neben den Knopf und zeigt nur die Wörter. Er öffnet von rechts eine Leiste (80 % der
  Breite, höchstens 320 px; quer zwei Spalten 3 + 3, spaltenweise, bis 440 px; Rest leicht abgedunkelt) mit Startseite · Lieder · Grifftabelle ·
  Stimmgerät · Flöte einstellen · Einstellungen (Fortschritt seit 16.11.2026 entfallen); die aktuelle Seite fett mit feinem Strich links (auf
  Liedseite und „Lied hinzufügen“ ist keiner markiert, „Lieder“ führt dort zur Liste). Schließen mit ×,
  Tippen daneben, Escape, Wahl eines Eintrags oder der Zurück-Geste. Das Öffnen hält nichts an (Vorspielen,
  Mitspielen, Stimmgerät); erst eine andere Seite räumt wie bisher auf, die aktuelle Seite wählen schließt
  nur. „Stimmgerät“ startet das Mikrofon direkt aus dem Tippen; läuft es schon (Flöte einstellen,
  Mitspielen), übernimmt das Stimmgerät es, statt dass die alte Seite es beim Aufräumen ausschaltet. Das × der
  Leiste steht in einer eigenen Kopfzeile genau an der Stelle des Menüknopfs: Öffnen und Schließen an derselben
  Stelle. Der Knopf steht im DOM vor dem Seiteninhalt (kommt beim Tabben zuerst). Wechselt die App bei offenem
  Menü selbst die Seite (z. B. verweigertes Mikrofon), wird dessen übrig gebliebener Verlaufseintrag beim
  Zurückgehen übersprungen.
- **Übung** (Entwurf `?s=ok`, `?s=err`): oben ein ×-Knopf, ein feiner Fortschrittsstrich und
  „7 von 20“, darunter Notenzeile, Frage, Antworten und Rückmeldung.
- **Sitzungsende:** wie viele richtig, welche Töne schwierig waren und gegebenenfalls die erreichte Stufe mit „Neu: …“.
  Danach zurück zur Startseite.
- **Fortschritt:** eigene Seite bis 16.11.2026, dann entfallen (Startseite und Tonseite zeigen alles: Punkte je
  Ton, was bis zur nächsten Stufe fehlt). Die Erklärung des Punktesystems steht in den Einstellungen unter
  „Stufen“, dort auch „Startpunkt ändern“.
- **Tonseite** (`#/ton/<Ton>`, seit 16.11.2026, `app/src/ui/tone.ts`): Titel ist der Name. Oben Notenzeile
  und großes Griffbild, „seit Stufe 3“ bzw. „nächste Stufe“/„Stufe 9“, Knöpfe „Anhören“ (Stimmton der
  aktiven Flöte) und, wenn freigeschaltet, „Flöte einstellen“ für diesen Ton. Abschnitte **Griff** (Griff-Tipp
  aus `srs/hints.ts`, bisher nur bei der Vorstellung zu sehen), **Note** (Lage auf den Linien, andere
  Schreibweise, „Kommt in 23 Liedern aus dem Heft vor.“) und **Sicherheit** (Punkte Lesen und Spielen,
  „Lesen jetzt fällig · Spielen in 3 Tagen fällig“ aus den Fächern; bei wartenden Tönen wie die Karte, beim
  nächsten Ton zusätzlich „Mit der nächsten Stufe kannst du 5 Lieder mehr spielen.“). Unten ‹ tieferer und
  höherer Ton › zum Blättern; das ersetzt den Verlaufseintrag, damit Zurück zur Startseite bzw. zur
  Grifftabelle führt (`?von=griffe`, dann blättert sie nur über die 26 Töne der Tabelle).
- **Stimmgerät:** freies Spielen mit laufender Anzeige der gehörten Note (auf den Linien, als Name und
  Griffbild) und der Abweichung in Cent. Die Abweichung ist die echte zum Stimmton der aktiven Flöte (so
  sieht sie ehrlich, wie ihre Flöte klingt, ohne die Werte je Ton herauszurechnen); ist für den Ton auf der
  aktiven Flöte ein Wert gespeichert, steht klein darunter, wie er innerhalb der Flöte liegt („Deine Flöte bei
  e¹: −15“, bei mehreren Flöten mit ihrem Namen). Oben dezent „Flöte: Kinderflöte · etwa 432,5 Hz“ (bekannt
  „· 442 Hz“, noch nicht ermittelt „· Stimmton unbekannt, 440 Hz angenommen“). Eine andere Flöte wählen
  ändert den Bezug.
- **Grifftabelle** (seit 16.11.2026 als Notenzeile): die 26 Töne c¹–d³ auf einer Notenzeile (d³ seit 6.12.2026, Griff nach Dolmetsch), darunter Name,
  andere Schreibweise („auch dis¹“) und das Griffbild, eins zu eins mitlaufend; wie die Tonleiter wischbar, der
  Schlüssel bleibt stehen. Noch nicht freigeschaltete Töne (Lesen-Spur) erscheinen blass. Quer passen alle 26
  ohne Wischen. Tippen öffnet die Tonseite; zurück steht die Tabelle wieder an derselben Stelle.
- **Metronom** (seit 05.12.2026, `#/metronom`, `app/src/ui/metronome.ts`, Menüeintrag zwischen Grifftabelle
  und Einstellungen; das Menü quer dafür 4 + 4): oben die Schläge des Takts als Punkte (Eins groß, Beginn
  weiterer Gruppen mittel, z. B. 6/8 = 3 + 3, 5/4 = 3 + 2, 7/8 = 2 + 2 + 3), der gehörte Schlag leuchtet.
  Tempo 30–240 Schläge pro Minute in der Zählzeit der Taktart (bei 6/8 Achtel) mit −/+, Schieber oder „Im
  Takt tippen“, dazu die grobe Bezeichnung (Andante …). Taktarten 2/4, 3/4, 4/4, 5/4, 6/4, 2/2, 3/8, 6/8,
  7/8, 9/8, 12/8, 3/2. Klicks: Eins 1900 Hz, Gruppenbeginn 1500 Hz, sonst 1250 Hz. Tempo und Taktart lassen
  sich im Lauf ändern (neue Taktart beginnt mit der Eins). Gemerkt in `AppData.metronome` (ohne
  Versionssprung). Bildschirm bleibt an, solange es läuft.
- **Einstellungen:**
  - Sitzungslänge
  - Toleranz und Haltedauer (Abschnitt „Spielen“)
  - **Flöte** (seit 14.11.2026): Liste der Flöten (Standard eine, „Meine Flöte“), eine ist aktiv; je Flöte
    zwei kleine Zeilen: „Stimmton 442 Hz“ bzw. „Stimmton unbekannt – etwa 432,5 Hz (ermittelt)“ (noch nicht
    ermittelt: „Stimmton unbekannt“) und „7 Töne eingestellt“ bzw. „noch nicht eingestellt“. Darunter der
    **Stimmton der aktiven Flöte**: Zeile „Stimmton“ mit Erklärung – bekannt „angegeben“ (ohne Werte:
    „angegeben – für genauere Wertung Ton für Ton einstellen“; mit Werten „angegeben · gemessen etwa 438 Hz“,
    ab 10 Cent Abstand mit „übernehmen“) und rechts − / 442 Hz / +; unbekannt „unbekannt – wird beim
    Einstellen ermittelt“ bzw. „… ermittelt aus 7 Tönen“ und rechts „etwa 432,5 Hz“. Darunter die Wahl
    „440 Hz · 442 Hz · 443 Hz · Weiß nicht“ (Umschalten bekannt/unbekannt; die Werte werden umgerechnet, die
    absoluten Lagen bleiben). Dann der große Knopf „„Meine Flöte“ einstellen“, darunter „Umbenennen“
    (Eingabefeld in der Seite), „Flöte hinzufügen“ und „Löschen“ (nur bei mehr als einer, Bestätigung in der
    Seite).
  - **Flöte hinzufügen:** Feld in der Seite „Neue Flöte“: Name (zunächst „Flöte 2“), dann die Frage „Weißt du,
    auf welchen Stimmton die Flöte gestimmt ist?“ mit dem Hinweis „Steht oft auf der Flöte oder der
    Verpackung, z. B. 442 Hz.“ und derselben Wahl 440 · 442 · 443 · Weiß nicht (vorgewählt „Weiß nicht“:
    „Kein Problem – die App ermittelt ihn, wenn du die Flöte einstellst.“). Mit Zahl: − / + für andere Werte
    und die Ermunterung „Für eine genauere Wertung danach trotzdem Ton für Ton einstellen“. „Flöte anlegen“
    macht sie zur aktiven, „Abbrechen“.
  - **Flöte einstellen** (`#/floete`, einzelner Ton `#/floete/<kennung>`): geführt Ton für Ton durch die in der
    Lesen-Spur freigeschalteten Töne, nach Tonhöhe. Notenbild und Name, „Spiel diesen Ton ruhig etwa
    2 Sekunden.“, Balken über die stabile Phase, Ergebnis „a¹: −25 Cent“ (sofort gespeichert), nach 1,4 s der
    nächste Ton. „Nochmal“, „Überspringen“. Gemessen wird der Median der Cent-Abweichung über 1,5 s stabile
    Phase (Bezug: die gemessene Mitte der Flöte, ohne Werte ihr Stimmton; gespeichert relativ zum Stimmton der
    Flöte) (die ersten 150 ms Einsatz nicht; bricht der Ton nach mindestens 1 s
    ab, zählt es auch), nur klare, stabile Messungen, Wackler über 40 Cent vom laufenden Median nicht. Liegt
    der Median 50 Cent oder mehr vom Zielton weg: „Das war wohl ein anderer Ton (h¹) – nochmal.“ Darunter die
    Übersicht „Werte je Ton“; Antippen misst diesen Ton neu. Nach einem Ergebnis wartet die Messung des
    nächsten Tons auf kurze Stille (60 ms), damit der ausklingende vorige Ton nicht als falscher gilt.
    Stimmton dabei (seit 14.11.2026): Oben „Kinderflöte · etwa 432,5 Hz · Ton 2 von 7“. **Unbekannt:** Nach
    jedem Ton rückt der Stimmton auf die Mitte aller gemessenen; das Ergebnis zeigt den Wert relativ zum neuen
    Stimmton und diesen dazu („a¹: −4 Cent · Stimmton etwa 432,5 Hz“; der erste Ton ist so immer ±0). Unter der
    Übersicht „Stimmton unbekannt – etwa 432,5 Hz (ermittelt)“. **Bekannt:** Die Angabe bleibt; unter der
    Übersicht „Stimmton angegeben 442 Hz · gemessen etwa 442,5 Hz“ (Median der absoluten Lagen, auf 0,5 Hz).
    Liegt die Messung mehr als 10 Cent daneben, dezent „Deine Flöte klingt insgesamt etwa 16 Cent tiefer als
    angegeben.“ mit „Gemessenen Wert als Stimmton übernehmen“ (auf 0,5 Hz; die absoluten Lagen bleiben). Dass
    die Messung an der gemessenen Mitte ansetzt, hält bei einer falsch angegebenen Flöte (442 angegeben, real
    432) die Prüfung „ein anderer Ton?“ an ihrer wirklichen Lage.
  - Mitspielen: „Ich trage Kopfhörer“; darunter die Verzögerung im Takt je Kopfhörer-Zustand (Abgleich im
    Mitspiel-Bereich, siehe `docs/app-lieder.md`)
  - beide Stufen von Hand, darunter „Startpunkt wählen“
  - Sicherung herunterladen und einlesen
  - alles zurücksetzen, mit Bestätigung in der Seite selbst

## 7. Gestaltung

- **Schrift:** ausschließlich EB Garamond, lokal eingebunden. Aus `heft/fonts/` werden normal 400,
  normal 500 und kursiv 400 in die App kopiert, mit Lizenztext.
  - Keine anderen Schnitte und kein Laden von Google Fonts. Der Entwurf tut das nur zur Ansicht.
  - Nebeninfos stehen kursiv in gedämpfter Farbe.
  - Keine Sans-Schrift: Die Nutzerin fand die Mischung unnatürlich.
- **Notennamen mit Hochzahl:** Buchstaben plus eigenes Element für die Oktavzahl, CSS genau wie im
  Entwurf (`.o`: `font-size: 0.58em; position: relative; top: -0.72em; margin-left: 0.09em;
  line-height: 0`).
  - Nicht die Unicode-Zeichen ¹ ² ³: Das ¹ stößt in Garamond an den Bogen des f.
- **Farben** (seit 16.11.2026 neu abgestimmt; Rückmeldung: wartende Töne beige neben schwarzen „passt überhaupt
  nicht“, im Dunkelmodus zog der fast weiße Schlüssel alle Aufmerksamkeit). Grundgedanke: Noten, Linien,
  Schlüssel und Inaktives sind **eine warme Grau-Reihe** in der Tönung der Tinte, nur nach Helligkeit
  gestuft; Farbe tragen nur Blau, Rot, Grün und das Ocker fürs Spielen. Beige nur für Flächen (Papier,
  Karten), Holz nur für die Flöte. Die Hintergründe blieben.

  | Rolle | Token | Hell | Dunkel |
  |---|---|---|---|
  | Papier | `--paper` | `#fbf6ea` | `#1e1a16` |
  | Karten, Knöpfe | `--btn` | `#fffdf8` | `#26221e` |
  | Hinterlegung | `--neutral-tint` | `#f3ecdc` | `#2a2521` |
  | Tinte: Text, gelernte Noten, Lesen | `--ink` | `#2b2724` | `#e7ded3` |
  | Nebentext | `--soft` | `#706b66` | `#a49d97` |
  | Namen wartender Töne | `--ghost-ink` | `#908b87` | `#7f7974` |
  | wartende Noten | `--ghost` | `#c0bdba` | `#58534f` |
  | Notenlinien, Hilfslinien | `--staff` | `#a29e9a` | `#5f5a55` |
  | Violinschlüssel | `--clef` | `#a8a4a0` | `#534f4b` |
  | Rahmen, Trennstriche | `--line` | `#d7d0c4` | `#3c3732` |
  | leere Balken | `--track` | `#e7e2da` | `#38332f` |
  | gefüllter Knopf | `--primary` | `#2b2724` | `#cec6bc` |
  | „jetzt dran“ (nächster Ton, klingende Note, Auswahl, Fokus) | `--mark` | `#286cab` | `#6cb2ec` |
  | unsicher, falsch | `--err` auf `--err-tint` | `#a04034` / `#f6e6df` | `#e99989` / `#3b2620` |
  | richtig | `--ok` auf `--ok-tint` | `#4c7350` / `#edf0e1` | `#9cc49f` / `#26301f` |
  | Spielen | `--play` | `#9f702f` | `#cea770` |
  | Holz, Kante, dunkel | `--wood` … | `#efe4cf`, `#a58c68`, `#cdb68f` | `#514232`, `#7b6851`, `#3c3023` |

  - Rangfolge in beiden Modi: Noten (und ihre Zustandsfarbe) zuerst, dann Namen und Text, dann Notenlinien,
    zuletzt Schlüssel und Wartendes. Gilt für alle Notenzeilen der App (Klassen `sline`, `ledger`, `clef` in
    `music/staff.ts`), nicht für den Notensatz der Lieder.
  - Lesen ist Tinte, Spielen ist Ocker. Blau heißt „jetzt dran“ – auf einem Bildschirm nur eine blaue Sache.
    Rot heißt „unsicher“ oder „falsch“, Grün nur direkt nach einer richtigen Antwort.
  - Schrift hält mindestens 4,5 : 1 zum Papier; nur die Namen wartender Töne sind bewusst leiser.
  - Dunkel ist nicht einfach umgedreht: Linien, Schlüssel und Wartendes sind eigens abgestimmt, der Hauptknopf
    ist gedämpft (überstrahlt sonst die Noten). Im Griffbild sind geschlossene Löcher wie die Tinte (hell auf
    dunklerem Holz), offene dunkel mit hellem Rand.
- **Notenzeile:** Violinschlüssel, Notenköpfe und Vorzeichen aus Bravura (`heft/fonts/bravura.otf`,
  SMuFL: Violinschlüssel U+E050, ganze Note U+E0A2, ♯ U+E262, ♭ U+E260).
  - Die Umrisse werden **als SVG-Pfade** in die App übernommen. Die Schrift wird nicht geladen, damit
    nichts beim Laden flackert. Der Lizenztext kommt mit.
  - Ganze Note ohne Hals.
  - Der Notenkopf ist auf **82 %** verkleinert, damit er im Zwischenraum frei steht und keine Linie
    berührt (ausdrücklicher Wunsch).
  - Hilfslinien für c¹ und ab a², c³ hat zwei.
  - Der Bildausschnitt muss oben und unten genug Platz für c³ und Vorzeichen lassen. Im Entwurf ist er
    oben zu knapp.
- **Griffbild** wie `flute()` in `heft/engrave.py` (gleiche Maße und Farben), aber feiner:

  | Maß | Heft | App |
  |---|---|---|
  | Lochrand | 0,8 | 0,5 |
  | Kontur | 0,85 | 0,7 |
  | Lochradius | 3,05 | 3,0 |
  | Doppelloch groß | r 2,45 bei x −1,85 | r 2,35 bei x −2,0 |
  | Doppelloch klein | r 1,5 bei x 3,05 | r 1,4 bei x 3,35 |

  Siehe `flute()` in `docs/entwurf/app-mock.html`.
- **Hoch- und Querformat** müssen auf allen Handygrößen gut aussehen, ohne Scrollen auf Start- und
  Übungsseite.
  - Querformat-Regel: `(orientation: landscape) and (max-height: 520px)`.
  - Startseite quer: links Zahlen und Tonleiter, rechts die Knöpfe; die Karte entfällt, Tippen auf einen Ton
    öffnet gleich die Tonseite. Grifftabelle quer: alle 26 Töne nebeneinander.
  - Übung quer: links die Note, rechts Antworten bzw. Rückmeldung.
  - Tablet und Desktop: dieselben Seiten, mittig mit begrenzter Breite.
- Große Tippflächen (mindestens 48 px hoch), Knöpfe für den Daumen unten.

## 8. Technik

- **Ort und Werkzeuge:**
  - Alles im Ordner `app/`. **`heft/` nicht verändern.**
  - Vite + TypeScript ohne UI-Framework.
  - Laufzeit-Bibliothek nur `pitchy` (beim Mitspielen deren Autokorrelation im AudioWorklet, seit
    19.11.2026, siehe `docs/erkennung.md`); als Entwicklungswerkzeuge Vitest und Playwright, dazu
    `vite-plugin-pwa` oder ein kleiner eigener Service Worker.
- **Hauptgerät: Android-Handy mit Chrome.**
- **Mikrofon:**
  - `getUserMedia` mit `echoCancellation`, `noiseSuppression` und `autoGainControl` auf `false`.
    Sonst verfälscht Android gehaltene Töne.
  - AudioContext erst beim Tippen auf „Spielen“ bzw. „Stimmgerät“ anlegen und fortsetzen.
  - Während Spielen und Stimmgerät den Bildschirm wachhalten (Wake Lock), denn die Hände sind an der
    Flöte.
  - Verweigert sie das Mikrofon, erscheint eine verständliche Erklärung, wie sie es erlaubt.
- **PWA:**
  - Manifest mit `start_url` und `scope` `/floetentrainer/`.
  - Ein App-Symbol in 192 und 512 px (schlicht, Papierton, z. B. Notenkopf oder Flöte), auch als
    maskierbares Symbol.
  - Seitenwechsel über `#`-Adressen, weil tiefe Links auf GitHub Pages sonst 404 ergeben.
  - Updates lädt die App im Hintergrund und übernimmt sie erst auf der Startseite, nie mitten in einer
    Sitzung.
- **Daten:**
  - In `localStorage`, mit Versionsnummer im Datenformat und Umwandlung älterer Versionen.
  - Je Ton und Spur werden nur die letzten 20 Antworten gespeichert (richtig/falsch und Tag).
  - Sicherheit `points` (je Spur und Ton, 0–10) kam ohne Versionssprung dazu: Fehlt sie (oder ließe eine
    ältere App sie beim Speichern weg), wird sie aus den gespeicherten Antworten nachgerechnet. Das
    Senken einer Stufe oder des Startpunkts setzt sie für die Spur zurück (wie `countFrom`).
  - Die Stufen werden über ihre Kennungen gespeichert.
  - Startpunkt `start` (je Spur eine Stufenkennung) kam ohne Versionssprung dazu: Fehlt er, gilt Stufe 1;
    eine ältere App ließe ihn beim Speichern weg, dann müssten fürs Freischalten wieder alle Töne sitzen
    (bremst nur, durch erneutes Wählen behoben). Beim Einlesen höchstens die aktuelle Stufe.
  - Flöten (`flutes`, `activeFlute`; je Flöte Name, Stimmton `tuning: { hz, known }` und Cent je Ton relativ
    dazu) kamen ohne Versionssprung dazu (lassen sich neu messen) und gehen mit in die Sicherung – die Flöte
    zieht mit ihr um, die Tonhöhe hängt nicht vom Mikrofon ab.
  - **Stimmton je Flöte statt `settings.tuningHz`** (14.11.2026), ebenfalls ohne Versionssprung. Umwandlung
    beim Lesen (auch alter Sicherungen): absolute Lage je Ton = alter Stimmton + Wert; eine Flöte ohne
    `tuning` wird „unbekannt“ mit Stimmton = Median ihrer absoluten Lagen und Werten = absolut − Stimmton
    (verlustfrei bis auf 0,01 Cent). Ohne Werte bekommt die aktive Flöte den alten Stimmton, weitere Flöten
    440 Hz; ganz alte Daten ohne Flöten geben ihn der Standard-Flöte. Bewertung des fehlenden Sprungs: Eine
    noch nicht aktualisierte App fände kein `settings.tuningHz` und nähme 440 Hz; die Werte (jetzt relativ zum
    Stimmton der Flöte) hielte sie für relativ zu 440 – bei einer 432er etwa 30 Cent daneben, was ihr
    Nachführen beim Mitspielen ausgleicht –, und beim Speichern verlöre sie `tuning` (ein eingetragener
    Stimmton wäre neu einzutragen, ein ermittelter neu zu messen). Das ist wiederherstellbar und betrifft nur
    die kurze Zeit, bis das Update übernommen ist; ein Sprung würde dort dagegen alle Daten sperren. Die abgeglichene Verzögerung im Takt (`settings.inputLatencyMs`, je Kopfhörer-Zustand)
    gehört dagegen zum Gerät: Sie bleibt im Speicher dieses Browsers, geht nicht in die Sicherung, und beim
    Einlesen einer Sicherung behält das Gerät seinen Wert.
  - Mit `navigator.storage.persist()` um dauerhaften Speicher bitten.
  - Bei einem Lesefehler nie still löschen. Stattdessen Meldung und Angebot, eine Sicherung einzulesen.
  - Die Sicherung ist eine JSON-Datei zum Herunterladen und Einlesen. Beim Einlesen wird sie geprüft
    und gegebenenfalls umgewandelt.
- **Veröffentlichung:**
  - Ein GitHub-Actions-Workflow baut bei jedem Push auf `main` und veröffentlicht auf GitHub Pages:
    `https://tsafs.github.io/floetentrainer/`, Basis-Pfad `/floetentrainer/`.
  - Die Nutzerin muss Pages **vor** dem ersten Lauf auf `main` einmal einschalten: Settings → Pages →
    Source „GitHub Actions“.
- **Tests:**
  - Vitest: alle 26 Griffe aus `app-prompt.md`, Namen, andere Schreibweisen, Frequenzen,
    Leitner-Logik samt Randfällen, Freischalt-Regel (auch: alles an einem Tag reicht), Zusammensetzung der
    Sitzung, falsche Antworten (nie gleicher Griff, nie zwei Schreibweisen).
  - Playwright: die Übungsabläufe. Für Spielen wird `getUserMedia` per Init-Skript durch einen
    Oszillator ersetzt. Getestet werden richtig, falsch, dann richtig, Nachklang und Tonwechsel.
- **Vor dem Fertigmelden** Bildschirmfotos zeigen: 360×740 und 412×915, jeweils hoch und quer, dazu
  Desktop.
- **Vor dem Pushen** `git pull`. Zum Schluss ein Pull Request nach `main` und eine Schritt-für-Schritt-
  Anleitung für Pages und Mergen.
