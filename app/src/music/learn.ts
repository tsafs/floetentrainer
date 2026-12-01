// Töne lernen (Menüpunkt „Töne lernen“, docs/app-liederbuch.md): Noten, Namen und Griffe der 25 Töne der
// Grifftabelle verbinden – ohne Mikrofon, ohne Stufen. Sie tippt vorher an, welche Töne sie schon kann;
// geübt werden die übrigen. Ein neuer Ton wird beim ersten Mal vorgestellt. Ein Ton gilt als gelernt, wenn er
// LEARNED_STREAK-mal hintereinander richtig war.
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

/** Töne, die geübt werden: alle, die sie noch nicht kann; kann sie alle, dann alle */
export function practicePool(known: string[]): string[] {
  const k = new Set(known);
  const rest = CHART.filter((n) => !k.has(n.id)).map((n) => n.id);
  return rest.length ? rest : CHART.map((n) => n.id);
}

/** Ton ziehen: seltener richtig beantwortete Töne öfter, nicht zweimal hintereinander derselbe */
export function pickNote(pool: string[], streak: Record<string, number>, last: string | null, rng: () => number): string {
  const cands = pool.length > 1 ? pool.filter((id) => id !== last) : pool;
  const weights = cands.map((id) => 1 / (1 + (streak[id] ?? 0)));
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
export function choicesFor(id: string, kind: CardKind, rng: () => number, n = CHOICES): string[] {
  const t = note(id);
  const ranked = CHART.filter((c) => c.id !== id && !(kind === "name" && c.name === t.name))
    .map((c) => ({ c, s: confusability(t, c, kind) + rng() * 1.5 }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.c);
  const chosen: Note[] = [t];
  for (const c of ranked) {
    if (chosen.length >= n) break;
    if (chosen.every((x) => x.fingering !== c.fingering && x.midi !== c.midi)) chosen.push(c);
  }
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
export function nextStep(pool: string[], streak: Record<string, number>, last: { id: string; kind?: CardKind } | null, rng: () => number): Step {
  const id = pickNote(pool, streak, last?.id ?? null, rng);
  if (streak[id] === undefined) return { type: "intro", id };
  const kinds = last?.kind ? CARD_KINDS.filter((k) => k !== last.kind) : CARD_KINDS;
  const kind = kinds[Math.floor(rng() * kinds.length)];
  return { type: "card", kind, id, choices: choicesFor(id, kind, rng) };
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
