#!/usr/bin/env python3
"""Klavier-Video (Synthesia-Stil: leuchtende Tasten, fallende Balken) -> Flötenstimme als MusicXML.

Ablauf:
  1. Klaviatur im Bild finden (Median über viele Bilder = Tastatur ohne gedrückte Tasten).
  2. Schwarze Tasten erkennen, daraus Tastenbreite und Tonnamen (2er-/3er-Gruppen) ableiten.
  3. Je Bild prüfen, welche Tasten farbig leuchten; Farben in zwei Gruppen teilen (zwei Hände),
     die Gruppe mit den höheren Tönen ist die rechte Hand.
  4. Grundschlag verfolgen (auch bei schwankendem Tempo), Swing erkennen, auf das Raster runden.
  5. Melodie = oberster Ton der rechten Hand; in Tonart mit wenig Vorzeichen und in den Umfang
     der Sopranflöte (notiert c¹–d³) verschieben.
  6. Ausgabe: MusicXML (Melodie, für die App), MIDI (beide Hände, roh) und optional SVG-Vorschau.

Beispiel:
  python3 tools/synthesia2flute.py video.mp4 --out zokuse --title "Zokuse" --composer "iwamizu"
Wichtige Optionen: --start/--end (Sekunden, Vor- und Abspann weglassen), --bpm, --time 3/4, --swing,
--shift (Halbtöne statt automatischer Wahl), --debug (Kontrollbilder).
"""
from __future__ import annotations

import argparse
import math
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
    segs = runs_of(band < 90)
    widths = np.array([b - a + 1 for a, b in segs])
    if len(widths) < 5:
        sys.exit("Zu wenige schwarze Tasten erkannt. --kb-top/--kb-bottom prüfen.")
    mw = np.percentile(widths, 75)  # dünne Trennlinien zwischen weißen Tasten sind viel schmaler
    segs = [sg for sg, wd in zip(segs, widths) if 0.5 * mw <= wd <= 1.8 * mw]
    mw = np.median([b - a + 1 for a, b in segs])
    blacks = np.array([(a + b) / 2 for a, b in segs])

    # weiße Tasten: Trennlinien unterhalb der schwarzen Tasten
    wband = gray[y_white - 5: y_white + 6].mean(axis=0)
    seps = np.array([(a + b) / 2 for a, b in runs_of(wband < 0.75 * np.median(wband))])
    if len(seps) >= 10:
        wk = np.median(np.diff(seps))
        # nur regelmäßige Trennlinien behalten
        seps = seps[np.concatenate([[True], np.abs(np.diff(seps) / wk - np.round(np.diff(seps) / wk)) < 0.25])]
        # genaue Breite und Lage per Ausgleichsgerade (Median allein rundet auf ganze Pixel)
        idx = np.concatenate([[0], np.cumsum(np.round(np.diff(seps) / wk))])  # Schritt für Schritt zählen
        x0, wk = np.polyfit(idx, seps, 1)[::-1]
    else:
        # keine Trennlinien sichtbar: Tastenbreite aus Abständen gleicher schwarzer Tasten (eine Oktave = 7 weiße)
        if len(blacks) < 6:
            sys.exit("Klaviatur nicht erkannt.")
        wk = np.median(blacks[5:] - blacks[:-5]) / 7
        x0 = blacks[0]
    # Index der weißen Tasten-Grenze unter jeder schwarzen Taste (Grenze j liegt zwischen weißer j und j+1)
    bidx = [int(np.floor((x - x0) / wk + 0.5)) for x in blacks]
    has = set(bidx)
    # Grenzen in einer Oktave ab C: C|D, D|E, -, F|G, G|A, A|H, -  ->  Muster 1101110
    pat = [1, 1, 0, 1, 1, 1, 0]
    lo, hi = min(bidx) - 1, max(bidx) + 1
    best_o = max(range(7), key=lambda o: sum((1 if j in has else 0) == pat[(j - o) % 7] for j in range(lo, hi + 1)))
    # weiße Taste mit Index i liegt zwischen Grenze i-1 und i; Taste i = C, wenn (i - best_o) % 7 == 0
    white_steps = [0, 2, 4, 5, 7, 9, 11]
    black_of_bound = {0: 1, 1: 3, 3: 6, 4: 8, 5: 10}
    ref_c = 60
    xs = {}
    first = int(np.floor((0 - x0) / wk))
    last = int(np.ceil((w - x0) / wk)) + 1
    for i in range(first, last + 1):
        cx = x0 + wk * (i - 0.5)
        if cx < wk * 0.25 or cx > w - wk * 0.25:
            continue
        octv, step = divmod(i - best_o, 7)
        xs[ref_c + 12 * octv + white_steps[step]] = cx
    for x, j in zip(blacks, bidx):
        octv, bb = divmod(j - best_o, 7)
        if bb in black_of_bound:
            xs[ref_c + 12 * octv + black_of_bound[bb]] = x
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


def runs_of(mask):
    out, start = [], None
    for x, v in enumerate(mask):
        if v and start is None:
            start = x
        elif not v and start is not None:
            out.append((start, x - 1)); start = None
    if start is not None:
        out.append((start, len(mask) - 1))
    return out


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

def track_beats(notes, bpm_hint=None):
    """Grundschlag aus den Tönen verfolgen (frei gespielte Aufnahmen schwanken im Tempo)."""
    import librosa
    sr = 100
    env = np.zeros(int(max(n.off for n in notes) * sr) + 100)
    for n in notes:  # Begleitung (linke Hand) trägt den Schlag stärker
        env[int(n.on * sr)] += 2.0 if n.hand == 0 else 1.5
    env = np.convolve(env, np.hanning(7), "same")
    _, beats = librosa.beat.beat_track(onset_envelope=env, sr=sr, hop_length=1, start_bpm=bpm_hint or 80,
                                       tightness=1600, units="time")
    return np.asarray(beats, float)


def beat_pos(t, beats):
    """Zeit -> Position in Schlägen, an den Rändern linear fortgesetzt."""
    t = np.asarray(t, float)
    pos = np.interp(t, beats, np.arange(len(beats)))
    d0, d1 = beats[1] - beats[0], beats[-1] - beats[-2]
    pos = np.where(t < beats[0], (t - beats[0]) / d0, pos)
    return np.where(t > beats[-1], len(beats) - 1 + (t - beats[-1]) / d1, pos)


def detect_swing(notes, beats):
    """Liegen die Zwischentöne bei 1/3 und 5/6 des Schlags (Swing-Sechzehntel) statt bei 1/4 und 3/4?"""
    f = beat_pos([n.on for n in notes], beats) % 1
    near = lambda c: np.mean(np.abs(((f - c + 0.5) % 1) - 0.5) < 0.06)
    straight = near(0.25) + near(0.75)
    swung = near(1 / 3) + near(5 / 6)
    return swung > 1.3 * straight


SWING_MAP = [0, 1, 1, 2, 3, 3]  # Sechstel des Schlags -> Viertel des Schlags (lang-kurz wird gerade notiert)


def quantize_beats(notes, beats, swing):
    """Töne -> Raster in Vierteln eines Schlags."""
    def grid(t):
        p = beat_pos(t, beats)
        if swing:
            k = np.round(p * 6).astype(int)
            return (k // 6) * 4 + np.array(SWING_MAP)[k % 6]
        return np.round(p * 4).astype(int)
    on = grid([n.on for n in notes])
    off = grid([n.off for n in notes])
    return [(n.pitch, int(a), int(max(a + 1, b)), n.hand) for n, a, b in zip(notes, on, off)]


def find_downbeat(qnotes, measure):
    """Taktanfang: dort, wo die tiefen, langen Töne der linken Hand am häufigsten beginnen."""
    w = np.zeros(measure)
    for p, a, b, h in qnotes:
        if h == 0:
            w[a % measure] += (b - a) * (1 + (60 - min(p, 60)) / 12)
    return int(np.argmax(w))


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

LETTERS = "CDEFGAB"
SEMIS = [0, 2, 4, 5, 7, 9, 11]


def spell(midi, fifths):
    """Tonname passend zur Tonart: (Stammton, Vorzeichen, Oktave); Fremdtöne mit ♯ in Kreuz-, ♭ in Be-Tonarten."""
    sig = {}
    order = "FCGDAEB"
    for l in (order[:fifths] if fifths > 0 else order[::-1][:-fifths]):
        sig[l] = 1 if fifths > 0 else -1
    pc, octv = midi % 12, midi // 12 - 1
    for i, l in enumerate(LETTERS):  # leitereigen?
        alt = sig.get(l, 0)
        if (SEMIS[i] + alt) % 12 == pc:
            return l, alt, octv - ((SEMIS[i] + alt) - pc) // 12
    for alt in ((0, 1, -1) if fifths >= 0 else (0, -1, 1)):  # sonst Auflösungszeichen, dann ♯ bzw. ♭
        for i, l in enumerate(LETTERS):
            if (SEMIS[i] + alt) % 12 == pc:
                return l, alt, octv - ((SEMIS[i] + alt) - pc) // 12
    raise ValueError(midi)


def write_musicxml(mel, shift, fifths, bpm, time_sig, title, composer, path, div, start, swing=False):
    """mel: (midi, Anfang, Ende) im Raster mit `div` Einheiten je Viertel; `start` = Rasterpunkt des ersten Taktanfangs."""
    from music21 import stream, note, meter, key, tempo, metadata, duration, pitch, expressions

    s = stream.Part()
    s.append(meter.TimeSignature(time_sig))
    s.append(key.KeySignature(fifths))
    s.append(tempo.MetronomeMark(number=round(bpm)))
    if swing:
        s.append(expressions.TextExpression("Swing"))
    pos = start
    for p, a, b in mel:
        if a > pos:
            r = note.Rest(); r.duration = duration.Duration((a - pos) / div); s.append(r)
        step, alt, octv = spell(fold_into_range(p + shift), fifths)
        n = note.Note()
        n.pitch = pitch.Pitch(step=step, octave=octv, accidental=alt if alt else None)
        n.duration = duration.Duration((b - a) / div)
        s.append(n)
        pos = b
    sc = stream.Score()
    sc.metadata = metadata.Metadata(title=title, composer=composer)
    s.partName = "Sopranflöte"
    sc.insert(0, s)
    sc = sc.makeNotation()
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
    ap.add_argument("--swing", choices=["auto", "ja", "nein"], default="auto")
    ap.add_argument("--no-double", action="store_true", help="bei Swing nicht als Achtel im doppelten Tempo notieren")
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
    beats = track_beats(notes, a.bpm)
    swing = detect_swing(notes, beats) if a.swing == "auto" else a.swing == "ja"
    bpm = 60 / np.median(np.diff(beats))
    q = quantize_beats(notes, beats, swing)  # Raster: 4 je verfolgtem Schlag
    div = 4
    if swing and not a.no_double:  # Swing-Sechzehntel werden als Swing-Achtel im doppelten Tempo notiert
        bpm *= 2
        div = 2
    num, den = (int(x) for x in a.time.split("/"))
    measure = div * 4 * num // den
    first = min(x[1] for x in q)
    start = first - ((first - find_downbeat(q, measure)) % measure)
    print(f"Tempo ≈ {bpm:.0f} Viertel/min ({'Swing' if swing else 'gerade'}), Schwankung "
          f"{60 / np.diff(beats).max():.0f}–{60 / np.diff(beats).min():.0f} Schläge/min")
    mel = melody_line(q, 1 if a.hand == "rechts" else 0)
    tonic = detect_key([n for n in q])
    shift, (outside, fifths_abs, _) = choose_shift(mel, tonic, a.shift)
    fifths = FIFTHS_OF_PC[(tonic + shift) % 12]
    names = ["C", "Des", "D", "Es", "E", "F", "Ges", "G", "As", "A", "B", "H"]
    print(f"Tonart Original ≈ {names[tonic]}-Dur (oder parallel Moll); für Flöte um {shift:+d} Halbtöne -> "
          f"{names[(tonic + shift) % 12]}-Dur, {abs(fifths)} Vorzeichen; {outside} Töne außerhalb c¹–d³ (oktaviert)")
    write_midi(notes, bpm, a.out + "_klavier.mid")
    write_musicxml(mel, shift, fifths, bpm, a.time, a.title, a.composer, a.out + ".musicxml", div, start, swing)
    print(f"Geschrieben: {a.out}.musicxml (Flöte), {a.out}_klavier.mid (beide Hände, roh)")


if __name__ == "__main__":
    main()
