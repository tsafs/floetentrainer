// Töne lernen (Menüpunkt „Töne lernen“, docs/app-liederbuch.md): Noten lesen auf einer durchlaufenden
// Notenzeile wie das frühere Notenband (Git-Stand 44330f2, src/ui/band.ts) – ohne Mikrofon: sie tippt zur Note
// an der Lesemarke den Namen bzw. den Griff, dann gleitet das Band weiter. Sie tippt vorher an, welche Töne sie
// schon kann. Neue Töne kommen nicht alle auf einmal, sondern in der Reihenfolge der früheren Lernstufen
// (src/music/levels.ts): erst die Gruppe, in der noch unbekannte Töne stehen; ist sie gelernt, die nächste.
// Bekannte Töne kommen zur Wiederholung seltener dazu. Ein neuer Ton wird beim ersten Mal vorgestellt. Ein Ton
// gilt als gelernt, wenn er LEARNED_STREAK-mal hintereinander gleich richtig war.

import { CHART, note } from "./notes";

/** Antworten: Namen, Griffbilder oder beides abwechselnd (je Note zufällig) */
export type AnswerMode = "name" | "griff" | "mix";
/** Art der Antwort an einer einzelnen Note */
export type AnswerKind = "name" | "griff";

/** so oft hintereinander richtig, dann gilt ein Ton als gelernt */
export const LEARNED_STREAK = 5;
/** Noten je Band */
export const BAND_NOTES = 32;
/** höchstens so viele verschiedene Töne als Kern eines Bands */
export const BAND_SET_MAX = 7;
/** so viele Antwortknöpfe je Note (wenn genug Töne in der Nähe sind), mindestens CHOICES_MIN */
export const CHOICES = 6;
export const CHOICES_MIN = 4;
/** Gewicht eines Tons außerhalb des Kerns in der Notenfolge (relativ zu einem Kernton) */
const EXTRA_WEIGHT = 0.18;

/**
 * Reihenfolge, in der neue Töne dazukommen – die Lernstufen der früheren App (ohne die anderen
 * Schreibweisen, die nur gelesen wurden).
 */
export const STAGES: { notes: string[]; label?: string }[] = [
  { notes: ["h1", "a1", "g1"], label: "erste Töne" },
  { notes: ["c2", "d2"] },
  { notes: ["e1", "d1"] },
  { notes: ["fis1"] },
  { notes: ["e2", "f1"] },
  { notes: ["c1"] },
  { notes: ["cis2", "f2", "g2"] },
  { notes: ["a2", "h2", "c3"], label: "hohe Stammtöne" },
  { notes: ["b1", "es1"], label: "häufigste ♭-Töne" },
  { notes: ["cis1", "gis1", "fis2"], label: "♯-Töne" },
  { notes: ["es2", "gis2", "b2", "d3"], label: "schwierige hohe Griffe" },
];

/** neue Töne, die jetzt dran sind: die unbekannten aus der ersten Gruppe, die noch nicht ganz bekannt ist */
export function currentNew(known: string[]): string[] {
  const k = new Set(known);
  for (const st of STAGES) {
    const rest = st.notes.filter((id) => !k.has(id));
    if (rest.length) return rest;
  }
  return [];
}

/** Gruppe, die nach der aktuellen kommt (für den Hinweis „danach …“) */
export function upcomingNew(known: string[]): string[] {
  const k = new Set(known);
  const i = STAGES.findIndex((st) => st.notes.some((id) => !k.has(id)));
  if (i < 0) return [];
  for (const st of STAGES.slice(i + 1)) {
    const rest = st.notes.filter((id) => !k.has(id));
    if (rest.length) return rest;
  }
  return [];
}

/** neue Töne der Gruppe, die noch nicht vorgestellt wurden (in Reihenfolge der Gruppe) */
export function unseenNew(known: string[], streak: Record<string, number>): string[] {
  return currentNew(known).filter((id) => streak[id] === undefined);
}

/**
 * Töne eines Bands: der Kern sind die neuen der aktuellen Gruppe und bekannte zur Wiederholung, zuerst die
 * unsichersten und die benachbarten, höchstens BAND_SET_MAX. Dazu die übrigen bekannten Töne als „extra“: sie
 * tauchen ab und zu im Band auf, damit nicht immer nur dieselben Töne drankommen. Beides nach Tonhöhe.
 */
export function bandSet(known: string[], streak: Record<string, number>, rng: () => number): { inBand: string[]; extra: string[] } {
  const order = CHART.map((n) => n.id);
  const now = currentNew(known);
  const k = known.filter((id) => !now.includes(id));
  let inBand: string[];
  if (!now.length) {
    // alles bekannt: eine zufällige Auswahl zur Wiederholung
    inBand = [...k].sort(() => rng() - 0.5).slice(0, BAND_SET_MAX);
  } else {
    const center = now.reduce((sum, id) => sum + note(id).midi, 0) / now.length;
    const review = [...k].sort((a, b) => (streak[a] ?? 0) - (streak[b] ?? 0) + (Math.abs(note(a).midi - center) - Math.abs(note(b).midi - center)) / 6 + (rng() - 0.5));
    inBand = [...now, ...review.slice(0, Math.max(0, BAND_SET_MAX - now.length))];
  }
  const byPitch = (ids: string[]) => order.filter((id) => ids.includes(id));
  return { inBand: byPitch(inBand), extra: byPitch(k.filter((id) => !inBand.includes(id))) };
}

/**
 * Antwortknöpfe für eine Note: der richtige Ton und falsche Möglichkeiten – bevorzugt Töne des Bands, dazu
 * immer wieder andere Töne der Grifftabelle in der Nähe, damit sich die Auswahl nicht auswendig lernen lässt.
 * In zufälliger Reihenfolge, für jede Note neu.
 */
export function noteChoices(want: string, inBand: string[], rng: () => number, n = CHOICES): string[] {
  const w0 = note(want).midi;
  const pool = CHART.filter((c) => c.id !== want && Math.abs(c.midi - w0) <= 9).map((c) => ({
    id: c.id,
    w: (inBand.includes(c.id) ? 3 : 1) / (1 + Math.abs(c.midi - w0) / 6),
  }));
  const out = [want];
  while (out.length < n && pool.length) {
    const sum = pool.reduce((a, p) => a + p.w, 0);
    let r = rng() * sum;
    let i = pool.length - 1;
    for (let j = 0; j < pool.length; j++) {
      r -= pool[j].w;
      if (r <= 0) {
        i = j;
        break;
      }
    }
    out.push(pool[i].id);
    pool.splice(i, 1);
  }
  return shuffle(out, rng);
}

/** Antwortart je Note: bei „abwechselnd“ zufällig, aber höchstens dreimal dieselbe hintereinander */
export function answerKinds(mode: AnswerMode, n: number, rng: () => number): AnswerKind[] {
  if (mode !== "mix") return Array(n).fill(mode);
  const out: AnswerKind[] = [];
  for (let i = 0; i < n; i++) {
    const run3 = i >= 3 && out[i - 1] === out[i - 2] && out[i - 2] === out[i - 3];
    out.push(run3 ? (out[i - 1] === "name" ? "griff" : "name") : rng() < 0.5 ? "name" : "griff");
  }
  return out;
}

function shuffle<T>(a: T[], rng: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Notenfolge eines Bands: melodisch (meist Nachbartöne, oft Terzen, selten größere Sprünge), nie derselbe Ton
 * zweimal direkt hintereinander, neue Töne öfter als bekannte; jeder Ton des Kerns kommt vor. Töne aus extra
 * kommen nur ab und zu dazu.
 */
export function bandSequence(inBand: string[], known: string[], rng: () => number, n = BAND_NOTES, extra: string[] = []): string[] {
  if (inBand.length === 1 && !extra.length) return Array(n).fill(inBand[0]);
  const all = CHART.map((c) => c.id).filter((id) => inBand.includes(id) || extra.includes(id));
  const idx = new Map(all.map((id, i) => [id, i]));
  const isNew = (id: string) => !known.includes(id);
  const out: string[] = [];
  let cur = inBand.find(isNew) ?? inBand[0];
  out.push(cur);
  while (out.length < n) {
    const ci = idx.get(cur)!;
    const cands = all.filter((id) => id !== cur);
    const w = cands.map((id) => {
      const d = Math.abs(idx.get(id)! - ci);
      const near = d === 1 ? 4 : d === 2 ? 2 : 0.7;
      if (!inBand.includes(id)) return near * EXTRA_WEIGHT;
      const seen = out.filter((x) => x === id).length;
      return near * (isNew(id) ? 1.6 : 1) * (seen === 0 ? 3 : 1);
    });
    const sum = w.reduce((a, b) => a + b, 0);
    let r = rng() * sum;
    let pick = cands[cands.length - 1];
    for (let i = 0; i < cands.length; i++) {
      r -= w[i];
      if (r <= 0) {
        pick = cands[i];
        break;
      }
    }
    out.push(pick);
    cur = pick;
  }
  return out;
}

/** Notenfolge als ABC (Viertel im 4/4-Takt, Vorzeichen an jeder Note, wo nötig ein Auflösungszeichen) */
export function bandAbc(ids: string[]): string {
  const LET: Record<string, string> = { c: "C", d: "D", e: "E", f: "F", g: "G", a: "A", h: "B" };
  const bars: string[] = [];
  for (let b = 0; b < ids.length; b += 4) {
    const state = new Map<string, number>();
    const toks = ids.slice(b, b + 4).map((id) => {
      const n = note(id);
      const L = LET[n.letter];
      const key = n.letter + n.octave;
      let acc = "";
      if (n.alter !== 0) acc = n.alter > 0 ? "^" : "_";
      else if (state.get(key)) acc = "=";
      state.set(key, n.alter);
      const p = n.octave >= 2 ? L.toLowerCase() + "'".repeat(n.octave - 2) : L;
      return acc + p;
    });
    while (toks.length < 4) toks.push("z");
    bars.push(toks.join(" "));
  }
  return `X:1\nT:Notenband\nM:4/4\nL:1/4\nK:C\n${bars.join(" | ")} |]\n`;
}

/**
 * Antwort werten: Zählerstand des Tons erhöhen bzw. auf 0 setzen. Gibt true zurück, wenn der Ton dadurch
 * gelernt ist (und nimmt ihn in known auf).
 */
export function recordAnswer(learn: { known: string[]; streak: Record<string, number> }, id: string, right: boolean): boolean {
  if (!right) {
    learn.streak[id] = 0;
    return false;
  }
  const s = (learn.streak[id] ?? 0) + 1;
  learn.streak[id] = s;
  if (s >= LEARNED_STREAK && !learn.known.includes(id)) {
    learn.known = CHART.map((n) => n.id).filter((x) => x === id || learn.known.includes(x));
    return true;
  }
  return false;
}
