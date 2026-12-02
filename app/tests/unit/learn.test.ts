// Töne lernen: Reihenfolge der neuen Töne, Töne und Notenfolge des Bands, gelernte Töne.
import { describe, expect, it } from "vitest";
import { parseAbc } from "../../src/songs/abc";
import { bandAbc, bandSequence, bandSet, BAND_SET_MAX, BAND_SET_MIN, currentNew, LEARNED_STREAK, recordAnswer, STAGES, unseenNew, upcomingNew } from "../../src/music/learn";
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

  it("Töne des Bands: die neuen und bekannte zur Wiederholung, höchstens 7, mindestens 4 Knöpfe, nach Tonhöhe", () => {
    const rng = seeded(2);
    const a = bandSet([], {}, rng);
    expect(a.inBand).toEqual(["g1", "a1", "h1"]);
    expect(a.buttons.length).toBe(BAND_SET_MIN); // ein Nachbarton als Auswahl dazu
    for (const id of a.inBand) expect(a.buttons).toContain(id);
    const b = bandSet(PLAIN, {}, rng);
    expect(b.inBand).toContain("fis1");
    expect(b.inBand.length).toBe(BAND_SET_MAX);
    expect(b.buttons).toEqual(b.inBand);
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
  });
});
