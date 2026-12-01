// Liederbuch: alle Lieder (Heft und eigene) mit ihren Merkmalen – Komponist, Rubriken, Stimmungen, Tempo,
// Tonumfang, Schwierigkeit – samt Suche, Filter und Sortierung (docs/app-liederbuch.md).
// Die Merkmale der Heft-Lieder stehen hier von Hand; eigene Lieder bringen sie in AppData.ownSongs mit.

import type { AppData, Genre, Mood } from "../store/data";
import { SONGS } from "./library";
import type { Song, SongPitch } from "./model";
import { ownEntries } from "./own";
import { baseTempo } from "./tempo";

export const GENRE_LABEL: Record<Genre, string> = {
  weihnachten: "Weihnachten",
  kinder: "Kinderlieder",
  jahreszeiten: "Jahreszeiten & Natur",
  feste: "Feste & Geburtstag",
  volkslied: "Volkslieder",
  tanz: "Tänze",
  "alte-musik": "Alte Musik",
  klassik: "Klassik",
  folk: "Folk",
  uebung: "Übungen",
  sonstiges: "Sonstiges",
};

export const MOOD_LABEL: Record<Mood, string> = {
  froehlich: "fröhlich",
  ruhig: "ruhig",
  feierlich: "feierlich",
  wehmuetig: "wehmütig",
};

export type TempoClass = "langsam" | "mittel" | "schnell";
export const TEMPO_CLASSES: TempoClass[] = ["langsam", "mittel", "schnell"];

interface HeftMeta {
  composer: string;
  genres: Genre[];
  moods: Mood[];
}

const V = "Volksweise";

/** Merkmale der Lieder aus dem Heft, nach Liedkennung */
export const HEFT_META: Record<string, HeftMeta> = {
  "uebung-1": { composer: "", genres: ["uebung"], moods: ["ruhig"] },
  "uebung-2": { composer: "", genres: ["uebung"], moods: ["ruhig"] },
  "uebung-3": { composer: "", genres: ["uebung"], moods: ["ruhig"] },
  "uebung-4": { composer: "", genres: ["uebung"], moods: ["ruhig"] },
  "uebung-5": { composer: "", genres: ["uebung"], moods: ["ruhig"] },
  "kuckuck-kuckuck-rufts-aus-dem-wald": { composer: V, genres: ["kinder", "jahreszeiten", "volkslied"], moods: ["froehlich"] },
  "haenschen-klein": { composer: V, genres: ["kinder", "volkslied"], moods: ["froehlich"] },
  "alle-meine-entchen": { composer: V, genres: ["kinder"], moods: ["froehlich"] },
  "jingle-bells": { composer: "James Lord Pierpont", genres: ["weihnachten"], moods: ["froehlich"] },
  "morgen-kommt-der-weihnachtsmann": { composer: V, genres: ["weihnachten", "kinder"], moods: ["froehlich"] },
  "kling-gloeckchen": { composer: V, genres: ["weihnachten", "kinder"], moods: ["froehlich"] },
  "bruder-jakob": { composer: V, genres: ["kinder", "volkslied"], moods: ["froehlich"] },
  "leise-rieselt-der-schnee": { composer: "Eduard Ebel", genres: ["weihnachten", "jahreszeiten"], moods: ["ruhig"] },
  "alle-voegel-sind-schon-da": { composer: V, genres: ["kinder", "jahreszeiten", "volkslied"], moods: ["froehlich"] },
  "lasst-uns-froh-und-munter-sein": { composer: V, genres: ["weihnachten", "kinder"], moods: ["froehlich"] },
  "alle-jahre-wieder": { composer: "Friedrich Silcher", genres: ["weihnachten"], moods: ["ruhig", "feierlich"] },
  "es-tanzt-ein-bi-ba-butzemann": { composer: V, genres: ["kinder", "tanz"], moods: ["froehlich"] },
  "o-tannenbaum": { composer: V, genres: ["weihnachten"], moods: ["feierlich"] },
  "abc-die-katze-lief-im-schnee": { composer: V, genres: ["kinder", "jahreszeiten"], moods: ["froehlich"] },
  "stille-nacht-heilige-nacht": { composer: "Franz Xaver Gruber", genres: ["weihnachten"], moods: ["ruhig", "feierlich"] },
  "noel-nouvelet": { composer: V, genres: ["weihnachten", "alte-musik"], moods: ["wehmuetig"] },
  greensleeves: { composer: V, genres: ["alte-musik", "folk"], moods: ["wehmuetig"] },
  "all-in-a-garden-green": { composer: V, genres: ["alte-musik", "tanz", "folk"], moods: ["froehlich"] },
  "innsbruck-ich-muss-dich-lassen": { composer: "Heinrich Isaac", genres: ["alte-musik"], moods: ["ruhig", "wehmuetig"] },
  tourdion: { composer: "Pierre Attaingnant", genres: ["alte-musik", "tanz"], moods: ["froehlich"] },
  "ronde-pour-quoy": { composer: "Tielman Susato", genres: ["alte-musik", "tanz"], moods: ["froehlich"] },
  "belle-qui-tiens-ma-vie": { composer: "Thoinot Arbeau", genres: ["alte-musik", "tanz"], moods: ["ruhig", "feierlich"] },
  "branle-de-lofficial": { composer: "Thoinot Arbeau", genres: ["alte-musik", "tanz"], moods: ["froehlich"] },
  "the-honie-suckle": { composer: "Anthony Holborne", genres: ["alte-musik", "tanz"], moods: ["froehlich"] },
  "the-fairie-round": { composer: "Anthony Holborne", genres: ["alte-musik", "tanz"], moods: ["froehlich"] },
  "now-is-the-month-of-maying": { composer: "Thomas Morley", genres: ["alte-musik", "jahreszeiten"], moods: ["froehlich"] },
  "it-was-a-lover-and-his-lass": { composer: "Thomas Morley", genres: ["alte-musik"], moods: ["froehlich"] },
  "doen-daphne-dover-schoone-maeght": { composer: "Jacob van Eyck", genres: ["alte-musik"], moods: ["ruhig"] },
  "malle-symen": { composer: "Jacob van Eyck", genres: ["alte-musik", "tanz"], moods: ["froehlich"] },
  "engels-nachtegaeltje": { composer: "Jacob van Eyck", genres: ["alte-musik"], moods: ["froehlich"] },
  "onder-de-linde-groene": { composer: "Jacob van Eyck", genres: ["alte-musik"], moods: ["ruhig"] },
  "the-water-is-wide": { composer: V, genres: ["folk", "volkslied"], moods: ["ruhig", "wehmuetig"] },
  musette: { composer: "Anonym (Notenbüchlein für A. M. Bach)", genres: ["klassik", "tanz"], moods: ["froehlich"] },
};

// ---------------------------------------------------------------- abgeleitete Merkmale

/** Tempo-Einordnung nach dem Grundtempo (Schläge pro Minute in der Zählzeit der Taktart) */
export function tempoClass(song: Song): TempoClass {
  const bpm = baseTempo(song).bpm;
  if (bpm < 76) return "langsam";
  if (bpm < 100) return "mittel";
  return "schnell";
}

/**
 * Töne, die Anfängerinnen schwerer fallen: Gabelgriffe und halbe Löcher (Halbtöne außer b¹), das tiefe c¹
 * und die Töne mit halb geöffnetem Daumen ab e².
 */
function hardNote(midi: number): boolean {
  if (midi >= 76) return true; // ab e²
  if (midi === 60) return true; // c¹
  const pc = midi % 12;
  return [1, 3, 5, 6, 8].includes(pc); // cis/des, es, f, fis, gis
}

/**
 * Schwierigkeit 1–3 aus Tonumfang, schweren Tönen, Rhythmus, Länge und Tempo. Eine grobe Orientierung,
 * die beim Sortieren hilft – keine Wertung.
 */
export function difficulty(song: Song): 1 | 2 | 3 {
  if (!song.notes.length) return 1;
  let score = 0;
  const span = song.range.high.midi - song.range.low.midi;
  if (span > 12) score += 1;
  if (span > 17) score += 1;
  const hard = new Set(song.notes.map((n) => n.pitch.midi).filter(hardNote)).size;
  if (hard >= 1) score += 0.5;
  if (hard >= 3) score += 0.5;
  if (hard >= 5) score += 0.5;
  const short = song.notes.filter((n) => n.q < 0.5 - 1e-6 || n.tuplet).length / song.notes.length;
  const eighths = song.notes.filter((n) => n.q < 1 - 1e-6).length / song.notes.length;
  if (short > 0.05) score += 0.5;
  if (short > 0.15) score += 0.5;
  if (eighths > 0.3) score += 0.5;
  if (song.notes.some((n) => n.dots && n.q < 1)) score += 0.5;
  if (song.notes.length > 70) score += 0.5;
  // Töne pro Sekunde beim Grundtempo
  const q = baseTempo(song).quartersPerMin / 60;
  const totalQ = song.bars.reduce((s, b) => s + b.length, 0);
  const nps = (song.notes.length / Math.max(1, totalQ)) * q;
  if (nps > 2.6) score += 1;
  if (score < 1.5) return 1;
  if (score < 3.5) return 2;
  return 3;
}

// ---------------------------------------------------------------- Einträge

export interface CatalogEntry {
  id: string;
  title: string;
  /** null: eigenes Lied, das sich nicht lesen lässt */
  song: Song | null;
  own: boolean;
  composer: string;
  genres: Genre[];
  moods: Mood[];
  tempo: TempoClass | null;
  low: SongPitch | null;
  high: SongPitch | null;
  difficulty: 1 | 2 | 3 | null;
  fav: boolean;
}

const derived = new WeakMap<Song, { tempo: TempoClass; difficulty: 1 | 2 | 3 }>();
function derive(song: Song) {
  let d = derived.get(song);
  if (!d) {
    d = { tempo: tempoClass(song), difficulty: difficulty(song) };
    derived.set(song, d);
  }
  return d;
}

/** Alle Lieder des Liederbuchs: erst die Heft-Lieder, dann die eigenen */
export function catalog(data: AppData): CatalogEntry[] {
  const out: CatalogEntry[] = [];
  for (const s of SONGS) {
    const m = HEFT_META[s.id] ?? { composer: "", genres: ["sonstiges"], moods: [] };
    const d = derive(s);
    out.push({ id: s.id, title: s.title, song: s, own: false, composer: m.composer, genres: m.genres, moods: m.moods, tempo: d.tempo, low: s.range.low, high: s.range.high, difficulty: d.difficulty, fav: !!data.songs[s.id]?.fav });
  }
  for (const e of ownEntries(data)) {
    const o = e.stored;
    const s = e.song;
    const d = s ? derive(s) : null;
    out.push({
      id: o.id,
      title: s?.title ?? (o.title || "Ohne Titel"),
      song: s,
      own: true,
      composer: o.composer || s?.composer || "",
      genres: o.genres.length ? o.genres : ["sonstiges"],
      moods: o.moods,
      tempo: d?.tempo ?? null,
      low: s?.range.low ?? null,
      high: s?.range.high ?? null,
      difficulty: d?.difficulty ?? null,
      fav: !!data.songs[o.id]?.fav,
    });
  }
  return out;
}

/** Komponist eines Heft-Lieds (für die Liedseite) */
export function heftComposer(id: string): string {
  return HEFT_META[id]?.composer ?? "";
}

// ---------------------------------------------------------------- Suche, Filter, Sortierung

export type SortKey = "name" | "composer" | "range" | "difficulty" | "genre";
export const SORT_LABEL: Record<SortKey, string> = {
  name: "Name",
  composer: "Komponist",
  genre: "Rubrik",
  range: "Umfang",
  difficulty: "Schwierigkeit",
};

export interface ListFilter {
  query: string;
  genres: Genre[];
  moods: Mood[];
  tempos: TempoClass[];
  /** nur Favoriten */
  favs: boolean;
}

export const emptyFilter = (): ListFilter => ({ query: "", genres: [], moods: [], tempos: [], favs: false });

/** Vergleichsform für Suche und Sortierung: klein, ohne Akzente und Satzzeichen am Anfang */
export function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/^[^a-z0-9]+/, "");
}

/** Innerhalb einer Merkmalsgruppe „oder“, zwischen den Gruppen „und“ */
export function matches(e: CatalogEntry, f: ListFilter): boolean {
  if (f.favs && !e.fav) return false;
  if (f.genres.length && !f.genres.some((g) => e.genres.includes(g))) return false;
  if (f.moods.length && !f.moods.some((m) => e.moods.includes(m))) return false;
  if (f.tempos.length && (!e.tempo || !f.tempos.includes(e.tempo))) return false;
  const q = fold(f.query.trim());
  if (q && !fold(e.title).includes(q) && !fold(e.composer).includes(q)) {
    // jedes Wort für sich
    const words = q.split(/\s+/);
    const hay = `${fold(e.title)} ${fold(e.composer)}`;
    if (!words.every((w) => hay.includes(w))) return false;
  }
  return true;
}

const byTitle = (a: CatalogEntry, b: CatalogEntry) => fold(a.title).localeCompare(fold(b.title), "de");

export interface Group {
  /** Überschrift (leer: ohne Gruppen) */
  label: string;
  entries: CatalogEntry[];
}

/** Komponist als Sortierschlüssel: Nachname zuerst bei Personen */
export function composerKey(c: string): string {
  const parts = c.replace(/\(.*\)/, "").trim().split(/\s+/);
  return fold(parts[parts.length - 1] + " " + parts.slice(0, -1).join(" "));
}

/** Reihenfolge der Komponisten-Gruppen: Personen nach Nachnamen, dann Volksweise/Anonym, zuletzt ohne Angabe */
function composerOrder(a: string, b: string): number {
  const rank = (c: string) => (c === "" ? 2 : /^(volksweise|anonym)/i.test(c) ? 1 : 0);
  return rank(a) - rank(b) || composerKey(a).localeCompare(composerKey(b), "de");
}

/** Sortieren und (bei Komponist und Rubrik) gruppieren */
export function arrange(entries: CatalogEntry[], sort: SortKey): Group[] {
  const list = [...entries];
  switch (sort) {
    case "name":
      return [{ label: "", entries: list.sort(byTitle) }];
    case "range":
      list.sort((a, b) => spanOf(a) - spanOf(b) || (a.high?.midi ?? 999) - (b.high?.midi ?? 999) || byTitle(a, b));
      return [{ label: "", entries: list }];
    case "difficulty": {
      const groups: Group[] = [1, 2, 3].map((d) => ({ label: DIFF_LABEL[d as 1 | 2 | 3], entries: list.filter((e) => e.difficulty === d).sort(byTitle) }));
      const none = list.filter((e) => e.difficulty === null);
      if (none.length) groups.push({ label: "Nicht lesbar", entries: none });
      return groups.filter((g) => g.entries.length);
    }
    case "composer": {
      const map = new Map<string, CatalogEntry[]>();
      for (const e of list) map.set(e.composer, [...(map.get(e.composer) ?? []), e]);
      return [...map.entries()].sort((a, b) => composerOrder(a[0], b[0])).map(([c, es]) => ({ label: c || "Ohne Angabe", entries: es.sort(byTitle) }));
    }
    case "genre": {
      const keys = Object.keys(GENRE_LABEL) as Genre[];
      return keys
        .map((g) => ({ label: GENRE_LABEL[g], entries: list.filter((e) => e.genres.includes(g)).sort(byTitle) }))
        .filter((g) => g.entries.length);
    }
  }
}

export const DIFF_LABEL: Record<1 | 2 | 3, string> = { 1: "Leicht", 2: "Mittel", 3: "Anspruchsvoll" };

function spanOf(e: CatalogEntry): number {
  return e.low && e.high ? e.high.midi - e.low.midi : 999;
}
