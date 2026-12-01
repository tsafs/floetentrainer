// Übungen (Menüpunkt „Übungen“): längere Übungsstücke nach gängiger Praxis im Blockflötenunterricht, je mit
// Bereich und Schwierigkeit, als ABC-Text (vom ABC-Leser ./abc.ts gelesen). Inhalt: ./exercise-data.ts.

import { parseAbc } from "./abc";
import { EXERCISE_DATA } from "./exercise-data";
import type { Song } from "./model";

export const EXERCISE_CATEGORIES = [
  "Lange Töne & Atem",
  "Bindungen (legato)",
  "Sprünge hoch und tief",
  "Zunge & Artikulation",
  "Rhythmus: langsam bis schnell",
  "Gabelgriffe & Halbtöne",
  "Hohe Töne (Daumen)",
  "Dreiklänge & Terzen",
  "Melodische Übungen",
] as const;
export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number];

export const EXERCISE_LEVELS = ["Einsteiger", "Fortgeschritten", "Anspruchsvoll"] as const;
export type ExerciseLevel = (typeof EXERCISE_LEVELS)[number];

export interface ExerciseDef {
  category: ExerciseCategory;
  level: ExerciseLevel;
  abc: string;
}

export interface ExerciseEntry extends ExerciseDef {
  id: string;
  title: string;
  /** Anleitung (N:-Feld) */
  note: string;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

let entries: ExerciseEntry[] | null = null;
const songs = new Map<string, Song>();

export function allExercises(): ExerciseEntry[] {
  if (entries) return entries;
  const taken = new Set<string>();
  entries = EXERCISE_DATA.map((d) => {
    const title = /^T:\s*(.+)$/m.exec(d.abc)?.[1].trim() ?? "Übung";
    const note = /^N:\s*(.+)$/m.exec(d.abc)?.[1].trim() ?? "";
    let id = `ub-${slug(title)}`;
    for (let n = 2; taken.has(id); n++) id = `ub-${slug(title)}-${n}`;
    taken.add(id);
    return { ...d, id, title, note };
  });
  return entries;
}

export function exerciseSongById(id: string): Song | null {
  let s = songs.get(id);
  if (s) return s;
  const e = allExercises().find((x) => x.id === id);
  if (!e) return null;
  const t = parseAbc(e.abc).tunes[0];
  if (!t) return null;
  s = t.song;
  s.id = id;
  s.chapter = "Übungen";
  songs.set(id, s);
  return s;
}
