// Tonleitern: alle Einträge lesbar, im Umfang der Flöte, mit richtigen Tönen.
import { describe, expect, it } from "vitest";
import { parseAbc } from "../../src/songs/abc";
import { allScales, scaleSongById } from "../../src/songs/scales";

describe("Tonleitern", () => {
  it("jede Tonart bis fünf Vorzeichen: lesbar, ohne Hinweise auf falsche Taktlängen, ganz in c¹–d³", () => {
    const all = allScales();
    expect(all.length).toBeGreaterThan(60);
    expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
    for (const e of all) {
      const r = parseAbc(e.abc);
      expect(r.errors, e.id).toEqual([]);
      expect(r.tunes[0].hints, e.id).toEqual([]);
      const s = scaleSongById(e.id)!;
      expect(s.range.low.midi, e.id).toBeGreaterThanOrEqual(60);
      expect(s.range.high.midi, e.id).toBeLessThanOrEqual(86);
    }
  });

  it("G-Dur: Tonleiter mit fis, erst Viertel, dann Achtel", () => {
    const s = scaleSongById("tl-g-dur-tonleiter")!;
    expect(s.notes.slice(0, 8).map((n) => n.pitch.id)).toEqual(["g1", "a1", "h1", "c2", "d2", "e2", "fis2", "g2"]);
    expect(s.notes[0].q).toBe(1);
    expect(s.notes[16].q).toBe(0.5);
  });

  it("C-Dur und D-Dur über zwei Oktaven", () => {
    expect(scaleSongById("tl-c-dur-tonleiter")!.range.high.id).toBe("c3");
    expect(scaleSongById("tl-d-dur-tonleiter")!.range.high.id).toBe("d3");
  });

  it("a-Moll: natürlich, harmonisch (gis), melodisch (fis und gis hinauf, g und f hinunter)", () => {
    const ids = (id: string) => scaleSongById(id)!.notes.slice(0, 16).map((n) => n.pitch.id);
    expect(ids("tl-a-moll-tonleiter").slice(0, 8)).toEqual(["a1", "h1", "c2", "d2", "e2", "f2", "g2", "a2"]);
    expect(ids("tl-a-moll-harmonisch").slice(0, 8)).toEqual(["a1", "h1", "c2", "d2", "e2", "f2", "gis2", "a2"]);
    const mel = ids("tl-a-moll-melodisch");
    expect(mel.slice(0, 8)).toEqual(["a1", "h1", "c2", "d2", "e2", "fis2", "gis2", "a2"]);
    expect(mel.slice(8, 12)).toEqual(["a2", "g2", "f2", "e2"]);
  });

  it("Dreiklänge in Moll mit Leitton in der Dominante", () => {
    const s = scaleSongById("tl-a-moll-dreiklaenge")!;
    expect(s.notes.some((n) => n.pitch.id === "gis1" || n.pitch.id === "gis2")).toBe(true);
  });
});
