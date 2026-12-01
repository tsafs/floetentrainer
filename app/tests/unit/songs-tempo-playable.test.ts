import { describe, expect, it } from "vitest";
import { SONGS, songById } from "../../src/songs/library";
import { BASE_TEMPO, baseTempo, beatUnit, clampPercent, defaultTempo, secPerQuarter } from "../../src/songs/tempo";
import { song } from "./songs-helpers";

describe("Grundtempo", () => {
  it("jedes Heft-Lied steht in der Tabelle, und kein Eintrag ist verwaist", () => {
    for (const s of SONGS) expect(BASE_TEMPO[s.title], s.title).toBeDefined();
    for (const t of Object.keys(BASE_TEMPO)) expect(SONGS.some((s) => s.title === t), t).toBe(true);
  });

  it("Heft-Lieder: ruhig genug für Anfängerinnen (40–110 Viertel pro Minute)", () => {
    for (const s of SONGS) {
      const q = baseTempo(s).quartersPerMin;
      expect(q, s.title).toBeGreaterThanOrEqual(40);
      expect(q, s.title).toBeLessThanOrEqual(110);
    }
    // Stille Nacht ruhiger als ein Tanz
    expect(baseTempo(songById("stille-nacht-heilige-nacht")!).bpm).toBeLessThan(baseTempo(songById("the-fairie-round")!).bpm);
  });

  it("ohne Tabelleneintrag nach Taktart", () => {
    expect(defaultTempo({ num: 4, den: 4 })).toBe(90);
    expect(defaultTempo({ num: 2, den: 4 })).toBe(90);
    expect(defaultTempo({ num: 3, den: 4 })).toBe(100);
    expect(defaultTempo({ num: 6, den: 8 })).toBe(60);
    expect(beatUnit({ num: 6, den: 8 })).toBe(1.5);
    expect(beatUnit({ num: 2, den: 2 })).toBe(2);
    expect(beatUnit({ num: 3, den: 8 })).toBe(0.5);
    expect(baseTempo(song("c'1 ||", { title: "Unbekannt" })).quartersPerMin).toBe(90);
    expect(baseTempo(song("c'2. ||", { title: "Unbekannt", time: [3, 4] })).quartersPerMin).toBe(100);
    // 6/8: 60 punktierte Viertel = 90 Viertel
    const s68 = song("c'2. ||", { title: "Unbekannt", time: [6, 8] });
    expect(baseTempo(s68)).toEqual({ bpm: 60, beat: 1.5, quartersPerMin: 90 });
    expect(secPerQuarter(s68)).toBeCloseTo(60 / 90, 9);
  });

  it("secPerQuarter folgt dem Prozentwert, begrenzt auf 50–120 %", () => {
    const s = song("c'1 ||", { title: "Unbekannt" }); // 90 Viertel/min
    expect(secPerQuarter(s, 100)).toBeCloseTo(60 / 90, 9);
    expect(secPerQuarter(s, 50)).toBeCloseTo(60 / 45, 9);
    expect(secPerQuarter(s, 120)).toBeCloseTo(60 / 108, 9);
    expect(secPerQuarter(s, 10)).toBeCloseTo(secPerQuarter(s, 50), 9);
    expect(secPerQuarter(s, 300)).toBeCloseTo(secPerQuarter(s, 120), 9);
    expect(clampPercent(NaN)).toBe(100);
    // Tabellenwert: Stille Nacht 46 punktierte Viertel
    expect(secPerQuarter(songById("stille-nacht-heilige-nacht")!)).toBeCloseTo(60 / (46 * 1.5), 9);
  });
});

