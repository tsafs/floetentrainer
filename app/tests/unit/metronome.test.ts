import { describe, expect, it } from "vitest";
import { accents, clampBpm, meterOf, METERS, tapTempo, tempoName } from "../../src/music/metronome";
import { normalizeData } from "../../src/store/data";

describe("Metronom", () => {
  it("bietet die üblichen Taktarten, Gruppen passen zur Schlagzahl", () => {
    expect(METERS.map((m) => m.id)).toEqual(expect.arrayContaining(["2/4", "3/4", "4/4", "6/8", "2/2"]));
    for (const m of METERS) expect(m.groups.reduce((a, b) => a + b, 0)).toBe(m.beats);
  });

  it("betont die Eins stark und weitere Gruppen leicht", () => {
    expect(accents(meterOf("3/4"))).toEqual([2, 0, 0]);
    expect(accents(meterOf("4/4"))).toEqual([2, 0, 0, 0]);
    expect(accents(meterOf("6/8"))).toEqual([2, 0, 0, 1, 0, 0]);
    expect(accents(meterOf("7/8"))).toEqual([2, 0, 1, 0, 1, 0, 0]);
    expect(meterOf("unbekannt").id).toBe("4/4");
  });

  it("begrenzt das Tempo und benennt es", () => {
    expect(clampBpm(5)).toBe(30);
    expect(clampBpm(999)).toBe(240);
    expect(clampBpm(80.4)).toBe(80);
    expect(tempoName(50)).toBe("Largo");
    expect(tempoName(120)).toBe("Allegretto");
  });

  it("ermittelt das Tempo aus getippten Zeitpunkten, lange Pause beginnt neu", () => {
    expect(tapTempo([0])).toBeNull();
    expect(tapTempo([0, 500, 1000, 1500])).toBe(120);
    expect(tapTempo([0, 500, 5000, 6000])).toBe(60);
  });

  it("merkt Taktart und Tempo, Fehlerhaftes fällt auf Standardwerte", () => {
    expect(normalizeData({ version: 3, metronome: { meter: "6/8", bpm: 100 } }).metronome).toEqual({ meter: "6/8", bpm: 100 });
    expect(normalizeData({ version: 3, metronome: { meter: "13/7", bpm: 1000 } }).metronome).toEqual({ meter: "4/4", bpm: 240 });
    expect(normalizeData({ version: 3 }).metronome).toBeUndefined();
  });
});
