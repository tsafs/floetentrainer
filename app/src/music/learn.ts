// Töne lernen (Menüpunkt „Töne lernen“, docs/app-liederbuch.md): Noten, Namen und Griffe der 25 Töne der
// Grifftabelle verbinden – ohne Mikrofon. Sie tippt vorher an, welche Töne sie schon kann. Neue Töne kommen
// nicht alle auf einmal, sondern in der Reihenfolge der früheren Lernstufen (Git-Stand 44330f2,
// src/music/levels.ts): erst die Gruppe, in der noch unbekannte Töne stehen; ist sie gelernt, die nächste.
// Bekannte Töne kommen zur Wiederholung seltener dazu. Ein neuer Ton wird beim ersten Mal vorgestellt. Ein
// Ton gilt als gelernt, wenn er LEARNED_STREAK-mal hintereinander richtig war.
// Kartenarten und Auswahl der falschen Antworten wie in der früheren Übung (Git-Stand 44330f2,
// src/srs/choices.ts): Note → Name, Note → Griff, Griff → Note.

import { CHART, fingeringDistance, note, type Note } from "./notes";

/** Arten der Karten (wie früher): Note → Name, Note → Griff, Griff → Note */
export type CardKind = "name" | "griff" | "note";
export const CARD_KINDS: CardKind[] = ["name", "griff", "note"];
export const QUESTION: Record<CardKind, string> = {
  name: "Wie heißt diese Note?",
  griff: "Welcher Griff gehört dazu?",
  note: "Welche Note hat diesen Griff?",
};

/** so oft hintereinander richtig, dann gilt ein Ton als gelernt */
export const LEARNED_STREAK = 5;
/** Karten je Durchgang */
export const SESSION_CARDS = 20;
/** Auswahlmöglichkeiten je Karte */
export const CHOICES = 4;

export type Step = { type: "intro"; id: string } | { type: "card"; kind: CardKind; id: string; choices: string[] };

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
  { notes: ["es2", "gis2", "b2"], label: "schwierige hohe Griffe" },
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

/**
 * Töne, die geübt werden: die neuen der aktuellen Gruppe und zur Wiederholung die bekannten (seltener, siehe
 * pickNote). Kann sie alle, dann alle zur Wiederholung.
 */
export function practicePool(known: string[]): string[] {
  const now = currentNew(known);
  const order = CHART.map((n) => n.id);
  return order.filter((id) => now.includes(id) || known.includes(id));
}

/** Anteil der Wiederholung bekannter Töne gegenüber einem neuen Ton */
const REVIEW_WEIGHT = 0.25;

/**
 * Ton ziehen: neue Töne, die seltener richtig waren, öfter; bekannte Töne seltener (Wiederholung); nicht
 * zweimal hintereinander derselbe.
 */
export function pickNote(pool: string[], streak: Record<string, number>, last: string | null, rng: () => number, known: string[] = []): string {
  const cands = pool.length > 1 ? pool.filter((id) => id !== last) : pool;
  const allKnown = cands.every((id) => known.includes(id));
  const weights = cands.map((id) => (known.includes(id) && !allKnown ? REVIEW_WEIGHT : 1 / (1 + (streak[id] ?? 0))));
  const sum = weights.reduce((a, b) => a + b, 0);
  let r = rng() * sum;
  for (let i = 0; i < cands.length; i++) {
    r -= weights[i];
    if (r <= 0) return cands[i];
  }
  return cands[cands.length - 1];
}

/** Wie leicht lässt sich c mit t verwechseln? Höher = verwechselbarer (wie früher in srs/choices.ts). */
export function confusability(t: Note, c: Note, kind: CardKind): number {
  const dp = Math.abs(t.pos - c.pos);
  const dm = Math.abs(t.midi - c.midi);
  const fd = fingeringDistance(t.fingering, c.fingering);
  let s = 0;
  if (dp === 1) s += 5; // Nachbarnote (Linie/Zwischenraum)
  if (dp === 0) s += 5; // gleiche Stelle, anderes Vorzeichen
  if (dm === 12 && t.name === c.name) s += 4; // andere Oktave
  if (dp === 2) s += 2;
  if (dm <= 2) s += 1;
  const w = kind === "griff" ? 2 : 1;
  if (fd <= 1) s += 3 * w;
  else if (fd <= 2) s += 2 * w;
  else if (fd <= 3) s += 1 * w;
  return s;
}

/**
 * Antwortmöglichkeiten (mit der richtigen): die verwechselbarsten Töne, nie gleicher Griff oder gleiche
 * Höhe, bei Namen nie derselbe Name in anderer Oktave (die kleine Zahl übersieht man leicht). Gemischt.
 */
export function choicesFor(id: string, kind: CardKind, rng: () => number, n = CHOICES, familiar: string[] = []): string[] {
  const t = note(id);
  const ranked = CHART.filter((c) => c.id !== id && !(kind === "name" && c.name === t.name))
    .map((c) => ({ c, s: confusability(t, c, kind) + rng() * 1.5 }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.c);
  // wie früher: zuerst Töne, die sie schon kennt bzw. gerade lernt; reichen sie nicht, auch spätere
  const fam = new Set(familiar);
  const chosen: Note[] = [t];
  const take = (list: Note[]) => {
    for (const c of list) {
      if (chosen.length >= n) break;
      if (chosen.every((x) => x.fingering !== c.fingering && x.midi !== c.midi)) chosen.push(c);
    }
  };
  take(ranked.filter((c) => fam.has(c.id)));
  take(ranked.filter((c) => !fam.has(c.id)));
  const ids = chosen.map((c) => c.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

/**
 * Nächster Schritt: ein Ton, der noch nie dran war, wird erst vorgestellt; sonst eine Karte, die Art
 * wechselt von Karte zu Karte.
 */
export function nextStep(pool: string[], streak: Record<string, number>, last: { id: string; kind?: CardKind } | null, rng: () => number, known: string[] = []): Step {
  // neue Töne der Gruppe, die noch nicht vorgestellt wurden, zuerst vorstellen (in Gruppen-Reihenfolge)
  const unseen = pool.find((id) => streak[id] === undefined && !known.includes(id));
  if (unseen) return { type: "intro", id: unseen };
  const id = pickNote(pool, streak, last?.id ?? null, rng, known);
  const kinds = last?.kind ? CARD_KINDS.filter((k) => k !== last.kind) : CARD_KINDS;
  const kind = kinds[Math.floor(rng() * kinds.length)];
  return { type: "card", kind, id, choices: choicesFor(id, kind, rng, CHOICES, pool) };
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
