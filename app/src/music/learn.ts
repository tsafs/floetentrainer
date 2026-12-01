// Töne lernen (Menüpunkt „Töne lernen“, docs/app-liederbuch.md): Noten, Namen und Griffe der 25 Töne der
// Grifftabelle verbinden – ohne Mikrofon, ohne Stufen. Sie tippt vorher an, welche Töne sie schon kann;
// geübt werden die übrigen. Ein Ton gilt als gelernt, wenn er LEARNED_STREAK-mal hintereinander richtig war.

import { CHART, fingeringDistance, note, type Note } from "./notes";

/** Arten der Karten */
export type CardKind = "name" | "grip" | "gripname" | "note";
export const CARD_KINDS: CardKind[] = ["name", "grip", "gripname", "note"];
export const CARD_LABEL: Record<CardKind, string> = {
  name: "Wie heißt die Note?",
  grip: "Welcher Griff gehört zur Note?",
  gripname: "Welcher Ton ist das?",
  note: "Wo steht dieser Ton?",
};

/** so oft hintereinander richtig, dann gilt ein Ton als gelernt */
export const LEARNED_STREAK = 5;
/** Karten je Durchgang */
export const SESSION_CARDS = 20;
/** Auswahlmöglichkeiten je Karte */
export const CHOICES = 4;

export interface Card {
  kind: CardKind;
  /** gefragter Ton (Kennung der Grifftabelle) */
  id: string;
  /** Auswahl (Kennungen), darin genau einmal id */
  choices: string[];
}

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

/**
 * Auswahl zu einem Ton: die nächstgelegenen Töne (bei Griffen die ähnlichsten Griffe), damit es nicht zu
 * leicht ist; bei Griffen ohne doppelte Griffbilder. Reihenfolge gemischt.
 */
export function choicesFor(id: string, kind: CardKind, rng: () => number, n = CHOICES): string[] {
  const t = note(id);
  const others = CHART.filter((x) => x.id !== id);
  let ranked: Note[];
  if (kind === "grip") {
    ranked = [...others].sort((a, b) => fingeringDistance(a.fingering, t.fingering) - fingeringDistance(b.fingering, t.fingering) || Math.abs(a.midi - t.midi) - Math.abs(b.midi - t.midi));
    ranked = ranked.filter((x) => x.fingering !== t.fingering);
  } else {
    ranked = [...others].sort((a, b) => Math.abs(a.midi - t.midi) - Math.abs(b.midi - t.midi) || rng() - 0.5);
  }
  // aus den sechs nächsten drei zufällig, damit sich die Auswahl abwechselt
  const near = ranked.slice(0, Math.max(n + 2, 6));
  const picked: string[] = [];
  while (picked.length < n - 1 && near.length) picked.push(near.splice(Math.floor(rng() * near.length), 1)[0].id);
  const all = [id, ...picked];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

/** nächste Karte */
export function nextCard(pool: string[], streak: Record<string, number>, last: Card | null, rng: () => number): Card {
  const id = pickNote(pool, streak, last?.id ?? null, rng);
  const kinds = last ? CARD_KINDS.filter((k) => k !== last.kind) : CARD_KINDS;
  const kind = kinds[Math.floor(rng() * kinds.length)];
  return { kind, id, choices: choicesFor(id, kind, rng) };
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
