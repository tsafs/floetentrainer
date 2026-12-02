// Tonleitern (Menüpunkt „Tonleitern“): Dur- und Molltonleitern, die auf der Sopranflöte liegen (c¹–d³), als
// Lieder zum Ansehen, Vorspielen und Mitspielen. Je Tonart: Tonleiter (erst in Vierteln, dann in Achteln),
// Dreiklänge (Tonika, Subdominante, Dominante) und gebrochene Terzen; bei Moll die Tonleiter natürlich,
// harmonisch und melodisch. Erzeugt als ABC-Text und mit dem ABC-Leser (./abc.ts) gelesen.

import { parseAbc } from "./abc";
import type { Song } from "./model";

type Letter = 0 | 1 | 2 | 3 | 4 | 5 | 6; // c d e f g a h
const SEMI = [0, 2, 4, 5, 7, 9, 11];
const ABC_LETTER = ["C", "D", "E", "F", "G", "A", "B"];
const DE_LETTER = ["c", "d", "e", "f", "g", "a", "h"];
const SHARP_ORDER: Letter[] = [3, 0, 4, 1, 5, 2, 6];

export type ScaleMode = "dur" | "moll";
export type ScaleKind = "tonleiter" | "harmonisch" | "melodisch" | "dreiklaenge" | "terzen";
export const SCALE_KIND_LABEL: Record<ScaleKind, string> = {
  tonleiter: "Tonleiter",
  harmonisch: "harmonisch",
  melodisch: "melodisch",
  dreiklaenge: "Dreiklänge",
  terzen: "Terzen",
};

interface KeyDef {
  /** deutscher Name des Grundtons, z. B. "fis", "b", "Es" (Dur groß) */
  name: string;
  mode: ScaleMode;
  /** Vorzeichen: +n Kreuze, −n Be */
  fifths: number;
  /** Stammton und Vorzeichen des Grundtons */
  letter: Letter;
  alter: number;
  /** ABC-Tonartangabe */
  abcKey: string;
}

/** Dur und Moll bis fünf Vorzeichen, im Quintenzirkel */
export const SCALE_KEYS: KeyDef[] = [
  { name: "C", mode: "dur", fifths: 0, letter: 0, alter: 0, abcKey: "C" },
  { name: "G", mode: "dur", fifths: 1, letter: 4, alter: 0, abcKey: "G" },
  { name: "D", mode: "dur", fifths: 2, letter: 1, alter: 0, abcKey: "D" },
  { name: "A", mode: "dur", fifths: 3, letter: 5, alter: 0, abcKey: "A" },
  { name: "E", mode: "dur", fifths: 4, letter: 2, alter: 0, abcKey: "E" },
  { name: "H", mode: "dur", fifths: 5, letter: 6, alter: 0, abcKey: "B" },
  { name: "F", mode: "dur", fifths: -1, letter: 3, alter: 0, abcKey: "F" },
  { name: "B", mode: "dur", fifths: -2, letter: 6, alter: -1, abcKey: "Bb" },
  { name: "Es", mode: "dur", fifths: -3, letter: 2, alter: -1, abcKey: "Eb" },
  { name: "As", mode: "dur", fifths: -4, letter: 5, alter: -1, abcKey: "Ab" },
  { name: "Des", mode: "dur", fifths: -5, letter: 1, alter: -1, abcKey: "Db" },
  { name: "a", mode: "moll", fifths: 0, letter: 5, alter: 0, abcKey: "Am" },
  { name: "e", mode: "moll", fifths: 1, letter: 2, alter: 0, abcKey: "Em" },
  { name: "h", mode: "moll", fifths: 2, letter: 6, alter: 0, abcKey: "Bm" },
  { name: "fis", mode: "moll", fifths: 3, letter: 3, alter: 1, abcKey: "F#m" },
  { name: "cis", mode: "moll", fifths: 4, letter: 0, alter: 1, abcKey: "C#m" },
  { name: "d", mode: "moll", fifths: -1, letter: 1, alter: 0, abcKey: "Dm" },
  { name: "g", mode: "moll", fifths: -2, letter: 4, alter: 0, abcKey: "Gm" },
  { name: "c", mode: "moll", fifths: -3, letter: 0, alter: 0, abcKey: "Cm" },
  { name: "f", mode: "moll", fifths: -4, letter: 3, alter: 0, abcKey: "Fm" },
  { name: "b", mode: "moll", fifths: -5, letter: 6, alter: -1, abcKey: "Bbm" },
];

/** Vorzeichen der Tonart je Stammton */
function keyAlters(fifths: number): number[] {
  const a = [0, 0, 0, 0, 0, 0, 0];
  if (fifths > 0) for (const l of SHARP_ORDER.slice(0, fifths)) a[l] = 1;
  if (fifths < 0) for (const l of [...SHARP_ORDER].reverse().slice(0, -fifths)) a[l] = -1;
  return a;
}

/** ein Ton als Stufe: diatonischer Index (Stammton + 7 × Oktave) und Vorzeichen */
interface Tone {
  d: number;
  alter: number;
}
const midiOf = (t: Tone) => 48 + 12 * Math.floor(t.d / 7) + SEMI[((t.d % 7) + 7) % 7] + t.alter;

/** ABC-Text der Töne (Längen in Achteln) mit Vorzeichen, wo sie von Tonart bzw. Takt abweichen; 8 Achtel je Takt */
function abcNotes(tones: { t: Tone; len: number }[], fifths: number): string {
  const ka = keyAlters(fifths);
  let bar = new Map<number, number>();
  let filled = 0;
  const out: string[] = [];
  let line: string[] = [];
  let bars = 0;
  for (const { t, len } of tones) {
    const l = ((t.d % 7) + 7) % 7;
    const oct = Math.floor(t.d / 7); // 1 = eingestrichen
    const cur = bar.get(t.d) ?? ka[l];
    let acc = "";
    if (t.alter !== cur) {
      acc = t.alter === 1 ? "^" : t.alter === -1 ? "_" : t.alter === 0 ? "=" : t.alter === 2 ? "^^" : "__";
      bar.set(t.d, t.alter);
    }
    const pitch = oct >= 2 ? ABC_LETTER[l].toLowerCase() + "'".repeat(oct - 2) : ABC_LETTER[l] + ",".repeat(Math.max(0, 1 - oct));
    line.push(acc + pitch + (len === 1 ? "" : String(len)));
    filled += len;
    if (filled >= 8) {
      filled = 0;
      bar = new Map();
      line.push("|");
      bars++;
      if (bars % 4 === 0) {
        out.push(line.join(" "));
        line = [];
      }
    }
  }
  if (line.length) out.push(line.join(" "));
  return out.join("\n").replace(/\|$/, "|]").replace(/\| *$/, "|]");
}

/** tiefste Lage des Grundtons ab c¹ */
function tonicTone(k: KeyDef): Tone {
  let t: Tone = { d: k.letter + 7, alter: k.alter }; // eingestrichene Oktave
  if (midiOf(t) < 60) t = { d: t.d + 7, alter: t.alter };
  return t;
}

/** Stufe i (0 = Grundton) der Tonleiter; raise: Stufen, die (harmonisch/melodisch Moll) erhöht werden */
function degree(k: KeyDef, i: number, raise: number[] = []): Tone {
  const base = tonicTone(k).d;
  const d = base + i;
  const l = ((d % 7) + 7) % 7;
  let alter = keyAlters(k.fifths)[l];
  const deg = ((i % 7) + 7) % 7;
  if (raise.includes(deg)) alter += 1;
  return { d, alter };
}

export interface ScaleEntry {
  id: string;
  title: string;
  key: KeyDef;
  kind: ScaleKind;
  /** Zahl der Oktaven der Tonleiter */
  octaves: number;
  abc: string;
}

const keyTitle = (k: KeyDef) => `${k.name}-${k.mode === "dur" ? "Dur" : "Moll"}`;
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ü/g, "ue")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function header(id: number, title: string, k: KeyDef, note: string, bpm: number): string {
  return `X:${id}\nT:${title}\nN:${note}\nM:4/4\nL:1/8\nQ:1/4=${bpm}\nK:${k.abcKey}\n`;
}

/** Tonleiter auf und ab: erst Viertel, dann Achtel, Schluss mit ganzer Note */
function scaleTones(k: KeyDef, octaves: number, up: number[] = [], down: number[] = []): { t: Tone; len: number }[] {
  const n = 7 * octaves;
  const asc = Array.from({ length: n + 1 }, (_, i) => degree(k, i, up));
  const desc = Array.from({ length: n + 1 }, (_, i) => degree(k, n - i, down));
  const out: { t: Tone; len: number }[] = [];
  // Viertel: hinauf und hinunter (je n+1 Töne; bei einer Oktave 8 + 8 = 4 Takte)
  for (const t of asc) out.push({ t, len: 2 });
  for (const t of desc) out.push({ t, len: 2 });
  // zwei Oktaven: 15 + 15 Viertel = 30 – mit zwei Vierteln Grundton auf 32 auffüllen
  if (octaves === 2) out.push({ t: asc[0], len: 4 });
  // Achtel: hinauf und hinunter
  for (const t of asc) out.push({ t, len: 1 });
  for (const t of desc) out.push({ t, len: 1 });
  if (octaves === 2) out.push({ t: asc[0], len: 2 });
  out.push({ t: asc[0], len: 8 });
  return out;
}

/** Dreiklänge: Tonika, Subdominante, Dominante, Tonika – je gebrochen auf und ab */
function triadTones(k: KeyDef): { t: Tone; len: number }[] {
  const raise = k.mode === "moll" ? [6] : []; // Dominante in Moll mit Leitton
  // Lage je Akkord: über dem Grundton, oder eine Oktave tiefer, wenn es oben nicht mehr passt
  const fits = (ts: Tone[]) => ts.every((t) => midiOf(t) >= 60 && midiOf(t) <= 86);
  const chord = (root: number) => {
    for (const r of [root, root - 7, root + 7]) {
      const c = [r, r + 2, r + 4, r + 7].map((i) => degree(k, i, raise));
      if (fits(c)) return c;
    }
    return [root, root + 2, root + 4, root + 7].map((i) => degree(k, i, raise));
  };
  const out: { t: Tone; len: number }[] = [];
  for (const root of [0, 3, 4, 0]) {
    const c = chord(root);
    // 1 3 5 8 5 3 1 (Viertel, Achtel …): 4 Achtel hinauf, 3 hinunter, Grundton als Viertel → 8/8 + Takt halten
    for (const t of c) out.push({ t, len: 1 });
    out.push({ t: c[2], len: 1 }, { t: c[1], len: 1 }, { t: c[0], len: 2 });
  }
  // dasselbe in Vierteln zur Ruhe, Schluss
  for (const root of [0, 4, 0]) {
    const c = chord(root);
    for (const t of c) out.push({ t, len: 2 });
  }
  out.push({ t: degree(k, 0), len: 8 });
  return out;
}

/** gebrochene Terzen: 1-3 2-4 … hinauf, 8-6 7-5 … hinunter */
function thirdTones(k: KeyDef): { t: Tone; len: number }[] {
  const out: { t: Tone; len: number }[] = [];
  for (let i = 0; i < 7; i++) out.push({ t: degree(k, i), len: 1 }, { t: degree(k, i + 2), len: 1 });
  out.push({ t: degree(k, 7), len: 2 });
  for (let i = 7; i > 1; i--) out.push({ t: degree(k, i), len: 1 }, { t: degree(k, i - 2), len: 1 });
  out.push({ t: degree(k, 1), len: 2 }, { t: degree(k, 0), len: 2 });
  out.push({ t: degree(k, 0), len: 8 });
  return out;
}

/** alle Einträge (Tonarten × Übungen), die ganz in c¹–d³ liegen */
export function scaleEntries(): ScaleEntry[] {
  const out: ScaleEntry[] = [];
  let x = 1;
  for (const k of SCALE_KEYS) {
    const t0 = midiOf(tonicTone(k));
    const octaves = t0 + 24 <= 86 ? 2 : 1;
    const name = keyTitle(k);
    const add = (kind: ScaleKind, title: string, note: string, tones: { t: Tone; len: number }[], bpm: number) => {
      if (tones.some(({ t }) => midiOf(t) < 60 || midiOf(t) > 86)) return;
      out.push({ id: `tl-${slug(name)}-${kind}`, title, key: k, kind, octaves, abc: header(x++, title, k, note, bpm) + abcNotes(tones, k.fifths) });
    };
    const oct = octaves === 2 ? " über zwei Oktaven" : "";
    if (k.mode === "dur") {
      add("tonleiter", `${name}: Tonleiter`, `Tonleiter${oct} hinauf und hinunter, erst in Vierteln, dann in Achteln.`, scaleTones(k, octaves), 80);
    } else {
      add("tonleiter", `${name}: Tonleiter (natürlich)`, `Natürliches Moll${oct}, erst in Vierteln, dann in Achteln.`, scaleTones(k, octaves), 80);
      add("harmonisch", `${name}: Tonleiter (harmonisch)`, "Harmonisches Moll: die 7. Stufe ist erhöht (Leitton).", scaleTones(k, octaves, [6], [6]), 76);
      add("melodisch", `${name}: Tonleiter (melodisch)`, "Melodisches Moll: hinauf 6. und 7. Stufe erhöht, hinunter wie natürliches Moll.", scaleTones(k, octaves, [5, 6], []), 76);
    }
    add("dreiklaenge", `${name}: Dreiklänge`, "Tonika, Subdominante, Dominante, Tonika gebrochen – erst in Achteln, zum Schluss ruhig in Vierteln.", triadTones(k), 72);
    add("terzen", `${name}: Terzen`, "Gebrochene Terzen hinauf und hinunter, gleichmäßig und gebunden üben.", thirdTones(k), 72);
  }
  return out;
}

let cache: { entries: ScaleEntry[]; songs: Map<string, Song> } | null = null;

function load() {
  if (!cache) cache = { entries: scaleEntries(), songs: new Map() };
  return cache;
}

/** alle Tonleiter-Einträge */
export function allScales(): ScaleEntry[] {
  return load().entries;
}

/** Lied zu einem Tonleiter-Eintrag (null: unbekannt) */
export function scaleSongById(id: string): Song | null {
  const c = load();
  let s = c.songs.get(id);
  if (s) return s;
  const e = c.entries.find((x) => x.id === id);
  if (!e) return null;
  const t = parseAbc(e.abc).tunes[0];
  if (!t) return null;
  s = t.song;
  s.id = id;
  s.chapter = "Tonleitern";
  c.songs.set(id, s);
  return s;
}

/** deutscher Name eines Grundtons zum Anzeigen */
export function tonicLabel(k: KeyDef): string {
  return keyTitle(k);
}
export { DE_LETTER };
