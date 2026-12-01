// Liederbuch: Merkmale der Lieder, Suche, Filter, Sortierung und Gruppen.
import { describe, expect, it } from "vitest";
import { arrange, catalog, composerKey, difficulty, emptyFilter, fold, HEFT_META, matches, tempoClass, type CatalogEntry } from "../../src/songs/catalog";
import { SONGS, songById } from "../../src/songs/library";
import { addOwnSongs, readImport } from "../../src/songs/own";
import { defaultData, GENRES, MOODS, toggleFav } from "../../src/store/data";
import { song } from "./songs-helpers";

const titles = (es: CatalogEntry[]) => es.map((e) => e.title);

describe("Merkmale der Heft-Lieder", () => {
  it("jedes Lied aus dem Heft hat Merkmale mit gültigen Rubriken und Stimmungen", () => {
    for (const s of SONGS) {
      const m = HEFT_META[s.id];
      expect(m, s.id).toBeDefined();
      expect(m.genres.length, s.id).toBeGreaterThan(0);
      for (const g of m.genres) expect(GENRES).toContain(g);
      for (const x of m.moods) expect(MOODS).toContain(x);
    }
    // keine verwaisten Einträge
    for (const id of Object.keys(HEFT_META)) expect(songById(id), id).toBeDefined();
  });

  it("Tempo-Einordnung aus dem Grundtempo", () => {
    expect(tempoClass(songById("stille-nacht-heilige-nacht")!)).toBe("langsam");
    expect(tempoClass(songById("alle-meine-entchen")!)).toBe("mittel");
    expect(tempoClass(songById("jingle-bells")!)).toBe("schnell");
  });

  it("Schwierigkeit 1–3: einfache Lieder leicht, weite und schnelle schwer", () => {
    expect(difficulty(songById("uebung-1")!)).toBe(1);
    expect(difficulty(songById("alle-meine-entchen")!)).toBe(1);
    expect(difficulty(songById("malle-symen")!)).toBe(3);
    expect(difficulty(song("g'4 a'4 h'4 c''4 | d''1 ||"))).toBe(1);
    for (const s of SONGS) expect([1, 2, 3]).toContain(difficulty(s));
  });
});

describe("Liederbuch", () => {
  it("enthält Heft-Lieder und eigene Lieder mit ihren Merkmalen und Favoriten", () => {
    const d = defaultData();
    const item = readImport("X:1\nT:Mein Lied\nC:Anna Muster\nM:4/4\nL:1/4\nK:C\nC D E F|G4|]\n").tunes[0];
    addOwnSongs(d, [{ item, shift: 0, meta: { genres: ["feste"], moods: ["froehlich"] } }]);
    toggleFav(d, "jingle-bells");
    const all = catalog(d);
    expect(all.length).toBe(SONGS.length + 1);
    const own = all.find((e) => e.own)!;
    expect(own).toMatchObject({ title: "Mein Lied", composer: "Anna Muster", genres: ["feste"], moods: ["froehlich"], difficulty: 1 });
    expect(all.find((e) => e.id === "jingle-bells")!.fav).toBe(true);
    expect(all.filter((e) => e.fav).length).toBe(1);
  });

  it("eigene Lieder ohne Rubrik stehen unter „Sonstiges“", () => {
    const d = defaultData();
    addOwnSongs(d, [{ item: readImport("X:1\nT:Ohne\nK:C\nC4|]\n").tunes[0], shift: 0 }]);
    expect(catalog(d).find((e) => e.own)!.genres).toEqual(["sonstiges"]);
  });

  it("Suche: ohne Groß/Klein, Umlaute und Akzente; Titel und Komponist; mehrere Wörter", () => {
    const all = catalog(defaultData());
    const find = (query: string) => titles(all.filter((e) => matches(e, { ...emptyFilter(), query })));
    expect(find("noel")).toEqual(["Noël nouvelet"]);
    expect(find("VÖGEL")).toEqual(["Alle Vögel sind schon da"]);
    expect(find("voegel")).toEqual([]); // keine Umschreibung
    expect(find("silcher")).toEqual(["Alle Jahre wieder"]);
    expect(find("eyck malle")).toEqual(["Malle Symen"]);
    expect(fold("Straße")).toBe("strasse");
  });

  it("Filter: innerhalb einer Gruppe „oder“, zwischen Gruppen „und“", () => {
    const all = catalog(defaultData());
    const f = { ...emptyFilter(), genres: ["weihnachten" as const], moods: ["froehlich" as const] };
    const xmasHappy = all.filter((e) => matches(e, f));
    expect(xmasHappy.length).toBeGreaterThan(0);
    for (const e of xmasHappy) {
      expect(e.genres).toContain("weihnachten");
      expect(e.moods).toContain("froehlich");
    }
    expect(titles(xmasHappy)).toContain("Jingle Bells");
    expect(titles(xmasHappy)).not.toContain("Stille Nacht, heilige Nacht");
    const either = all.filter((e) => matches(e, { ...emptyFilter(), genres: ["weihnachten", "uebung"] }));
    expect(either.length).toBe(all.filter((e) => e.genres.includes("weihnachten") || e.genres.includes("uebung")).length);
    const fast = all.filter((e) => matches(e, { ...emptyFilter(), tempos: ["schnell"] }));
    for (const e of fast) expect(e.tempo).toBe("schnell");
  });

  it("nur Favoriten", () => {
    const d = defaultData();
    toggleFav(d, "o-tannenbaum");
    const all = catalog(d);
    expect(titles(all.filter((e) => matches(e, { ...emptyFilter(), favs: true })))).toEqual(["O Tannenbaum"]);
  });

  it("Sortierung nach Name: alphabetisch, Anführungszeichen am Anfang zählen nicht", () => {
    const [g] = arrange(catalog(defaultData()), "name");
    expect(g.label).toBe("");
    const t = titles(g.entries);
    expect(t[0]).toBe("ABC, die Katze lief im Schnee");
    expect(t.indexOf("Alle Jahre wieder")).toBeLessThan(t.indexOf("Alle meine Entchen"));
    expect(t[t.length - 1]).toBe("Übung 5");
  });

  it("Sortierung nach Umfang: kleiner Umfang zuerst", () => {
    const [g] = arrange(catalog(defaultData()), "range");
    const spans = g.entries.map((e) => e.high!.midi - e.low!.midi);
    expect(spans).toEqual([...spans].sort((a, b) => a - b));
  });

  it("Sortierung nach Schwierigkeit: Gruppen Leicht, Mittel, Anspruchsvoll", () => {
    const groups = arrange(catalog(defaultData()), "difficulty");
    expect(groups.map((g) => g.label)).toEqual(["Leicht", "Mittel", "Anspruchsvoll"]);
    groups.forEach((g, i) => g.entries.forEach((e) => expect(e.difficulty).toBe(i + 1)));
  });

  it("Sortierung nach Komponist: nach Nachnamen gruppiert, Volksweisen und Unbekanntes am Ende", () => {
    const groups = arrange(catalog(defaultData()), "composer");
    const labels = groups.map((g) => g.label);
    expect(labels.indexOf("Thoinot Arbeau")).toBeLessThan(labels.indexOf("Jacob van Eyck"));
    expect(labels.indexOf("Volksweise")).toBeGreaterThan(labels.indexOf("Tielman Susato"));
    expect(labels[labels.length - 1]).toBe("Ohne Angabe"); // die Übungen
    expect(groups.find((g) => g.label === "Thoinot Arbeau")!.entries.length).toBe(2);
    expect(composerKey("Jacob van Eyck")).toBe("eyck jacob van");
  });

  it("Sortierung nach Rubrik: ein Lied kann in mehreren Rubriken stehen", () => {
    const groups = arrange(catalog(defaultData()), "genre");
    const xmas = groups.find((g) => g.label === "Weihnachten")!;
    const kids = groups.find((g) => g.label === "Kinderlieder")!;
    expect(titles(xmas.entries)).toContain("Morgen kommt der Weihnachtsmann");
    expect(titles(kids.entries)).toContain("Morgen kommt der Weihnachtsmann");
  });
});
