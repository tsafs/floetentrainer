// Transponieren: Tonart, Schreibweise, Vorzeichen, Umfang, Vorschlag.
import { describe, expect, it } from "vitest";
import { songById } from "../../src/songs/library";
import { readImport } from "../../src/songs/own";
import { shiftOctave } from "../../src/songs/range";
import { fitsFlute, shiftedFifths, shiftKeyName, suggestTranspose, transposeSong } from "../../src/songs/transpose";
import { abcFile } from "./abc-helpers";

const ids = (s: { notes: { pitch: { id: string } }[] }, n = 8) => s.notes.slice(0, n).map((x) => x.pitch.id);

describe("Transponieren", () => {
  it("0 Halbtöne: dasselbe Lied", () => {
    const s = songById("haenschen-klein")!;
    expect(transposeSong(s, 0)).toBe(s);
  });

  it("Hänschen klein von G-Dur nach A-Dur: Töne, Tonart, Vorzeichnung; das Original bleibt", () => {
    const s = songById("haenschen-klein")!;
    const before = ids(s);
    const t = transposeSong(s, 2);
    expect(t.keyName).toBe("A-Dur");
    expect(t.key.fifths).toBe(3);
    expect(t.notes.map((n) => n.pitch.midi)).toEqual(s.notes.map((n) => n.pitch.midi + 2));
    expect(ids(t, 3)).toEqual(["e2", "cis2", "cis2"]);
    expect(t.notes.every((n) => n.accidental === null)).toBe(true); // alles in der Tonart
    expect(ids(s)).toEqual(before);
    expect(t.range.low.midi).toBe(s.range.low.midi + 2);
  });

  it("nach unten in eine Be-Tonart: Schreibweise mit b", () => {
    const t = transposeSong(songById("haenschen-klein")!, -2); // F-Dur
    expect(t.keyName).toBe("F-Dur");
    expect(t.key.fifths).toBe(-1);
    expect(t.notes.some((n) => n.pitch.name === "b")).toBe(true);
    expect(t.notes.some((n) => n.pitch.name === "ais")).toBe(false);
  });

  it("eine Oktave: wie shiftOctave", () => {
    const s = songById("alle-meine-entchen")!;
    const a = transposeSong(s, 12);
    const b = shiftOctave(s, 12);
    expect(ids(a, 99)).toEqual(ids(b, 99));
    expect(a.keyName).toBe(s.keyName);
  });

  it("Vorzeichen außerhalb der Tonart werden neu gesetzt (Stille Nacht hat keine; ABC Katze mit cis)", () => {
    const s = songById("abc-die-katze-lief-im-schnee")!;
    const t = transposeSong(s, 1);
    // jedes Vorzeichen im Original entspricht einem im verschobenen Lied an derselben Stelle (gleicher Abstand)
    expect(t.notes.filter((n) => n.accidental).length).toBe(s.notes.filter((n) => n.accidental).length);
  });

  it("Tonartnamen: Moll und Kirchentonarten", () => {
    expect(shiftKeyName("a-Moll (dorisch)", 1, 2)).toBe("h-Moll (dorisch)");
    expect(shiftKeyName("e-Moll", 1, -2)).toBe("d-Moll");
    expect(shiftKeyName("G-Dur", 1, 1)).toBe("As-Dur");
    expect(shiftKeyName("G-Dur", 1, 11)).toBe("Fis-Dur");
    expect(shiftedFifths(0, 6)).toBe(6);
    expect(shiftedFifths(-1, 1)).toBe(-6); // F → Ges
  });

  it("Vorschlag: Waltzing Matilda (g bis c²) nach F-Dur, passende Fassungen bleiben", () => {
    const tunes = readImport(abcFile("waltzing-matilda.abc")).tunes.map((t) => t.tune.song);
    expect(suggestTranspose(tunes[0])).toBe(5);
    const f = transposeSong(tunes[0], 5);
    expect(f.keyName).toBe("F-Dur");
    expect([f.range.low.id, f.range.high.id]).toEqual(["c1", "f2"]);
    expect(fitsFlute(tunes[0], 5)).toBe(true);
    expect(fitsFlute(tunes[0], 0)).toBe(false);
    expect(suggestTranspose(tunes[1])).toBe(0); // G-Dur, d¹–g²: passt
    expect(suggestTranspose(songById("haenschen-klein")!)).toBe(0);
  });

  it("jedes Heft-Lied lässt sich in alle Richtungen verschieben, ohne dass Töne verloren gehen", () => {
    for (const id of ["jingle-bells", "greensleeves", "malle-symen", "stille-nacht-heilige-nacht"]) {
      const s = songById(id)!;
      for (let t = -12; t <= 12; t++) {
        const x = transposeSong(s, t);
        expect(x.notes.length).toBe(s.notes.length);
        expect(x.notes.map((n) => n.pitch.midi)).toEqual(s.notes.map((n) => n.pitch.midi + t));
        for (const n of x.notes) expect(Math.abs(n.pitch.alter)).toBeLessThanOrEqual(1);
      }
    }
  });
});
