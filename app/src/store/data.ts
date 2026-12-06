// Datenformat der App (Version 3), Standardwerte, Prüfung und Umwandlung älterer Versionen.
//
// Version 3 (01.12.2026, docs/app-liederbuch.md): Die App ist ein Liederbuch. Lernstand, Stufen, Flöten
// und Mitspiel-Einstellungen der Versionen 1–2 entfallen; Tempo je Lied und eigene Lieder bleiben. Neu:
// Favoriten, zuletzt gespielte Lieder, Merkmale eigener Lieder (Komponist, Rubriken, Stimmungen) und
// MusicXML als zweites Format eigener Lieder.

import { CHART } from "../music/notes";
import { TEMPO_MAX, TEMPO_MIN } from "../songs/tempo";
import { clampBpm, DEFAULT_METER, DEFAULT_METRO_BPM, isMeterId } from "../music/metronome";

const CHART_IDS = CHART.map((n) => n.id);

export const DATA_VERSION = 3;

/** Darstellung: wie das Handy, immer hell oder immer dunkel */
export type Theme = "auto" | "light" | "dark";
export const THEMES: Theme[] = ["auto", "light", "dark"];

/** Klang beim Mitlauf: Melodie, nur Metronom-Klicks oder ganz still (die Markierung läuft immer mit) */
export type Sound = "melody" | "click" | "silent";
export const SOUNDS: Sound[] = ["melody", "click", "silent"];

export interface Settings {
  theme: Theme;
  /** zuletzt gewählter Klang auf der Liedseite */
  sound: Sound;
  /** Notengröße auf der Liedseite in Prozent der Grundgröße (ZOOM_MIN–ZOOM_MAX, Schritt ZOOM_STEP) */
  zoom: number;
}

/** Rubriken der Liederliste (Reihenfolge = Reihenfolge der Filter-Chips) */
export const GENRES = [
  "weihnachten",
  "feste",
  "kinder",
  "wiegenlied",
  "jahreszeiten",
  "volkslied",
  "wanderlied",
  "marsch",
  "seemann",
  "liebeslied",
  "kirche",
  "kanon",
  "tanz",
  "alte-musik",
  "klassik",
  "folk",
  "jazz",
  "pop-film",
  "uebung",
  "sonstiges",
] as const;
export type Genre = (typeof GENRES)[number];

/** Stimmungen */
export const MOODS = [
  "froehlich",
  "schwungvoll",
  "verspielt",
  "kraftvoll",
  "ruhig",
  "vertraeumt",
  "besinnlich",
  "feierlich",
  "romantisch",
  "wehmuetig",
  "traurig",
  "geheimnisvoll",
  "sonstiges",
] as const;
export type Mood = (typeof MOODS)[number];

/** Was je Lied gemerkt wird (Schlüssel ist die Liedkennung, z. B. "jingle-bells"). */
/** SongPrefs.voice: alle Stimmen zusammen (Duett) */
export const ALL_VOICES = -1;

export interface SongPrefs {
  /** Tempo in Prozent des Grundtempos (TEMPO_MIN–TEMPO_MAX) */
  tempo?: number;
  /** Favorit (Stern) */
  fav?: boolean;
  /** „Kann ich“: sie hat das Lied geübt und kann es spielen */
  known?: boolean;
  /** Tonart verschoben um so viele Halbtöne (−24 … 24, 0 = wie notiert); auf der Liedseite gewählt */
  transpose?: number;
  /** gewählte Stimme bei mehrstimmigen eigenen Liedern (Index, 0 = erste; fehlt = erste; ALL_VOICES = alle zusammen) */
  voice?: number;
}

/** Format eines eigenen Lieds */
export type OwnFormat = "abc" | "musicxml";

/**
 * Ein eingelesenes eigenes Lied. Gespeichert wird der Quelltext, nicht das gelesene Liedmodell: Beim Start
 * wird er neu gelesen (src/songs/own.ts), so profitieren gespeicherte Lieder von späteren Verbesserungen des
 * Lesers. Lässt sich ein Stück später nicht mehr lesen, bleibt es trotzdem erhalten.
 */
export interface OwnSong {
  /** Liedkennung: "abc-" bzw. "xml-" + Titel, eindeutig auch gegenüber den Heft-Liedern */
  id: string;
  /** Titel (beim Einlesen übernommen, änderbar; gezeigt auch, wenn sich das Stück nicht mehr lesen lässt) */
  title: string;
  format: OwnFormat;
  /** Quelltext (ABC: normalerweise nur dieses eine Stück; MusicXML: das ganze Dokument) */
  source: string;
  /** ABC: Nummer aus X: (null, wenn das Stück keine hat) */
  number: number | null;
  /** ABC: Stelle unter den lesbaren Stücken von source (meist 0) */
  index: number;
  /** Verschiebung beim Einlesen in Halbtönen (−24 … 24; bis 01.12.2026 nur 0 oder ±12). Das so verschobene
   * Lied gilt als „Original“; auf der Liedseite lässt es sich weiter verschieben (SongPrefs.transpose). */
  shift: number;
  /** Grundtempo in Schlägen pro Minute (Zählzeit der Taktart); fehlt: aus der Datei bzw. nach Taktart */
  bpm?: number;
  /**
   * Von Hand gesetzte Sprungzeichen (für Dateien ohne, z. B. aus der Notenerkennung): „Fine“ am Ende dieses
   * Takts (0-basiert) bzw. „Da Capo al Fine“ am Ende des Stücks. Gilt nur, wenn die Noten selbst keine haben.
   * Fehlen beide, erkennt die App sie selbst (Fermate am Abschnittsende, own.ts); dc: false ohne fine heißt
   * „keine“ (unter „Lied bearbeiten“ abgewählt).
   */
  fine?: number;
  dc?: boolean;
  /** Zeitpunkt des Einlesens (ms) */
  added: number;
  /** Komponist bzw. Herkunft ("" = keiner angegeben) */
  composer: string;
  genres: Genre[];
  moods: Mood[];
}
/** Grenzen für Verschieben und Grundtempo */
export const SHIFT_MAX = 24;
export const BPM_MIN = 20;
export const BPM_MAX = 300;

/** So viele zuletzt gespielte Lieder werden gemerkt */
export const RECENT_MAX = 10;
export const TITLE_MAX = 120;
export const COMPOSER_MAX = 80;

export interface AppData {
  version: number;
  app: "floetentrainer";
  settings: Settings;
  /** Einstellungen je Lied (Tempo, Favorit) */
  songs: Record<string, SongPrefs>;
  /** zuletzt gespielte Lieder, neueste zuerst */
  recent: string[];
  /** eingelesene eigene Lieder, in der Reihenfolge des Einlesens */
  ownSongs: OwnSong[];
  /**
   * Töne lernen (Menüpunkt, seit 01.12.2026, ohne Versionssprung): Töne, die sie schon kann (Kennungen der
   * Grifftabelle, nach Tonhöhe), und je Ton, wie oft er zuletzt hintereinander richtig war. Fehlt das Feld,
   * hat sie noch nichts gewählt.
   */
  learn?: Learn;
  /** Metronom (Menüpunkt, seit 05.12.2026, ohne Versionssprung): zuletzt gewählte Taktart und Tempo */
  metronome?: MetronomePrefs;
}

export interface MetronomePrefs {
  /** Taktart, z. B. "3/4" (siehe METERS in music/metronome.ts) */
  meter: string;
  /** Schläge pro Minute in der Zählzeit der Taktart */
  bpm: number;
}

export interface Learn {
  known: string[];
  streak: Record<string, number>;
  /** Antworten auf dem Notenband: Namen (Standard), Griffbilder oder abwechselnd */
  mode?: "griff" | "mix";
}

export const ZOOM_MIN = 60;
export const ZOOM_MAX = 140;
export const ZOOM_STEP = 10;
export const DEFAULT_SETTINGS: Settings = { theme: "auto", sound: "melody", zoom: 90 };

export function defaultData(): AppData {
  return { version: DATA_VERSION, app: "floetentrainer", settings: { ...DEFAULT_SETTINGS }, songs: {}, recent: [], ownSongs: [] };
}

export class DataError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/**
 * Umwandlung älterer Datenformate. Jede Stufe hebt die Version um eins. Felder, die Version 3 nicht mehr
 * kennt (Lernstand, Flöten …), lässt normalizeData einfach weg.
 */
const MIGRATIONS: Record<number, (d: Record<string, unknown>) => Record<string, unknown>> = {
  0: (d) => ({ ...d, version: 1, app: "floetentrainer" }),
  // Version 2 brachte die eigenen Lieder (ABC).
  1: (d) => ({ ...d, version: 2, ownSongs: [] }),
  // Version 3: eigene Lieder mit Format und Merkmalen; der ABC-Text hieß "abc", jetzt "source".
  // Der Sprung sorgt dafür, dass eine ältere App die Daten ablehnt, statt Merkmale und MusicXML-Lieder
  // beim Speichern still zu verwerfen.
  2: (d) => ({
    ...d,
    version: 3,
    ownSongs: Array.isArray(d.ownSongs)
      ? d.ownSongs.map((o) => (isObj(o) ? { ...o, format: "abc", source: o.abc, composer: "", genres: [], moods: [] } : o))
      : d.ownSongs,
  }),
};

/** Kennungen von Liedern (Heft und eigene) */
export const SONG_ID_RE = /^[a-z0-9-]{1,80}$/;
/** Kennungen eigener Lieder: wie Liedkennungen, mit "abc-" bzw. "xml-" davor */
export const OWN_ID_RE = /^(abc|xml)-[a-z0-9-]{1,72}$/;

/** Gleiche Kennungen bekommen "-2", "-3" … angehängt (taken: schon vergebene Kennungen). */
export function uniqueId(id: string, taken: Set<string>): string {
  if (!taken.has(id)) return id;
  for (let n = 2; ; n++) {
    const c = `${id}-${n}`;
    if (!taken.has(c)) return c;
  }
}

/** Nur bekannte Werte, ohne Doppelte, in der festen Reihenfolge der Liste */
function pick<T extends string>(v: unknown, all: readonly T[]): T[] {
  if (!Array.isArray(v)) return [];
  return all.filter((x) => v.includes(x));
}

/** Prüft und vervollständigt Daten (aus dem Speicher oder einer Sicherung). Wirft DataError. */
export function normalizeData(raw: unknown): AppData {
  if (!isObj(raw)) throw new DataError("Die Daten sind kein gültiges Objekt.");
  let d: Record<string, unknown> = raw;
  const rawV = d.version === undefined ? 0 : d.version;
  if (!isNum(rawV) || !Number.isInteger(rawV) || rawV < 0) throw new DataError("Unbekannte Versionsnummer.");
  let v: number = rawV;
  if (v > DATA_VERSION) throw new DataError("Die Daten stammen aus einer neueren Version der App.");
  while (v < DATA_VERSION) {
    d = MIGRATIONS[v](d);
    v = d.version as number;
  }
  if (d.app !== undefined && d.app !== "floetentrainer") throw new DataError("Das ist keine Sicherung des Flötentrainers.");

  const out = defaultData();
  // Einstellungen: Unbekanntes fällt still auf den Standard zurück
  if (d.settings !== undefined) {
    if (!isObj(d.settings)) throw new DataError("Einstellungen fehlerhaft.");
    const s = d.settings;
    if (typeof s.theme === "string" && (THEMES as string[]).includes(s.theme)) out.settings.theme = s.theme as Theme;
    if (typeof s.sound === "string" && (SOUNDS as string[]).includes(s.sound)) out.settings.sound = s.sound as Sound;
    if (isNum(s.zoom)) out.settings.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(s.zoom / ZOOM_STEP) * ZOOM_STEP));
  }
  // Einstellungen je Lied: Fehlerhaftes wird still übergangen (es geht nur um Bequemlichkeit)
  if (isObj(d.songs)) {
    for (const [id, p] of Object.entries(d.songs)) {
      if (!isObj(p) || !SONG_ID_RE.test(id)) continue;
      const prefs: SongPrefs = {};
      if (isNum(p.tempo)) prefs.tempo = Math.max(TEMPO_MIN, Math.min(TEMPO_MAX, Math.round(p.tempo)));
      if (p.fav === true) prefs.fav = true;
      if (p.known === true) prefs.known = true;
      if (isNum(p.voice) && ((p.voice >= 1 && p.voice < 16) || p.voice === ALL_VOICES)) prefs.voice = Math.round(p.voice);
      if (isNum(p.transpose) && Math.round(p.transpose)) prefs.transpose = Math.max(-SHIFT_MAX, Math.min(SHIFT_MAX, Math.round(p.transpose)));
      if (Object.keys(prefs).length) out.songs[id] = prefs;
    }
  }
  if (Array.isArray(d.recent)) {
    out.recent = [...new Set(d.recent.filter((x): x is string => typeof x === "string" && SONG_ID_RE.test(x)))].slice(0, RECENT_MAX);
  }
  // Eigene Lieder: Inhalt der Nutzerin, deshalb nie still übergehen. Fehlt der Quelltext, ist die
  // ganze Sicherung fehlerhaft; Nebensächliches wird ergänzt, doppelte Kennungen werden aufgelöst.
  if (d.ownSongs !== undefined) {
    if (!Array.isArray(d.ownSongs)) throw new DataError("Eigene Lieder fehlerhaft.");
    const taken = new Set<string>();
    d.ownSongs.forEach((o, i) => {
      if (!isObj(o) || typeof o.source !== "string" || !o.source.trim()) throw new DataError(`Eigenes Lied Nr. ${i + 1} fehlerhaft.`);
      const format: OwnFormat = o.format === "musicxml" ? "musicxml" : "abc";
      const prefix = format === "abc" ? "abc" : "xml";
      const id = uniqueId(typeof o.id === "string" && OWN_ID_RE.test(o.id) ? o.id : `${prefix}-lied-${i + 1}`, taken);
      taken.add(id);
      out.ownSongs.push({
        id,
        title: typeof o.title === "string" ? o.title.slice(0, TITLE_MAX) : "",
        format,
        source: o.source,
        number: isNum(o.number) && Number.isInteger(o.number) ? o.number : null,
        index: isNum(o.index) && Number.isInteger(o.index) && o.index >= 0 ? o.index : 0,
        shift: isNum(o.shift) ? Math.max(-SHIFT_MAX, Math.min(SHIFT_MAX, Math.round(o.shift))) : 0,
        ...(isNum(o.bpm) ? { bpm: Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(o.bpm))) } : {}),
        ...(isNum(o.fine) && o.fine >= 0 ? { fine: Math.round(o.fine) } : {}),
        ...(typeof o.dc === "boolean" ? { dc: o.dc } : {}),
        added: isNum(o.added) ? o.added : 0,
        composer: typeof o.composer === "string" ? o.composer.trim().slice(0, COMPOSER_MAX) : "",
        genres: pick(o.genres, GENRES),
        moods: pick(o.moods, MOODS),
      });
    });
  }
  // Töne lernen: Fehlerhaftes fällt still weg (nur Bequemlichkeit, lässt sich neu wählen)
  if (isObj(d.learn)) {
    const known = Array.isArray(d.learn.known) ? CHART_IDS.filter((id) => (d.learn as Record<string, unknown[]>).known.includes(id)) : [];
    const streak: Record<string, number> = {};
    if (isObj(d.learn.streak)) for (const [k, v] of Object.entries(d.learn.streak)) if (CHART_IDS.includes(k) && isNum(v)) streak[k] = Math.max(0, Math.min(99, Math.round(v)));
    out.learn = { known, streak };
    if (d.learn.mode === "griff" || d.learn.mode === "mix") out.learn.mode = d.learn.mode;
  }
  // Metronom: Fehlerhaftes fällt still auf die Standardwerte zurück
  if (isObj(d.metronome)) {
    const m = d.metronome;
    out.metronome = {
      meter: isMeterId(m.meter) ? m.meter : DEFAULT_METER,
      bpm: isNum(m.bpm) ? clampBpm(m.bpm) : DEFAULT_METRO_BPM,
    };
  }
  return out;
}

/** Lied als zuletzt gespielt merken (vorn, ohne Doppelte, höchstens RECENT_MAX) */
export function markRecent(d: AppData, id: string): void {
  d.recent = [id, ...d.recent.filter((x) => x !== id)].slice(0, RECENT_MAX);
}

/** Favorit umschalten; gibt den neuen Zustand zurück */
export function toggleFav(d: AppData, id: string): boolean {
  const p = (d.songs[id] ??= {});
  if (p.fav) delete p.fav;
  else p.fav = true;
  if (!Object.keys(p).length) delete d.songs[id];
  return !!p.fav;
}

export const isFav = (d: AppData, id: string): boolean => !!d.songs[id]?.fav;

/** „Kann ich“ umschalten; gibt den neuen Zustand zurück */
export function toggleKnown(d: AppData, id: string): boolean {
  const p = (d.songs[id] ??= {});
  if (p.known) delete p.known;
  else p.known = true;
  if (!Object.keys(p).length) delete d.songs[id];
  return !!p.known;
}

export const isKnown = (d: AppData, id: string): boolean => !!d.songs[id]?.known;
