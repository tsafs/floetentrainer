// Transponieren: ein Lied um Halbtöne verschieben – Tonart, Schreibweise jeder Note, Vorzeichen im Notenbild
// und Tonumfang (docs/app-liederbuch.md, „Tonart“). Gilt für Heft-Lieder und eigene Lieder gleich.
//
// Die neue Tonart ist die mit den wenigsten Vorzeichen (bei sechs: Ges statt Fis, wenn das Lied Be-Tonarten
// hatte, sonst Fis). Jede Note rückt um dieselbe Zahl von Stammtönen wie der Grundton, damit Intervalle
// richtig geschrieben bleiben (aus fis in D-Dur wird gis in E-Dur, nicht as). Ergäbe das ein Doppelkreuz
// oder Doppel-b, wird der Ton einfach geschrieben (die App kennt nur ♯ und ♭).

import type { Accidental, Alter, Bar, KeyInfo, Letter, Song, SongPitch } from "./model";
import { keyInfo } from "./parse";
import { FLUTE_HIGH, FLUTE_LOW } from "./range";

const LETTERS: Letter[] = ["c", "d", "e", "f", "g", "a", "h"];
const SEMI: Record<Letter, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, h: 11 };
const MAJ = ["Ces", "Ges", "Des", "As", "Es", "B", "F", "C", "G", "D", "A", "E", "H", "Fis", "Cis"];
const MIN = ["as", "es", "b", "f", "c", "g", "d", "a", "e", "h", "fis", "cis", "gis", "dis", "ais"];
/** Halbtöne bis zu diesem Wert werden angeboten (Liedseite und Hinzufügen) */
export const TRANSPOSE_MAX = 24;

export function germanName(letter: Letter, alter: number): string {
  if (alter === 0) return letter;
  if (alter === 1) return letter + "is";
  return ({ e: "es", a: "as", h: "b" } as Record<string, string>)[letter] ?? letter + "es";
}

function pitch(letter: Letter, alter: Alter, octave: number): SongPitch {
  const name = germanName(letter, alter);
  return { letter, alter, octave, name, id: name + octave, midi: 48 + 12 * octave + SEMI[letter] + alter, pos: 7 * octave + LETTERS.indexOf(letter) - 9 };
}

/** Grundton-Stammton (0 = c … 6 = h) einer Dur-Tonart mit `fifths` Vorzeichen */
const majorTonicStep = (fifths: number) => (((fifths * 4) % 7) + 7) % 7;

/** neue Vorzeichenzahl nach Verschieben um `semis` Halbtöne: die mit den wenigsten Vorzeichen */
export function shiftedFifths(fifths: number, semis: number): number {
  const d = (((semis * 7) % 12) + 12) % 12; // Quinten modulo 12
  const cands = [fifths + d, fifths + d - 12, fifths + d - 24, fifths + d + 12].filter((f) => Math.abs(f) <= 7);
  cands.sort((a, b) => Math.abs(a) - Math.abs(b) || (fifths < 0 ? a - b : b - a));
  return cands[0];
}

/** Zahl der Stammtöne, um die der Grundton rückt (passend zur Richtung und Größe von semis) */
function letterSteps(fifths: number, newFifths: number, semis: number): number {
  const want = (((majorTonicStep(newFifths) - majorTonicStep(fifths)) % 7) + 7) % 7;
  const approx = (semis * 7) / 12;
  let best = want;
  for (let k = -5; k <= 5; k++) {
    const c = want + 7 * k;
    if (Math.abs(c - approx) < Math.abs(best - approx)) best = c;
  }
  return best;
}

/** Ton um semis verschieben und dabei um steps Stammtöne rücken; zu weit entfernte Schreibweise wird vereinfacht */
function movePitch(p: SongPitch, semis: number, steps: number, preferSharp: boolean): SongPitch {
  const midi = p.midi + semis;
  const d = LETTERS.indexOf(p.letter) + 7 * p.octave + steps;
  const letter = LETTERS[((d % 7) + 7) % 7];
  const octave = Math.floor(d / 7);
  const alter = midi - (48 + 12 * octave + SEMI[letter]);
  if (alter >= -1 && alter <= 1) return pitch(letter, alter as Alter, octave);
  // einfache Schreibweise derselben Höhe
  const pc = ((midi % 12) + 12) % 12;
  const oct = Math.floor(midi / 12) - 4;
  const sharp: [Letter, Alter][] = [["c", 0], ["c", 1], ["d", 0], ["d", 1], ["e", 0], ["f", 0], ["f", 1], ["g", 0], ["g", 1], ["a", 0], ["a", 1], ["h", 0]];
  const flat: [Letter, Alter][] = [["c", 0], ["d", -1], ["d", 0], ["e", -1], ["e", 0], ["f", 0], ["g", -1], ["g", 0], ["a", -1], ["a", 0], ["h", -1], ["h", 0]];
  const [l, a] = (preferSharp ? sharp : flat)[pc];
  return pitch(l, a, oct);
}

/** Tonart verschieben (Vorzeichnung, Modus, Grundton) */
function moveKey(k: KeyInfo, semis: number): KeyInfo {
  const nf = shiftedFifths(k.fifths, semis);
  const base = keyInfo(k.minor ? MIN[nf + 7] : MAJ[nf + 7])!;
  const out: KeyInfo = { ...base };
  if (k.mode) out.mode = k.mode;
  if (k.tonic) out.tonic = tonicName(k.tonic, k.fifths, nf, semis);
  return out;
}

/** deutschen Tonnamen (ohne Oktave, z. B. "fis") verschieben */
function tonicName(name: string, fifths: number, nf: number, semis: number): string {
  const p = parseName(name);
  if (!p) return name;
  return movePitch(pitch(p[0], p[1], 1), semis, letterSteps(fifths, nf, semis), nf >= 0).name;
}

function parseName(name: string): [Letter, Alter] | null {
  const n = name.toLowerCase();
  if (n === "b") return ["h", -1];
  if (n === "es") return ["e", -1];
  if (n === "as") return ["a", -1];
  const m = /^([a-h])(is|es)?$/.exec(n);
  if (!m) return null;
  return [m[1] as Letter, m[2] === "is" ? 1 : m[2] === "es" ? -1 : 0];
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Tonartname nach dem Verschieben, z. B. „G-Dur“ → „A-Dur“, „a-Moll (dorisch)“ → „h-Moll (dorisch)“ */
export function shiftKeyName(keyName: string, fifths: number, semis: number): string {
  const m = /^([A-Ha-h](?:is|es|s)?)-(Dur|Moll)(.*)$/.exec(keyName);
  if (!m) return keyName;
  const nf = shiftedFifths(fifths, semis);
  const t = tonicName(m[1], fifths, nf, semis);
  return `${m[2] === "Dur" ? cap(t) : t}-${m[2]}${m[3]}`;
}

/** Vorzeichen im Notenbild neu bestimmen (Tonart je Takt, Abweichungen bis zum Taktende je Oktave) */
function assignAccidentals(bars: Bar[], first: KeyInfo): void {
  const sign: Record<number, Accidental> = { 1: "sharp", [-1]: "flat", 0: "natural" };
  let key = first;
  for (const bar of bars) {
    if (bar.keyChange) key = bar.keyChange;
    const state = new Map<string, number>();
    for (const e of bar.events) {
      if (e.kind !== "note") continue;
      const p = e.pitch;
      const k = p.letter + p.octave;
      const have = state.get(k) ?? key.alter[p.letter] ?? 0;
      state.set(k, p.alter);
      e.accidental = p.alter !== have ? sign[p.alter] : null;
    }
  }
}

/** Kopie des Lieds um semis Halbtöne verschoben (0: das Lied selbst). */
export function transposeSong(song: Song, semis: number): Song {
  semis = Math.round(semis);
  if (!semis) return song;
  const copy = structuredClone(song);
  const nf = shiftedFifths(copy.key.fifths, semis);
  const steps = letterSteps(copy.key.fifths, nf, semis);
  // Tonartwechsel im Lied: jeder Abschnitt mit seiner eigenen Tonart
  let kSteps = steps;
  let kSharp = nf >= 0;
  for (const bar of copy.bars) {
    if (bar.keyChange) {
      const nk = shiftedFifths(bar.keyChange.fifths, semis);
      kSteps = letterSteps(bar.keyChange.fifths, nk, semis);
      kSharp = nk >= 0;
      bar.keyChange = moveKey(bar.keyChange, semis);
    }
    for (const e of bar.events) if (e.kind === "note") e.pitch = movePitch(e.pitch, semis, kSteps, kSharp);
  }
  const old = copy.key;
  copy.key = moveKey(old, semis);
  copy.keyName = shiftKeyName(copy.keyName, old.fifths, semis);
  assignAccidentals(copy.bars, copy.key);
  let low = copy.notes[0].pitch;
  let high = low;
  for (const n of copy.notes) {
    if (n.pitch.midi < low.midi) low = n.pitch;
    if (n.pitch.midi > high.midi) high = n.pitch;
  }
  copy.range = { low, high };
  return copy;
}

/** liegt das Lied, um semis verschoben, im Umfang der Sopranflöte (c¹–d³)? */
export function fitsFlute(song: Song, semis: number): boolean {
  return song.range.low.midi + semis >= FLUTE_LOW && song.range.high.midi + semis <= FLUTE_HIGH;
}

/** über e² wird es für Anfängerinnen schwer (Daumen halb offen) */
const COMFORT_HIGH = 76;
/** bis hierher (g²) wird ein passendes Lied nicht verschoben */
const KEEP_HIGH = 79;

/**
 * Vorschlag zum Verschieben: im Umfang der Flöte, möglichst nicht über e², mit wenigen Vorzeichen und
 * möglichst wenig verschoben. 0, wenn das Lied schon passt und nicht über g² geht.
 */
export function suggestTranspose(song: Song): number {
  // passt es schon und geht höchstens bis g², bleibt es, wie es ist
  if (fitsFlute(song, 0) && song.range.high.midi <= KEEP_HIGH) return 0;
  let best = 0;
  let bestScore = Infinity;
  for (let t = -TRANSPOSE_MAX; t <= TRANSPOSE_MAX; t++) {
    const lo = song.range.low.midi + t;
    const hi = song.range.high.midi + t;
    let score = 0;
    if (lo < FLUTE_LOW) score += 100 + 10 * (FLUTE_LOW - lo);
    if (hi > FLUTE_HIGH) score += 100 + 10 * (hi - FLUTE_HIGH);
    if (hi > COMFORT_HIGH) score += 3 * (hi - COMFORT_HIGH);
    score += Math.abs(shiftedFifths(song.key.fifths, t));
    score += 0.3 * Math.abs(t);
    if (t === 0) score -= 0.5; // im Zweifel nicht verschieben
    if (score < bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}
