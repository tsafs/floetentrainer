// Liederbuch: alle Lieder (Heft und eigene) mit ihren Merkmalen – Komponist, Rubriken, Stimmungen, Tempo,
// Tonumfang – samt Suche, Filter und Sortierung (docs/app-liederbuch.md).
// Die Merkmale der Heft-Lieder stehen hier von Hand; eigene Lieder bringen sie in AppData.ownSongs mit.

import type { AppData, Genre, Mood } from "../store/data";
import { SONGS } from "./library";
import type { Song, SongPitch } from "./model";
import { ownEntries } from "./own";
import { baseTempo } from "./tempo";

export const GENRE_LABEL: Record<Genre, string> = {
  weihnachten: "Weihnachten",
  feste: "Feste & Geburtstag",
  kinder: "Kinderlieder",
  wiegenlied: "Wiegen- & Abendlieder",
  jahreszeiten: "Jahreszeiten & Natur",
  volkslied: "Volkslieder",
  wanderlied: "Wanderlieder",
  marsch: "Märsche",
  seemann: "Seemannslieder",
  liebeslied: "Liebeslieder",
  kirche: "Kirchenlieder & Choräle",
  kanon: "Kanons",
  tanz: "Tänze",
  "alte-musik": "Alte Musik",
  klassik: "Klassik",
  folk: "Folk",
  jazz: "Jazz, Swing & Spirituals",
  "pop-film": "Pop & Filmmusik",
  uebung: "Übungen",
  sonstiges: "Sonstiges",
};

export const MOOD_LABEL: Record<Mood, string> = {
  froehlich: "fröhlich",
  schwungvoll: "schwungvoll",
  verspielt: "verspielt",
  kraftvoll: "kraftvoll",
  ruhig: "ruhig",
  vertraeumt: "verträumt",
  besinnlich: "besinnlich",
  feierlich: "feierlich",
  romantisch: "romantisch",
  wehmuetig: "wehmütig",
  traurig: "traurig",
  geheimnisvoll: "geheimnisvoll",
  sonstiges: "sonstiges",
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
  "jingle-bells": { composer: "James Lord Pierpont", genres: ["weihnachten"], moods: ["froehlich", "schwungvoll"] },
  "morgen-kommt-der-weihnachtsmann": { composer: V, genres: ["weihnachten", "kinder"], moods: ["froehlich"] },
  "kling-gloeckchen": { composer: V, genres: ["weihnachten", "kinder"], moods: ["froehlich"] },
  "bruder-jakob": { composer: V, genres: ["kinder", "volkslied", "kanon"], moods: ["froehlich"] },
  "leise-rieselt-der-schnee": { composer: "Eduard Ebel", genres: ["weihnachten", "jahreszeiten"], moods: ["ruhig", "besinnlich"] },
  "alle-voegel-sind-schon-da": { composer: V, genres: ["kinder", "jahreszeiten", "volkslied"], moods: ["froehlich"] },
  "lasst-uns-froh-und-munter-sein": { composer: V, genres: ["weihnachten", "kinder"], moods: ["froehlich"] },
  "alle-jahre-wieder": { composer: "Friedrich Silcher", genres: ["weihnachten"], moods: ["ruhig", "feierlich"] },
  "es-tanzt-ein-bi-ba-butzemann": { composer: V, genres: ["kinder", "tanz"], moods: ["froehlich"] },
  "o-tannenbaum": { composer: V, genres: ["weihnachten"], moods: ["feierlich"] },
  "abc-die-katze-lief-im-schnee": { composer: V, genres: ["kinder", "jahreszeiten"], moods: ["froehlich"] },
  "stille-nacht-heilige-nacht": { composer: "Franz Xaver Gruber", genres: ["weihnachten", "kirche"], moods: ["ruhig", "feierlich", "besinnlich"] },
  "noel-nouvelet": { composer: V, genres: ["weihnachten", "alte-musik"], moods: ["wehmuetig", "geheimnisvoll"] },
  greensleeves: { composer: V, genres: ["alte-musik", "folk", "liebeslied"], moods: ["wehmuetig", "romantisch"] },
  "all-in-a-garden-green": { composer: V, genres: ["alte-musik", "tanz", "folk"], moods: ["froehlich"] },
  "innsbruck-ich-muss-dich-lassen": { composer: "Heinrich Isaac", genres: ["alte-musik", "volkslied"], moods: ["ruhig", "wehmuetig", "traurig"] },
  tourdion: { composer: "Pierre Attaingnant", genres: ["alte-musik", "tanz"], moods: ["froehlich", "schwungvoll"] },
  "ronde-pour-quoy": { composer: "Tielman Susato", genres: ["alte-musik", "tanz"], moods: ["froehlich"] },
  "belle-qui-tiens-ma-vie": { composer: "Thoinot Arbeau", genres: ["alte-musik", "tanz"], moods: ["ruhig", "feierlich"] },
  "branle-de-lofficial": { composer: "Thoinot Arbeau", genres: ["alte-musik", "tanz"], moods: ["froehlich"] },
  "the-honie-suckle": { composer: "Anthony Holborne", genres: ["alte-musik", "tanz"], moods: ["froehlich"] },
  "the-fairie-round": { composer: "Anthony Holborne", genres: ["alte-musik", "tanz"], moods: ["froehlich", "verspielt"] },
  "now-is-the-month-of-maying": { composer: "Thomas Morley", genres: ["alte-musik", "jahreszeiten"], moods: ["froehlich"] },
  "it-was-a-lover-and-his-lass": { composer: "Thomas Morley", genres: ["alte-musik", "liebeslied"], moods: ["froehlich"] },
  "doen-daphne-dover-schoone-maeght": { composer: "Jacob van Eyck", genres: ["alte-musik"], moods: ["ruhig"] },
  "malle-symen": { composer: "Jacob van Eyck", genres: ["alte-musik", "tanz"], moods: ["froehlich"] },
  "engels-nachtegaeltje": { composer: "Jacob van Eyck", genres: ["alte-musik"], moods: ["froehlich", "verspielt"] },
  "onder-de-linde-groene": { composer: "Jacob van Eyck", genres: ["alte-musik"], moods: ["ruhig", "vertraeumt"] },
  "the-water-is-wide": { composer: V, genres: ["folk", "volkslied", "liebeslied"], moods: ["ruhig", "wehmuetig", "romantisch"] },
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
  fav: boolean;
  /** „Kann ich“ */
  known: boolean;
}

const derived = new WeakMap<Song, { tempo: TempoClass }>();
function derive(song: Song) {
  let d = derived.get(song);
  if (!d) {
    d = { tempo: tempoClass(song) };
    derived.set(song, d);
  }
  return d;
}

/** Ton um die auf der Liedseite gewählte Verschiebung versetzt (für den angezeigten Umfang reicht die Höhe) */
function moved(p: SongPitch, t = 0): SongPitch {
  return t ? { ...p, midi: p.midi + t } : p;
}

/** Alle Lieder des Liederbuchs: erst die Heft-Lieder, dann die eigenen */
export function catalog(data: AppData): CatalogEntry[] {
  const out: CatalogEntry[] = [];
  for (const s of SONGS) {
    const m = HEFT_META[s.id] ?? { composer: "", genres: ["sonstiges"], moods: [] };
    const d = derive(s);
    out.push({ id: s.id, title: s.title, song: s, own: false, composer: m.composer, genres: m.genres, moods: m.moods, tempo: d.tempo, low: moved(s.range.low, data.songs[s.id]?.transpose), high: moved(s.range.high, data.songs[s.id]?.transpose), fav: !!data.songs[s.id]?.fav, known: !!data.songs[s.id]?.known });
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
      low: s ? moved(s.range.low, data.songs[o.id]?.transpose) : null,
      high: s ? moved(s.range.high, data.songs[o.id]?.transpose) : null,
      fav: !!data.songs[o.id]?.fav,
      known: !!data.songs[o.id]?.known,
    });
  }
  return out;
}

/** Komponist eines Heft-Lieds (für die Liedseite) */
export function heftComposer(id: string): string {
  return HEFT_META[id]?.composer ?? "";
}

// ---------------------------------------------------------------- Suche, Filter, Sortierung

export type SortKey = "name" | "composer" | "range" | "genre";
export const SORT_LABEL: Record<SortKey, string> = {
  name: "Name",
  composer: "Komponist",
  genre: "Rubrik",
  range: "Tonumfang",
};

export interface ListFilter {
  query: string;
  genres: Genre[];
  moods: Mood[];
  tempos: TempoClass[];
  /** nur Favoriten */
  favs: boolean;
  /** Stand: „kann ich“ und/oder „noch nicht“ (leer = alle) */
  status: KnownStatus[];
}

export type KnownStatus = "kann" | "neu";
export const KNOWN_STATUSES: KnownStatus[] = ["kann", "neu"];
export const STATUS_LABEL: Record<KnownStatus, string> = { kann: "kann ich", neu: "noch nicht" };

export const emptyFilter = (): ListFilter => ({ query: "", genres: [], moods: [], tempos: [], favs: false, status: [] });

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
  if (f.status.length && !f.status.includes(e.known ? "kann" : "neu")) return false;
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

function spanOf(e: CatalogEntry): number {
  return e.low && e.high ? e.high.midi - e.low.midi : 999;
}
