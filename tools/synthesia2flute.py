#!/usr/bin/env python3
"""Klavier-Video (Synthesia-Stil: leuchtende Tasten, fallende Balken) -> Flötenstimme als MusicXML.

Ablauf:
  1. Klaviatur im Bild finden (Median über viele Bilder = Tastatur ohne gedrückte Tasten).
  2. Schwarze Tasten erkennen, daraus Tastenbreite und Tonnamen (2er-/3er-Gruppen) ableiten.
  3. Je Bild prüfen, welche Tasten farbig leuchten; Farben in zwei Gruppen teilen (zwei Hände),
     die Gruppe mit den höheren Tönen ist die rechte Hand.
  4. Tempo schätzen und auf Sechzehntel runden.
  5. Melodie = oberster Ton der rechten Hand; in Tonart mit wenig Vorzeichen und in den Umfang
     der Sopranflöte (notiert c¹–d³) verschieben.
  6. Ausgabe: MusicXML (Melodie, für die App), MIDI (beide Hände, roh) und optional SVG-Vorschau.

Beispiel:
  python3 tools/synthesia2flute.py video.mp4 --out zokuse --title "Zokuse" --composer "iwamizu"
Wichtige Optionen: --start/--end (Sekunden, Vor- und Abspann weglassen), --bpm, --time 3/4,
--shift (Halbtöne statt automatischer Wahl), --debug (Kontrollbilder).
"""
from __future__ import annotations

import argparse
import math
import os
import sys
from dataclasses import dataclass

import cv2
import numpy as np

FLUTE_LOW, FLUTE_HIGH = 60, 86  # notiert c¹–d³ wie in der App (app/src/songs/range.ts)
BLACK_PC = {1, 3, 6, 8, 10}


@dataclass
class Note:
    pitch: int
    on: float  # Sekunden
    off: float
    hand: int  # 0 links, 1 rechts


# ---------------------------------------------------------------- Video lesen

def read_frames(path, start, end, step=1):
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        sys.exit(f"Video lässt sich nicht öffnen: {path}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    first = int(start * fps)
    last = n if end is None else min(n, int(end * fps))
    cap.set(cv2.CAP_PROP_POS_FRAMES, first)
    i = first
    while i < last:
        ok, fr = cap.read()
        if not ok:
            break
        if (i - first) % step == 0:
            yield i / fps, fr
        i += 1
    cap.release()


def video_info(path):
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    cap.release()
    return fps, n, w, h


def median_frame(path, start, end, samples=60):
    fps, n, _, _ = video_info(path)
    a = int(start * fps)
    b = n - 1 if end is None else min(n - 1, int(end * fps))
    cap = cv2.VideoCapture(path)
    frames = []
    for idx in np.linspace(a, b, samples).astype(int):
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(idx))
        ok, fr = cap.read()
        if ok:
            frames.append(fr)
    cap.release()
    return np.median(np.stack(frames), axis=0).astype(np.uint8)


# ---------------------------------------------------------------- Klaviatur finden

@dataclass
class Keyboard:
    top: int
    bottom: int
    y_white: int
    y_black: int
    xs: dict  # midi -> x-Mitte
    black_halfwidth: int
    white_halfwidth: int


def find_keyboard(med, lowest_hint=None, kb_top=None, kb_bottom=None):
    h, w, _ = med.shape
    gray = cv2.cvtColor(med, cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(med, cv2.COLOR_BGR2HSV)
    if kb_top is None or kb_bottom is None:
        # Zeilen, in denen viel helles, ungesättigtes Weiß liegt (weiße Tasten) – im unteren Bildteil
        white = (gray > 170) & (hsv[:, :, 1] < 60)
        frac = white.mean(axis=1)
        rows = np.where(frac > 0.55)[0]
        rows = rows[rows > h * 0.35]
        if len(rows) == 0:
            sys.exit("Keine Klaviatur gefunden. Bitte --kb-top/--kb-bottom angeben (Pixelzeilen).")
        # längste zusammenhängende Strecke
        runs, s = [], rows[0]
        for a, b in zip(rows, rows[1:]):
            if b != a + 1:
                runs.append((s, a)); s = b
        runs.append((s, rows[-1]))
        bottom_white = max(runs, key=lambda r: r[1] - r[0])
        # Oberkante: über den weißen Zeilen liegen die schwarzen Tasten (Zeilen mit hell/dunkel-Wechsel)
        top, y, miss = bottom_white[0], bottom_white[0] - 1, 0
        while y > 0 and miss <= 4:  # kurze Übergangszeilen (Kantenglättung) überspringen
            row = gray[y]
            if (row < 70).mean() > 0.12 and (row > 170).mean() > 0.3:
                top, miss = y, 0
            else:
                miss += 1
            y -= 1
        kb_top = kb_top if kb_top is not None else top
        kb_bottom = kb_bottom if kb_bottom is not None else bottom_white[1]
    height = kb_bottom - kb_top
    y_black = kb_top + int(height * 0.30)
    y_white = kb_top + int(height * 0.85)

    # schwarze Tasten: dunkle Strecken in der Zeile y_black (über einige Zeilen gemittelt)
    band = gray[max(kb_top, y_black - 3): y_black + 4].mean(axis=0)
    dark = band < 90
    segs, inseg = [], False
    for x, d in enumerate(dark):
        if d and not inseg:
            s, inseg = x, True
        elif not d and inseg:
            segs.append((s, x - 1)); inseg = False
    if inseg:
        segs.append((s, w - 1))
    widths = np.array([b - a + 1 for a, b in segs])
    if len(widths) < 5:
        sys.exit("Zu wenige schwarze Tasten erkannt. --kb-top/--kb-bottom prüfen.")
    mw = np.median(widths)
    segs = [sg for sg, wd in zip(segs, widths) if 0.5 * mw <= wd <= 1.8 * mw]
    centers = np.array([(a + b) / 2 for a, b in segs])
    gaps = np.diff(centers)
    small = np.median(gaps[gaps < np.percentile(gaps, 60) * 1.3])  # Abstand innerhalb einer Gruppe ≈ 1 weiße Taste
    wk = small  # Breite einer weißen Taste
    # Gruppen bilden: großer Abstand (≈2 weiße) trennt Gruppen
    groups, cur = [], [0]
    for i, g in enumerate(gaps):
        if g > 1.5 * wk:
            groups.append(cur); cur = [i + 1]
        else:
            cur.append(i + 1)
    groups.append(cur)
    # Weiße-Tasten-Index der Grenze, auf der jede schwarze Taste sitzt (0 = Grenze C|D einer Oktave)
    # In einer Oktave: C#=Grenze 0 (C|D), D#=1 (D|E), F#=3 (F|G), G#=4, A#=5
    # Gruppe mit 2 -> C#,D#; mit 3 -> F#,G#,A#. Randgruppen können abgeschnitten sein -> über Abstände lösen.
    bounds = []  # (x, white_boundary_index, pitch_class)
    # Referenz: erste vollständige Gruppe suchen
    ref = None
    for gi, g in enumerate(groups):
        if len(g) in (2, 3) and 0 < gi < len(groups) - 1:
            ref = gi; break
    if ref is None:
        ref = next(gi for gi, g in enumerate(groups) if len(g) in (2, 3))
    # Von der Referenz aus jede schwarze Taste mit ihrem Abstand in weißen Tasten einordnen
    ref_first = groups[ref][0]
    ref_bound = 0 if len(groups[ref]) == 2 else 3  # Grenzindex innerhalb der Oktave
    for i, x in enumerate(centers):
        d = round((x - centers[ref_first]) / wk)
        b = ref_bound + d  # Grenzindex relativ zur Oktave der Referenz
        bounds.append((x, b))
    # lineare Anpassung x = x0 + wk*b  (Grenzen liegen gleichmäßig)
    bx = np.array([b for _, b in bounds], float)
    xx = np.array([x for x, _ in bounds], float)
    A = np.vstack([np.ones_like(bx), bx]).T
    x0, wk = np.linalg.lstsq(A, xx, rcond=None)[0]
    # Weiße Tasten: Index i (0 = C der Referenzoktave) hat Mitte x0 + wk*(i - 0.5)
    #   Grenze b liegt zwischen weißer Taste b und b+1, also Mitte weißer Taste i = x0 + wk*(i-1) + wk/2
    white_steps = [0, 2, 4, 5, 7, 9, 11]
    # Oktave der Referenz festlegen: Anzahl Oktaven links davon
    n_white = int(round(w / wk))
    first_white = int(math.floor((0 - (x0 - wk / 2)) / wk))
    # Hinweis zur Lage: bei voller Tastatur (≈52 weiße) ist die tiefste Taste A0
    xs = {}
    if lowest_hint is not None:
        ref_octave_midi = None
    # Referenz-C = MIDI 60 vorläufig; später nach Tastenzahl korrigieren
    ref_c = 60
    for i in range(first_white - 1, first_white + n_white + 2):
        cx = x0 + wk * (i - 1) + wk / 2
        if cx < wk * 0.3 or cx > w - wk * 0.3:
            continue
        octv, step = divmod(i, 7)
        xs[ref_c + 12 * octv + white_steps[step]] = cx
    black_map = {0: 1, 1: 3, 3: 6, 4: 8, 5: 10}
    for x, b in bounds:
        octv, bb = divmod(b, 7)
        if bb in black_map:
            xs[ref_c + 12 * octv + black_map[bb]] = x
    # Oktavlage: tiefste sichtbare Taste
    low = min(xs)
    n_keys = len(xs)
    shift = 0
    if lowest_hint is not None:
        shift = lowest_hint - low
    elif n_keys >= 86:
        shift = 21 - low  # A0
    elif n_keys >= 59:  # 61 Tasten: C2
        shift = 36 - low
    elif n_keys >= 47:  # 49 Tasten: C2
        shift = 36 - low
    else:
        # mittiges C ungefähr in die Bildmitte
        mid = min(xs, key=lambda m: abs(xs[m] - w / 2) if m % 12 == 0 else 1e9)
        shift = 60 - mid
    shift = int(round(shift / 12) * 12) if lowest_hint is None else shift
    xs = {m + shift: x for m, x in xs.items()}
    return Keyboard(kb_top, kb_bottom, y_white, y_black, dict(sorted(xs.items())),
                    max(1, int(mw * 0.25)), max(1, int(wk * 0.2)))


# ---------------------------------------------------------------- Tasten auslesen

def scan(path, kb: Keyboard, start, end, sat_min, diff_min, med):
    midis = list(kb.xs)
    pts = []
    for m in midis:
        x = int(round(kb.xs[m]))
        if m % 12 in BLACK_PC:
            y, r = kb.y_black, kb.black_halfwidth
        else:
            y, r = kb.y_white, kb.white_halfwidth
        pts.append((x, y, max(1, r)))
    base = np.array([med[y - 2:y + 3, x - r:x + r + 1].reshape(-1, 3).mean(axis=0) for x, y, r in pts])
    times, colors, on = [], [], []
    for t, fr in read_frames(path, start, end):
        c = np.array([fr[y - 2:y + 3, x - r:x + r + 1].reshape(-1, 3).mean(axis=0) for x, y, r in pts])
        hsv = cv2.cvtColor(c.astype(np.uint8)[None], cv2.COLOR_BGR2HSV)[0]
        d = np.abs(c - base).sum(axis=1)
        lit = (hsv[:, 1] >= sat_min) & (d >= diff_min)
        times.append(t); colors.append(hsv); on.append(lit)
    return midis, np.array(times), np.array(colors), np.array(on)


def hue_clusters(colors, on, midis):
    """Zwei Farbgruppen (Hände) über den Farbton auf dem Farbkreis (k-means, k=2)."""
    hs = colors[:, :, 0][on].astype(float) * 2 * math.pi / 180
    pts = np.stack([np.cos(hs), np.sin(hs)], 1).astype(np.float32)
    if len(pts) < 10:
        sys.exit("Kaum leuchtende Tasten gefunden – Schwellen (--sat/--diff) oder Zeitbereich prüfen.")
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 50, 1e-4)
    _, lab, cen = cv2.kmeans(pts, 2, None, crit, 5, cv2.KMEANS_PP_CENTERS)
    cen_h = [(math.degrees(math.atan2(s, c)) % 360) / 2 for c, s in cen]
    lab = lab.ravel()
    # welche Gruppe spielt höher?
    pitch_grid = np.broadcast_to(np.array(midis)[None, :], on.shape)[on]
    mean_p = [pitch_grid[lab == k].mean() for k in (0, 1)]
    right = int(np.argmax(mean_p))
    hands = np.full(on.shape, -1)
    hands[on] = np.where(lab == right, 1, 0)
    # Farben gleichen Farbtons trennen sich nicht – dann Warnung
    sep = abs(((cen_h[0] - cen_h[1] + 90) % 180) - 90)
    return hands, cen_h[right], cen_h[1 - right], sep


def to_notes(midis, times, hands, min_frames=2):
    notes = []
    dt = np.median(np.diff(times))
    for k, m in enumerate(midis):
        col = hands[:, k]
        i = 0
        while i < len(col):
            if col[i] < 0:
                i += 1; continue
            j = i
            while j < len(col) and col[j] >= 0:
                j += 1
            if j - i >= min_frames:
                hand = int(round(np.mean(col[i:j])))
                notes.append(Note(m, times[i], times[j - 1] + dt, hand))
            i = j
    notes.sort(key=lambda n: (n.on, n.pitch))
    return notes


# ---------------------------------------------------------------- Tempo und Raster

def estimate_tempo(notes, bpm_hint=None):
    ons = np.array(sorted(n.on for n in notes))
    t0 = ons[0]
    def score(bpm, phase):
        q = 60 / bpm / 2  # Achtel
        r = ((ons - t0 - phase) / q) % 1
        dist = np.minimum(r, 1 - r)
        return np.mean(np.exp(-(dist ** 2) / (2 * 0.08 ** 2)))
    cands = [bpm_hint] if bpm_hint else list(np.arange(50, 170, 0.25))
    best = (-1, None, None)
    for bpm in cands:
        q = 60 / bpm / 2
        for phase in np.linspace(0, q, 12, endpoint=False):
            s = score(bpm, phase)
            # leichte Bevorzugung ruhiger Tempi, damit nicht das Doppelte gewinnt
            s_adj = s - 0.0005 * max(0, bpm - 100)
            if s_adj > best[0]:
                best = (s_adj, bpm, phase)
    _, bpm, phase = best
    if not bpm_hint:  # verfeinern
        for b in np.arange(bpm - 0.3, bpm + 0.3, 0.02):
            q = 60 / b / 2
            for phase2 in np.linspace(0, q, 24, endpoint=False):
                s = score(b, phase2) - 0.0005 * max(0, b - 100)
                if s > best[0]:
                    best = (s, b, phase2)
        _, bpm, phase = best
    return bpm, t0 + phase


def quantize(notes, bpm, t0, div=4):
    """Zeit -> Rasterpunkte (div je Viertel)."""
    q = 60 / bpm / div
    out = []
    for n in notes:
        a = round((n.on - t0) / q)
        b = max(a + 1, round((n.off - t0) / q))
        out.append((n.pitch, a, b, n.hand))
    return out


# ---------------------------------------------------------------- Melodie und Tonart

MAJOR_PROFILE = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
FIFTHS_OF_PC = {0: 0, 7: 1, 2: 2, 9: 3, 4: 4, 11: 5, 6: 6, 1: -5, 8: -4, 3: -3, 10: -2, 5: -1}


def detect_key(qnotes):
    hist = np.zeros(12)
    for p, a, b, _ in qnotes:
        hist[p % 12] += b - a
    best = max(range(12), key=lambda k: np.corrcoef(np.roll(MAJOR_PROFILE, k), hist)[0, 1])
    return best  # Dur-Grundton (Tonklasse); Moll wird über die parallele Dur-Tonart abgedeckt


def melody_line(qnotes, hand=1):
    sel = [n for n in qnotes if n[3] == hand] or qnotes
    by_on = {}
    for p, a, b, h in sel:
        if a not in by_on or p > by_on[a][0]:
            by_on[a] = (p, b)
    ons = sorted(by_on)
    mel = []
    for i, a in enumerate(ons):
        p, b = by_on[a]
        if i + 1 < len(ons):
            b = min(b, ons[i + 1])
        mel.append((p, a, b))
    # Töne, die vom Vorgänger übertönt werden (Begleitung in der rechten Hand), bleiben drin –
    # nur Gleichzeitiges wird auf den obersten Ton reduziert.
    return mel


def choose_shift(mel, tonic_pc, fixed=None):
    pitches = [p for p, _, _ in mel]
    def cost(s):
        out = sum(1 for p in pitches if not FLUTE_LOW <= p + s <= FLUTE_HIGH)
        fifths = FIFTHS_OF_PC[(tonic_pc + s) % 12]
        return (out, abs(fifths), abs(s))
    if fixed is not None:
        return fixed, cost(fixed)
    s = min(range(-36, 37), key=cost)
    return s, cost(s)


def fold_into_range(p):
    while p < FLUTE_LOW:
        p += 12
    while p > FLUTE_HIGH:
        p -= 12
    return p


# ---------------------------------------------------------------- Ausgabe

def write_musicxml(mel, shift, fifths, bpm, time_sig, title, composer, path, div=4):
    from music21 import stream, note, meter, key, tempo, metadata, duration

    s = stream.Part()
    s.append(meter.TimeSignature(time_sig))
    s.append(key.KeySignature(fifths))
    s.append(tempo.MetronomeMark(number=round(bpm)))
    pos = mel[0][1] - (mel[0][1] % (div * 4 * int(time_sig.split('/')[0]) // int(time_sig.split('/')[1])))
    # Auftakt: auf Taktanfang zurückrunden, davor Pausen
    for p, a, b in mel:
        if a > pos:
            r = note.Rest(); r.duration = duration.Duration((a - pos) / div); s.append(r)
        n = note.Note(fold_into_range(p + shift))
        n.duration = duration.Duration((b - a) / div)
        s.append(n)
        pos = b
    sc = stream.Score()
    sc.metadata = metadata.Metadata(title=title, composer=composer)
    s.partName = "Sopranflöte"
    sc.insert(0, s)
    sc = sc.makeNotation()
    # Tonnamen passend zur Tonart schreiben (b statt # in Be-Tonarten)
    for n in sc.recurse().notes:
        if fifths < 0 and n.pitch.accidental is not None and n.pitch.accidental.alter == 1:
            n.pitch = n.pitch.getEnharmonic()
        elif fifths > 0 and n.pitch.accidental is not None and n.pitch.accidental.alter == -1:
            n.pitch = n.pitch.getEnharmonic()
    sc.write("musicxml", fp=path)


def write_midi(notes, bpm, path):
    import mido
    mid = mido.MidiFile(ticks_per_beat=480)
    for hand in (1, 0):
        tr = mido.MidiTrack(); mid.tracks.append(tr)
        tr.append(mido.MetaMessage("track_name", name="rechte Hand" if hand else "linke Hand"))
        if hand:
            tr.append(mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(bpm)))
        ev = []
        for n in notes:
            if n.hand == hand:
                ev.append((n.on, 1, n.pitch)); ev.append((n.off, 0, n.pitch))
        ev.sort(key=lambda e: (e[0], e[1]))
        last = 0
        for t, kind, p in ev:
            tick = int(mido.second2tick(t, 480, mido.bpm2tempo(bpm)))
            tr.append(mido.Message("note_on" if kind else "note_off", note=p, velocity=80 if kind else 0,
                                   channel=0 if hand else 1, time=max(0, tick - last)))
            last = max(last, tick)
    mid.save(path)


def debug_image(med, kb: Keyboard, path):
    img = med.copy()
    cv2.line(img, (0, kb.top), (img.shape[1], kb.top), (0, 255, 0), 1)
    cv2.line(img, (0, kb.bottom), (img.shape[1], kb.bottom), (0, 255, 0), 1)
    for m, x in kb.xs.items():
        y = kb.y_black if m % 12 in BLACK_PC else kb.y_white
        cv2.circle(img, (int(x), y), 3, (0, 0, 255), -1)
        if m % 12 == 0:
            cv2.putText(img, f"C{m // 12 - 1}", (int(x) - 8, kb.bottom - 4), cv2.FONT_HERSHEY_SIMPLEX, 0.35, (255, 0, 0), 1)
    cv2.imwrite(path, img)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("video")
    ap.add_argument("--out", default="ergebnis", help="Dateiname ohne Endung")
    ap.add_argument("--title", default="Ohne Titel")
    ap.add_argument("--composer", default="")
    ap.add_argument("--start", type=float, default=0.0)
    ap.add_argument("--end", type=float)
    ap.add_argument("--bpm", type=float)
    ap.add_argument("--time", default="4/4")
    ap.add_argument("--shift", type=int, help="Halbtöne verschieben (statt automatisch)")
    ap.add_argument("--hand", choices=["rechts", "links"], default="rechts")
    ap.add_argument("--sat", type=int, default=70, help="Mindest-Sättigung einer leuchtenden Taste (0–255)")
    ap.add_argument("--diff", type=int, default=60, help="Mindest-Farbabstand zur ruhenden Taste")
    ap.add_argument("--kb-top", type=int); ap.add_argument("--kb-bottom", type=int)
    ap.add_argument("--lowest", type=int, help="MIDI-Nummer der tiefsten sichtbaren Taste (nur für die Oktavlage)")
    ap.add_argument("--debug", action="store_true")
    a = ap.parse_args()

    med = median_frame(a.video, a.start, a.end)
    kb = find_keyboard(med, a.lowest, a.kb_top, a.kb_bottom)
    print(f"Klaviatur: Zeilen {kb.top}–{kb.bottom}, {len(kb.xs)} Tasten, {min(kb.xs)}–{max(kb.xs)}")
    if a.debug:
        debug_image(med, kb, a.out + "_klaviatur.png")
    midis, times, colors, on = scan(a.video, kb, a.start, a.end, a.sat, a.diff, med)
    hands, h_r, h_l, sep = hue_clusters(colors, on, midis)
    print(f"Farbton rechte Hand ≈ {h_r * 2:.0f}°, linke Hand ≈ {h_l * 2:.0f}° (Abstand {sep * 2:.0f}°)")
    if sep * 2 < 25:
        print("Warnung: beide Hände haben fast dieselbe Farbe – Trennung unsicher.")
    notes = to_notes(midis, times, hands)
    print(f"{len(notes)} Töne erkannt ({sum(n.hand == 1 for n in notes)} rechts, {sum(n.hand == 0 for n in notes)} links)")
    bpm, t0 = estimate_tempo(notes, a.bpm)
    print(f"Tempo ≈ {bpm:.1f} Viertel/min")
    q = quantize(notes, bpm, t0)
    mel = melody_line(q, 1 if a.hand == "rechts" else 0)
    tonic = detect_key([n for n in q])
    shift, (outside, fifths_abs, _) = choose_shift(mel, tonic, a.shift)
    fifths = FIFTHS_OF_PC[(tonic + shift) % 12]
    names = ["C", "Des", "D", "Es", "E", "F", "Ges", "G", "As", "A", "B", "H"]
    print(f"Tonart Original ≈ {names[tonic]}-Dur (oder parallel Moll); für Flöte um {shift:+d} Halbtöne -> "
          f"{names[(tonic + shift) % 12]}-Dur, {abs(fifths)} Vorzeichen; {outside} Töne außerhalb c¹–d³ (oktaviert)")
    write_midi(notes, bpm, a.out + "_klavier.mid")
    write_musicxml(mel, shift, fifths, bpm, a.time, a.title, a.composer, a.out + ".musicxml")
    print(f"Geschrieben: {a.out}.musicxml (Flöte), {a.out}_klavier.mid (beide Hände, roh)")


if __name__ == "__main__":
    main()
