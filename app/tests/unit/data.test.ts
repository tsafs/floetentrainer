import { describe, expect, it } from "vitest";
import { DATA_VERSION, defaultData, isFav, isKnown, markRecent, toggleKnown, normalizeData, RECENT_MAX, toggleFav, type AppData } from "../../src/store/data";
import { backupJson, loadData, parseBackup, saveData, STORAGE_KEY } from "../../src/store/storage";

class MemStorage {
  m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
  clear() {
    this.m.clear();
  }
  key() {
    return null;
  }
  get length() {
    return this.m.size;
  }
}
const mem = () => new MemStorage() as unknown as Storage;

const ABC = "X:1\nT:Test\nM:4/4\nL:1/4\nK:G\nG A B c|d4|]\n";

/** Daten der Version 2, wie die bisherige App sie gespeichert hat (Lernstand, Flöten, eigene Lieder) */
function v2(): Record<string, unknown> {
  return {
    version: 2,
    app: "floetentrainer",
    settings: { sessionMinutes: 5, sessionCards: 20, theme: "dark", headphones: true, followMode: "beat", inputLatencyMs: { speaker: 120, headphones: null } },
    stages: { lesen: "l3", spielen: "s2" },
    countFrom: { lesen: 0, spielen: 0 },
    cards: { "h1|name": { box: 3, day: "2026-11-13", session: 2 } },
    history: { lesen: { h1: [[1, "2026-11-13", 5]] }, spielen: {} },
    introduced: { lesen: ["h1"], spielen: [] },
    days: ["2026-11-13"],
    sessions: 4,
    songs: { "jingle-bells": { tempo: 80, best: { x: 1 } }, "alle-meine-entchen": { tempo: 300 } },
    ownSongs: [{ id: "abc-test", title: "Test", abc: ABC, number: 1, index: 0, shift: 12, added: 1700000000000 }],
    flutes: [{ id: "floete-1", name: "Meine Flöte", tuning: { hz: 442, known: true }, offsets: {}, updated: 0 }],
    activeFlute: "floete-1",
  };
}

describe("Speichern", () => {
  it("leerer Speicher: Standardwerte", () => {
    const r = loadData(mem());
    expect(r.ok && r.fresh).toBe(true);
    expect(r.ok && r.data).toEqual(defaultData());
  });
  it("speichern und laden ergibt dasselbe", () => {
    const s = mem();
    const d = defaultData();
    d.songs["jingle-bells"] = { tempo: 90, fav: true };
    d.recent = ["jingle-bells", "o-tannenbaum"];
    d.settings.sound = "click";
    saveData(d, s);
    const r = loadData(s);
    expect(r.ok && r.data).toEqual(d);
  });
  it("beschädigte Daten: Fehler, nichts wird gelöscht", () => {
    const s = mem();
    s.setItem(STORAGE_KEY, "{kaputt");
    const r = loadData(s);
    expect(r.ok).toBe(false);
    expect(s.getItem(STORAGE_KEY)).toBe("{kaputt");
  });
  it("Daten einer neueren Version werden nicht überschrieben", () => {
    const s = mem();
    s.setItem(STORAGE_KEY, JSON.stringify({ ...defaultData(), version: DATA_VERSION + 1 }));
    const r = loadData(s);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/neueren Version/);
  });
});

describe("Version 3", () => {
  it("Standard: Version 3, keine Favoriten, Klang Melodie", () => {
    const d = defaultData();
    expect(d.version).toBe(3);
    expect(DATA_VERSION).toBe(3);
    expect(d).toEqual({ version: 3, app: "floetentrainer", settings: { theme: "auto", sound: "melody", zoom: 90 }, songs: {}, recent: [], ownSongs: [] });
  });

  it("Umwandlung aus Version 2: Lernstand und Flöten fallen weg, Tempo, Darstellung und eigene Lieder bleiben", () => {
    const d = normalizeData(v2());
    expect(d.version).toBe(3);
    expect(Object.keys(d).sort()).toEqual(["app", "ownSongs", "recent", "settings", "songs", "version"]);
    expect(d.settings).toEqual({ theme: "dark", sound: "melody", zoom: 90 });
    // Tempo bleibt (begrenzt), alte Bestwerte nicht
    expect(d.songs).toEqual({ "jingle-bells": { tempo: 80 }, "alle-meine-entchen": { tempo: 120 } });
    expect(d.ownSongs).toEqual([
      { id: "abc-test", title: "Test", format: "abc", source: ABC, number: 1, index: 0, shift: 12, added: 1700000000000, composer: "", genres: [], moods: [] },
    ]);
  });

  it("Umwandlung aus Version 0 und 1 läuft bis Version 3 durch", () => {
    expect(normalizeData({ settings: { theme: "light" } }).settings.theme).toBe("light");
    const d1 = normalizeData({ version: 1, app: "floetentrainer", songs: { "o-tannenbaum": { tempo: 70 } } });
    expect(d1.version).toBe(3);
    expect(d1.ownSongs).toEqual([]);
    expect(d1.songs).toEqual({ "o-tannenbaum": { tempo: 70 } });
  });

  it("eine Version-2-Sicherung lässt sich einlesen", () => {
    const d = parseBackup(JSON.stringify(v2()));
    expect(d.version).toBe(3);
    expect(d.ownSongs[0].source).toBe(ABC);
  });

  it("Favoriten: nur true zählt; toggleFav schaltet und räumt leere Einträge weg", () => {
    const d = normalizeData({ version: 3, songs: { a: { fav: true }, b: { fav: "ja" }, c: { fav: false, tempo: 90 } } });
    expect(d.songs).toEqual({ a: { fav: true }, c: { tempo: 90 } });
    expect(isFav(d, "a")).toBe(true);
    expect(toggleFav(d, "a")).toBe(false);
    expect(d.songs.a).toBeUndefined();
    expect(toggleFav(d, "c")).toBe(true);
    expect(d.songs.c).toEqual({ tempo: 90, fav: true });
  });

  it("„kann ich“: nur true zählt, ohne Versionssprung; toggleKnown schaltet und räumt leere Einträge weg", () => {
    const d = normalizeData({ version: 3, songs: { a: { known: true, fav: true }, b: { known: 1 } } });
    expect(d.songs).toEqual({ a: { known: true, fav: true } });
    expect(isKnown(d, "a")).toBe(true);
    expect(toggleKnown(d, "a")).toBe(false);
    expect(d.songs.a).toEqual({ fav: true });
    expect(toggleKnown(d, "x")).toBe(true);
    expect(toggleKnown(d, "x")).toBe(false);
    expect(d.songs.x).toBeUndefined();
  });

  it("Tonart je Lied und eigene Lieder mit beliebiger Verschiebung und Grundtempo (ohne Versionssprung)", () => {
    const d = normalizeData({
      version: 3,
      songs: { a: { transpose: 3 }, b: { transpose: 0 }, c: { transpose: 99 } },
      ownSongs: [{ id: "abc-x", source: "X:1\nK:C\nC|", shift: 5, bpm: 1000 }, { id: "abc-y", source: "X:1\nK:C\nC|", shift: -40 }],
    });
    expect(d.songs).toEqual({ a: { transpose: 3 }, c: { transpose: 24 } });
    expect(d.ownSongs[0]).toMatchObject({ shift: 5, bpm: 300 });
    expect(d.ownSongs[1].shift).toBe(-24);
    expect(d.ownSongs[1].bpm).toBeUndefined();
  });

  it("zuletzt gespielt: neueste zuerst, ohne Doppelte, höchstens 10; Fehlerhaftes fällt still weg", () => {
    const d = defaultData();
    for (let i = 0; i < 12; i++) markRecent(d, `lied-${i}`);
    markRecent(d, "lied-5");
    expect(d.recent[0]).toBe("lied-5");
    expect(d.recent.length).toBe(RECENT_MAX);
    expect(new Set(d.recent).size).toBe(RECENT_MAX);
    const n = normalizeData({ version: 3, recent: ["a", "a", 3, "UNGÜLTIG!", "b"] });
    expect(n.recent).toEqual(["a", "b"]);
  });

  it("Klang und Notengröße: Unbekanntes fällt auf den Standard zurück, Größe in 10-%-Schritten von 60 bis 140", () => {
    expect(normalizeData({ version: 3, settings: { sound: "silent", zoom: 70 } }).settings).toEqual({ theme: "auto", sound: "silent", zoom: 70 });
    expect(normalizeData({ version: 3, settings: { sound: "laut", zoom: "groß", theme: "bunt" } }).settings).toEqual({ theme: "auto", sound: "melody", zoom: 90 });
    expect(normalizeData({ version: 3, settings: { zoom: 400 } }).settings.zoom).toBe(140);
    expect(normalizeData({ version: 3, settings: { zoom: 10 } }).settings.zoom).toBe(60);
    expect(normalizeData({ version: 3, settings: { zoom: 84 } }).settings.zoom).toBe(80);
  });

  it("eigene Lieder: Format, Merkmale und Komponist werden geprüft", () => {
    const d = normalizeData({
      version: 3,
      ownSongs: [
        { id: "xml-lied", title: "Lied", format: "musicxml", source: "<score-partwise/>", composer: "  Silcher ", genres: ["folk", "unbekannt", "marsch", "weihnachten", "folk"], moods: ["froehlich", 3] },
        { id: "kaputte kennung", title: 5, format: "midi", source: ABC },
      ],
    });
    expect(d.ownSongs[0]).toMatchObject({ id: "xml-lied", format: "musicxml", composer: "Silcher", genres: ["weihnachten", "marsch", "folk"], moods: ["froehlich"] });
    // unbekanntes Format gilt als ABC, fehlerhafte Kennung wird ersetzt
    expect(d.ownSongs[1]).toMatchObject({ id: "abc-lied-2", title: "", format: "abc", genres: [], moods: [], composer: "" });
  });

  it("eigene Lieder ohne Quelltext machen die Daten ungültig (nie still verwerfen)", () => {
    expect(() => normalizeData({ version: 3, ownSongs: [{ id: "abc-x", title: "x", format: "abc" }] })).toThrow(/Eigenes Lied Nr. 1/);
    expect(() => normalizeData({ version: 3, ownSongs: "nein" })).toThrow(/Eigene Lieder/);
  });

  it("doppelte Kennungen eigener Lieder werden aufgelöst", () => {
    const d = normalizeData({ version: 3, ownSongs: [{ id: "abc-x", source: ABC }, { id: "abc-x", source: ABC }] });
    expect(d.ownSongs.map((o) => o.id)).toEqual(["abc-x", "abc-x-2"]);
  });

  it("Sicherung hin und zurück ergibt dieselben Daten", () => {
    const d: AppData = defaultData();
    d.settings = { theme: "light", sound: "silent", zoom: 120 };
    d.songs = { "jingle-bells": { tempo: 85, fav: true } };
    d.recent = ["jingle-bells"];
    d.ownSongs = [{ id: "xml-a", title: "A", format: "musicxml", source: "<x/>", number: null, index: 0, shift: 0, added: 5, composer: "Bach", genres: ["klassik"], moods: ["ruhig"] }];
    expect(parseBackup(backupJson(d))).toEqual(d);
  });

  it("fehlerhafte Sicherungen werden abgelehnt", () => {
    expect(() => parseBackup("kein json")).toThrow(/kein gültiges JSON/);
    expect(() => parseBackup(JSON.stringify({ app: "anderes" }))).toThrow(/keine Sicherung/);
    expect(() => parseBackup(JSON.stringify({ app: "floetentrainer", version: -1 }))).toThrow(/Versionsnummer/);
    expect(() => parseBackup(JSON.stringify({ app: "floetentrainer", version: 3, settings: "x" }))).toThrow(/Einstellungen/);
  });
});
