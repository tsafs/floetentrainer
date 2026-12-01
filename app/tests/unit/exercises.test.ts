// Übungen: jede lesbar, ohne falsche Taktlängen, im Umfang der Flöte, lang genug.
import { describe, expect, it } from "vitest";
import { parseAbc } from "../../src/songs/abc";
import { allExercises, EXERCISE_CATEGORIES, EXERCISE_LEVELS, exerciseSongById } from "../../src/songs/exercises";

describe("Übungen", () => {
  it("jede Übung: lesbar, Takte richtig lang, ganz in c¹–d³, mindestens 12 Takte, Anleitung vorhanden", () => {
    const all = allExercises();
    expect(all.length).toBeGreaterThanOrEqual(24);
    expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
    for (const e of all) {
      const r = parseAbc(e.abc);
      expect(r.errors, e.title).toEqual([]);
      expect(r.tunes[0].hints, e.title).toEqual([]);
      expect(r.tunes[0].omitted, e.title).toEqual([]);
      const s = exerciseSongById(e.id)!;
      expect(s.range.low.midi, e.title).toBeGreaterThanOrEqual(60);
      expect(s.range.high.midi, e.title).toBeLessThanOrEqual(86);
      expect(s.bars.length, e.title).toBeGreaterThanOrEqual(12);
      expect(e.note.length, e.title).toBeGreaterThan(20);
    }
  });

  it("jeder Bereich hat Übungen in mindestens zwei Schwierigkeiten", () => {
    const all = allExercises();
    for (const c of EXERCISE_CATEGORIES) {
      const levels = new Set(all.filter((e) => e.category === c).map((e) => e.level));
      expect(levels.size, c).toBeGreaterThanOrEqual(2);
      for (const l of levels) expect(EXERCISE_LEVELS).toContain(l);
    }
  });
});
