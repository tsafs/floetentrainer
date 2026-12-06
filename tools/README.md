# Werkzeuge

## `synthesia2flute.py` – Klavier-Video → Flötenstimme

Liest ein Klavier-Video im Synthesia-Stil (leuchtende Tasten, fallende Balken, zwei Farben für die
Hände) und schreibt die Melodie der rechten Hand als MusicXML für die Sopranflöte: in einer Tonart
mit wenig Vorzeichen und im Umfang c¹–d³. Die Datei lässt sich in der App als eigenes Lied einlesen.

```bash
pip install -r tools/requirements.txt
python3 tools/synthesia2flute.py video.mp4 --out lied --title "Titel" --composer "Name" --debug
```

Ergebnis: `lied.musicxml` (Flöte), `lied_klavier.mid` (beide Hände, ungerundet) und mit `--debug`
`lied_klaviatur.png` (erkannte Tasten zum Prüfen).

Frei gespielte Aufnahmen schwanken im Tempo: Das Skript verfolgt den Grundschlag aus den Tönen selbst
(die Taktnummern im Video laufen oft nur stur mit). Swing (lang-kurz) wird erkannt und wie üblich gerade
notiert, mit „Swing“ über der ersten Zeile.

Wenn etwas nicht passt:
- `--start` / `--end` in Sekunden: Vor- und Abspann weglassen.
- `--bpm 80` (ungefährer Grundschlag als Startwert), `--time 3/4`: wenn der Rhythmus falsch gerundet ist.
- `--swing ja|nein`: Swing erzwingen oder abschalten; `--no-double`: Swing als Sechzehntel statt Achtel notieren.
- `--shift -3`: um so viele Halbtöne verschieben statt automatisch.
- `--kb-top` / `--kb-bottom`: Pixelzeilen der Klaviatur, falls sie nicht gefunden wird.
- `--sat` / `--diff`: Schwellen für „Taste leuchtet“.

Gilt nur für den privaten Gebrauch: Stücke, deren Rechte nicht frei sind, gehören nicht ins Liederbuch.
