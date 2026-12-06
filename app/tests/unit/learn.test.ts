// Töne lernen: Reihenfolge der neuen Töne, Töne und Notenfolge des Bands, gelernte Töne.
import { describe, expect, it } from "vitest";
import { parseAbc } from "../../src/songs/abc";
import { answerKinds, bandAbc, bandSequence, bandSet, BAND_SET_MAX, CHOICES, currentNew, noteChoices, LEARNED_STREAK, recordAnswer, STAGES, unseenNew, upcomingNew } from "../../src/music/learn";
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
const PLAIN = CHART.filter((n) => n.alter === 0).map((n) => n.id);

describe("Töne lernen", () => {
  it("neue Töne kommen in der Reihenfolge der früheren Lernstufen, nicht alle auf einmal", () => {
    expect(STAGES.flatMap((s) => s.notes).sort()).toEqual(CHART.map((n) => n.id).sort());
    expect(currentNew([])).toEqual(["h1", "a1", "g1"]);
    expect(upcomingNew([])).toEqual(["c2", "d2"]);
    expect(currentNew(["h1", "a1", "g1"])).toEqual(["c2", "d2"]);
    expect(currentNew([...PLAIN, "fis1", "cis2"])).toEqual(["b1", "es1"]);
    expect(upcomingNew([...PLAIN, "fis1"])).toEqual(["b1", "es1"]); // Gruppen ohne Unbekannte werden übersprungen
    expect(currentNew(["h1", "g1"])).toEqual(["a1"]);
    expect(currentNew(CHART.map((n) => n.id))).toEqual([]);
  });

  it("vorgestellt werden nur neue Töne, die noch nie dran waren", () => {
    expect(unseenNew([], {})).toEqual(["h1", "a1", "g1"]);
    expect(unseenNew([], { h1: 0 })).toEqual(["a1", "g1"]);
    expect(unseenNew(PLAIN, {})).toEqual(["fis1"]);
  });

  it("Töne des Bands: die neuen und bekannte zur Wiederholung, höchstens 7, die übrigen bekannten als extra", () => {
    const rng = seeded(2);
    const a = bandSet([], {}, rng);
    expect(a.inBand).toEqual(["g1", "a1", "h1"]);
    expect(a.extra).toEqual([]);
    const b = bandSet(PLAIN, {}, rng);
    expect(b.inBand).toContain("fis1");
    expect(b.inBand.length).toBe(BAND_SET_MAX);
    expect([...b.inBand, ...b.extra].sort()).toEqual([...PLAIN, "fis1"].sort());
    for (const id of b.extra) expect(b.inBand).not.toContain(id);
    const mid = CHART.map((n) => n.id);
    expect(b.inBand).toEqual(mid.filter((id) => b.inBand.includes(id)));
    const c = bandSet(CHART.map((n) => n.id), {}, rng);
    expect(c.inBand.length).toBe(BAND_SET_MAX);
  });

  it("Notenfolge: melodisch, nie zweimal derselbe Ton hintereinander, jeder Ton kommt vor", () => {
    const rng = seeded(4);
    const set = ["d1", "e1", "fis1", "g1", "a1", "h1", "c2"];
    const seq = bandSequence(set, ["d1", "e1", "g1", "a1", "h1", "c2"], rng);
    expect(seq.length).toBe(32);
    for (let i = 1; i < seq.length; i++) expect(seq[i]).not.toBe(seq[i - 1]);
    for (const id of set) expect(seq).toContain(id);
    // meist kleine Schritte
    const steps = seq.slice(1).map((id, i) => Math.abs(set.indexOf(id) - set.indexOf(seq[i])));
    expect(steps.filter((d) => d <= 2).length / steps.length).toBeGreaterThan(0.6);
    // der neue Ton öfter als ein einzelner bekannter im Schnitt
    expect(seq.filter((x) => x === "fis1").length).toBeGreaterThanOrEqual(3);
  });

  it("Töne außerhalb des Kerns kommen ab und zu dazu, aber selten", () => {
    const rng = seeded(7);
    const core = ["g1", "a1", "h1", "c2"];
    const extra = ["d1", "e1", "d2", "e2"];
    let outside = 0;
    let total = 0;
    for (let i = 0; i < 40; i++) {
      const seq = bandSequence(core, core, rng, 32, extra);
      for (const id of core) expect(seq).toContain(id);
      for (let j = 1; j < seq.length; j++) expect(seq[j]).not.toBe(seq[j - 1]);
      outside += seq.filter((x) => extra.includes(x)).length;
      total += seq.length;
    }
    expect(outside).toBeGreaterThan(0);
    expect(outside / total).toBeLessThan(0.2);
  });

  it("Antwortknöpfe: je Note neu gemischt, der richtige ist dabei, auch Töne außerhalb des Bands", () => {
    const rng = seeded(3);
    const inBand = ["g1", "a1", "h1"];
    const orders = new Set<string>();
    const all = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const c = noteChoices("a1", inBand, rng);
      expect(c).toContain("a1");
      expect(c.length).toBe(CHOICES);
      expect(new Set(c).size).toBe(c.length);
      orders.add(c.join(","));
      c.forEach((id) => all.add(id));
    }
    expect(orders.size).toBeGreaterThan(20); // Reihenfolge und Auswahl wechseln
    expect([...all].filter((id) => !inBand.includes(id)).length).toBeGreaterThan(CHOICES - inBand.length); // wechselnde andere Töne
    expect(noteChoices("c3", ["c3"], rng).length).toBeGreaterThanOrEqual(4); // auch am Rand genug
  });

  it("Antwortart: Namen, Griffe oder abwechselnd (höchstens dreimal dieselbe hintereinander)", () => {
    const rng = seeded(5);
    expect(answerKinds("name", 5, rng)).toEqual(Array(5).fill("name"));
    expect(answerKinds("griff", 3, rng)).toEqual(Array(3).fill("griff"));
    const m = answerKinds("mix", 200, rng);
    expect(m.filter((x) => x === "name").length).toBeGreaterThan(60);
    expect(m.filter((x) => x === "griff").length).toBeGreaterThan(60);
    for (let i = 3; i < m.length; i++) expect(m[i] === m[i - 1] && m[i] === m[i - 2] && m[i] === m[i - 3]).toBe(false);
  });

  it("das Band als ABC: Viertel im 4/4-Takt, lesbar, Töne und Vorzeichen stimmen", () => {
    const ids = ["fis1", "f1", "fis1", "g1", "b1", "h1", "c2", "cis2", "es2"];
    const r = parseAbc(bandAbc(ids));
    expect(r.errors).toEqual([]);
    const song = r.tunes[0].song;
    expect(song.notes.map((n) => n.pitch.midi)).toEqual(ids.map((id) => note(id).midi));
    expect(song.notes.every((n) => n.q === 1)).toBe(true);
  });

  it(`nach ${LEARNED_STREAK} richtigen Antworten hintereinander ist ein Ton gelernt; falsch setzt zurück`, () => {
    const l = { known: ["d1"], streak: {} as Record<string, number> };
    for (let i = 0; i < LEARNED_STREAK - 1; i++) expect(recordAnswer(l, "c1", true)).toBe(false);
    expect(recordAnswer(l, "c1", false)).toBe(false);
    expect(l.streak.c1).toBe(0);
    for (let i = 0; i < LEARNED_STREAK - 1; i++) recordAnswer(l, "c1", true);
    expect(recordAnswer(l, "c1", true)).toBe(true);
    expect(l.known).toEqual(["c1", "d1"]);
  });

  it("Daten: learn ist optional; Fehlerhaftes fällt still weg; Antworten Namen oder Griffe", () => {
    expect(normalizeData({ version: 3 }).learn).toBeUndefined();
    const d = normalizeData({ version: 3, learn: { known: ["fis1", "xx", "c1"], streak: { c1: 3, zz: 2, d1: "x", e1: 500 }, mode: "griff" } });
    expect(d.learn).toEqual({ known: ["c1", "fis1"], streak: { c1: 3, e1: 99 }, mode: "griff" });
    expect(normalizeData({ version: 3, learn: { known: [], streak: {}, mode: "quatsch" } }).learn).toEqual({ known: [], streak: {} });
    expect(normalizeData({ version: 3, learn: { known: [], streak: {}, mode: "mix" } }).learn?.mode).toBe("mix");
  });
});
