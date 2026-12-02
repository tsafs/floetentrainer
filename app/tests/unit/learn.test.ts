// Töne lernen: Auswahl der geübten Töne, Ziehen, Antwortmöglichkeiten, gelernte Töne.
import { describe, expect, it } from "vitest";
import { choicesFor, currentNew, LEARNED_STREAK, nextStep, pickNote, practicePool, recordAnswer, STAGES, type CardKind } from "../../src/music/learn";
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
  it("neue Töne kommen in der Reihenfolge der früheren Lernstufen, nicht alle auf einmal", () => {
    // alle 25 Töne der Grifftabelle kommen genau einmal vor
    expect(STAGES.flatMap((s) => s.notes).sort()).toEqual(CHART.map((n) => n.id).sort());
    expect(currentNew([])).toEqual(["h1", "a1", "g1"]);
    expect(practicePool([])).toEqual(["g1", "a1", "h1"]);
    // erste Gruppe bekannt: c² und d² sind dran, die bekannten zur Wiederholung dabei
    expect(currentNew(["h1", "a1", "g1"])).toEqual(["c2", "d2"]);
    expect(practicePool(["h1", "a1", "g1"])).toEqual(["g1", "a1", "h1", "c2", "d2"]);
    // alle Stammtöne bekannt: zuerst b¹ und es¹
    const plain = CHART.filter((n) => n.alter === 0).map((n) => n.id);
    expect(currentNew([...plain, "fis1", "cis2"])).toEqual(["b1", "es1"]);
    // eine Gruppe teilweise bekannt: nur die fehlenden
    expect(currentNew(["h1", "g1"])).toEqual(["a1"]);
    // alles bekannt: alle zur Wiederholung
    expect(currentNew(CHART.map((n) => n.id))).toEqual([]);
    expect(practicePool(CHART.map((n) => n.id))).toHaveLength(25);
  });

  it("bekannte Töne kommen zur Wiederholung seltener dran als neue", () => {
    const rng = seeded(5);
    const pool = ["g1", "a1", "h1", "c2", "d2"];
    const counts: Record<string, number> = {};
    let last: string | null = null;
    for (let i = 0; i < 4000; i++) {
      const id = pickNote(pool, { c2: 1, d2: 1 }, last, rng, ["g1", "a1", "h1"]);
      counts[id] = (counts[id] ?? 0) + 1;
      last = id;
    }
    expect(counts.c2 + counts.d2).toBeGreaterThan(counts.g1 + counts.a1 + counts.h1);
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
      for (const kind of ["name", "griff", "note"] as const) {
        const c = choicesFor(n.id, kind, rng);
        expect(c).toHaveLength(4);
        expect(new Set(c).size).toBe(4);
        expect(c.filter((x) => x === n.id)).toHaveLength(1);
        // nie gleicher Griff oder gleiche Höhe, bei Namen nie derselbe Name in anderer Oktave
        expect(new Set(c.map((x) => note(x).fingering)).size).toBe(4);
        expect(new Set(c.map((x) => note(x).midi)).size).toBe(4);
        if (kind === "name") expect(c.filter((x) => note(x).name === n.name)).toHaveLength(1);
      }
    }
  });

  it("ein Ton, der noch nie dran war, wird erst vorgestellt; danach Karten, deren Art wechselt", () => {
    const rng = seeded(11);
    expect(nextStep(["c1"], {}, null, rng)).toEqual({ type: "intro", id: "c1" });
    // bekannte Töne werden nicht vorgestellt; neue der Gruppe in Reihenfolge
    expect(nextStep(["g1", "c2", "d2"], {}, null, rng, ["g1"])).toEqual({ type: "intro", id: "c2" });
    const streak = { c1: 0, d1: 0, e1: 0 };
    let last: { id: string; kind?: CardKind } | null = null;
    for (let i = 0; i < 50; i++) {
      const st = nextStep(["c1", "d1", "e1"], streak, last, rng);
      if (st.type !== "card") throw new Error("Karte erwartet");
      if (last?.kind) expect(st.kind).not.toBe(last.kind);
      last = { id: st.id, kind: st.kind };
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
