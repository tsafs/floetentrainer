// Töne lernen: Auswahl der geübten Töne, Ziehen, Antwortmöglichkeiten, gelernte Töne.
import { describe, expect, it } from "vitest";
import { choicesFor, LEARNED_STREAK, nextCard, pickNote, practicePool, recordAnswer } from "../../src/music/learn";
import { CHART, note } from "../../src/music/notes";
import { normalizeData } from "../../src/store/data";

function seeded(seed = 1): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("Töne lernen", () => {
  it("geübt werden die Töne, die sie noch nicht kann; kann sie alle, dann alle", () => {
    expect(practicePool([])).toHaveLength(25);
    expect(practicePool(["c1", "d1"])).not.toContain("c1");
    expect(practicePool(["c1", "d1"])).toHaveLength(23);
    expect(practicePool(CHART.map((n) => n.id))).toHaveLength(25);
  });

  it("nie zweimal hintereinander derselbe Ton; seltener richtige öfter", () => {
    const rng = seeded(3);
    const counts: Record<string, number> = { a1: 0, h1: 0, c2: 0 };
    let last: string | null = null;
    for (let i = 0; i < 3000; i++) {
      const id = pickNote(["a1", "h1", "c2"], { a1: 0, h1: 4, c2: 4 }, last, rng);
      expect(id).not.toBe(last);
      counts[id]++;
      last = id;
    }
    expect(counts.a1).toBeGreaterThan(counts.h1);
  });

  it("Auswahl: vier verschiedene, genau einmal der gefragte Ton; bei Griffen keine gleichen Griffbilder", () => {
    const rng = seeded(7);
    for (const n of CHART) {
      for (const kind of ["name", "grip", "gripname", "note"] as const) {
        const c = choicesFor(n.id, kind, rng);
        expect(c).toHaveLength(4);
        expect(new Set(c).size).toBe(4);
        expect(c.filter((x) => x === n.id)).toHaveLength(1);
        if (kind === "grip") expect(new Set(c.map((x) => note(x).fingering)).size).toBe(4);
      }
    }
  });

  it("Karten wechseln die Art", () => {
    const rng = seeded(11);
    let last = nextCard(["c1", "d1", "e1"], {}, null, rng);
    for (let i = 0; i < 50; i++) {
      const c = nextCard(["c1", "d1", "e1"], {}, last, rng);
      expect(c.kind).not.toBe(last.kind);
      last = c;
    }
  });

  it(`nach ${LEARNED_STREAK} richtigen Antwörten hintereinander ist ein Ton gelernt; falsch setzt zurück`, () => {
    const l = { known: ["d1"], streak: {} as Record<string, number> };
    for (let i = 0; i < LEARNED_STREAK - 1; i++) expect(recordAnswer(l, "c1", true)).toBe(false);
    expect(recordAnswer(l, "c1", false)).toBe(false);
    expect(l.streak.c1).toBe(0);
    for (let i = 0; i < LEARNED_STREAK - 1; i++) recordAnswer(l, "c1", true);
    expect(recordAnswer(l, "c1", true)).toBe(true);
    expect(l.known).toEqual(["c1", "d1"]); // nach Tonhöhe
  });

  it("Daten: learn ist optional; Fehlerhaftes fällt still weg", () => {
    expect(normalizeData({ version: 3 }).learn).toBeUndefined();
    const d = normalizeData({ version: 3, learn: { known: ["fis1", "xx", "c1"], streak: { c1: 3, zz: 2, d1: "x", e1: 500 } } });
    expect(d.learn).toEqual({ known: ["c1", "fis1"], streak: { c1: 3, e1: 99 } });
  });
});
