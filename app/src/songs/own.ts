// Eigene Lieder (ABC oder MusicXML): einlesen, gespeicherten Quelltext beim Start neu lesen, hinzufügen,
// löschen. Gespeichert wird in AppData.ownSongs (src/store/data.ts) nur der Quelltext je Stück samt
// gewählter Oktavverschiebung und Merkmalen; das Liedmodell entsteht bei jedem Start neu aus dem Text
// (MusicXML über ./musicxml.ts als ABC). Ein Stück, das sich
// später nicht mehr lesen lässt, bleibt gespeichert und erscheint in der Liste mit Hinweis.

import { uniqueId, type AppData, type Genre, type Mood, type OwnFormat, type OwnSong } from "../store/data";
import { fileHeadFields, parseAbc, type AbcProblem, type AbcResult, type AbcTune, type ParseOptions } from "./abc";
import { MusicXmlError, musicXmlToAbc } from "./musicxml";
import { isZip, mxlText, ZipError } from "./unzip";
import { SONGS } from "./library";
import type { Song } from "./model";
import { transposeSong } from "./transpose";
import { beatUnit } from "./tempo";

/** Ab dieser Größe (Zeichen ≈ Bytes) weist das Einlesen auf den Speicherplatz hin. */
export const LARGE_INPUT = 200_000;
/** Größere Eingaben werden gar nicht erst gelesen (der Speicher des Browsers fasst nur wenige MB). */
export const MAX_INPUT = 2_000_000;
/** Höchstlänge des Titelteils der Kennung (damit sie samt "abc-" und "-2" kurz bleibt) */
const SLUG_MAX = 60;

// ---------------------------------------------------------------- Einlesen (vor dem Übernehmen)

/** Ein lesbares Stück der Eingabe, mit dem Quelltext, der gespeichert würde. */
export interface ImportTune {
  tune: AbcTune;
  format: OwnFormat;
  /** Quelltext nur dieses Stücks (ABC: ohne die übrigen Stücke der Datei, samt geltenden Feldern des Dateikopfs; MusicXML: das Dokument) */
  source: string;
  /** Stelle unter den lesbaren Stücken von abc (0, wenn das Herauslösen geklappt hat) */
  index: number;
  /** Vorschlag für „Fine“ (Takt, 0-basiert) aus einer Fermate, wenn die Datei keine Sprungzeichen hat */
  suggestFine?: number;
}

// ---------------------------------------------------------------- Fine und Da Capo von Hand

/** Gibt es dieselben Sprungzeichen? */
export const sameJumps = (a: JumpSetting | null | undefined, b: JumpSetting | null | undefined): boolean =>
  (a?.fine ?? null) === (b?.fine ?? null) && !!a?.dc === !!b?.dc;

/** Von Hand gewählte Sprungzeichen: Fine am Ende von Takt `fine` (0-basiert), Da Capo al Fine am Ende */
export interface JumpSetting {
  fine: number | null;
  dc: boolean;
}

/** Hat das Stück selbst Sprungzeichen (Fine, D.C., D.S., Segno)? Dann gelten nur diese. */
export function hasOwnJumps(song: Song): boolean {
  return song.bars.some((b) => b.fine || b.jump || b.segno);
}

/** Sprungzeichen von Hand anwenden (verändert song; nur, wenn das Stück selbst keine hat) */
export function applyJumps(song: Song, j: JumpSetting): void {
  if (hasOwnJumps(song) || !song.bars.length) return;
  if (j.fine != null && j.fine < song.bars.length) song.bars[j.fine].fine = true;
  if (j.dc) song.bars[song.bars.length - 1].jump = "dc";
}

/**
 * Vorschlag für „Fine“: genau ein Takt mit Fermate am Ende eines Abschnitts (Wiederholung, Doppel- oder
 * Schlussstrich), nicht der letzte – so steht es oft bei Stücken mit „Da Capo al Fine“.
 */
export function suggestFine(song: Song, fermatas: number[]): number | undefined {
  if (hasOwnJumps(song)) return undefined;
  const bars = song.bars;
  const ends = (i: number) => bars[i] && (bars[i].barline === "repeatEnd" || bars[i].barline === "final" || !!bars[i].double);
  const hits = fermatas.filter((i) => i < bars.length - 1 && ends(i));
  return hits.length === 1 && ends(bars.length - 1) ? hits[0] : undefined;
}

export interface ImportResult {
  tunes: ImportTune[];
  errors: AbcProblem[];
  /** Größe der Eingabe in Zeichen */
  size: number;
}

/** Liest eingefügten Text bzw. Dateiinhalt. Zu große Eingaben ergeben nur eine Fehlermeldung. */
export function readImport(text: string): ImportResult {
  if (text.length > MAX_INPUT) {
    return {
      tunes: [],
      errors: [{ number: null, title: "", line: 0, message: `Die Datei ist zu groß (${kb(text.length)}). Eingelesen werden höchstens ${kb(MAX_INPUT)}.` }],
      size: text.length,
    };
  }
  const res = parseAbc(text);
  const lines = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  // Felder des Dateikopfs (z. B. L:1/4 vor dem ersten X:) gelten für jedes Stück: mit speichern
  const head = fileHeadFields(lines);
  const tunes = res.tunes.map((tune, i) => {
    const part = tuneSource(lines, tune.line);
    const own = part != null && head.length ? `${head.join("\n")}\n${part}` : part;
    // Nur übernehmen, wenn der herausgelöste Text dasselbe Stück ergibt; sonst die ganze Eingabe
    // speichern und das Stück über seine Stelle wiederfinden.
    if (own != null) {
      const again = parseAbc(own).tunes;
      if (again.length === 1 && sameTune(again[0], tune)) return { tune, format: "abc" as const, source: own, index: 0 };
    }
    return { tune, format: "abc" as const, source: text, index: i };
  });
  return { tunes, errors: res.errors, size: text.length };
}

/** Sieht der Text nach MusicXML aus? */
export function looksLikeXml(text: string): boolean {
  return /^\s*(\uFEFF)?\s*<(\?xml|!DOCTYPE|score-partwise|score-timewise)/i.test(text.slice(0, 2000));
}

/** MusicXML-Text lesen: ein Stück (bzw. eine verständliche Fehlermeldung). */
export function readXmlImport(text: string, opts: ParseOptions = {}): ImportResult {
  if (text.length > MAX_INPUT) return readImport(text);
  try {
    const conv = musicXmlToAbc(text);
    const res = parseAbc(conv.abc, opts);
    if (!res.tunes.length) {
      const e = res.errors[0];
      return { tunes: [], errors: [{ number: null, title: conv.title, line: 0, message: e ? `Die Noten lassen sich nicht übernehmen: ${e.message.replace(/^Zeile \d+: /, "")}` : "Die Noten lassen sich nicht übernehmen." }], size: text.length };
    }
    const tune = withXmlOmitted(res.tunes[0], conv.omitted);
    const item: ImportTune = { tune, format: "musicxml", source: text, index: 0 };
    const fine = suggestFine(tune.song, conv.fermatas);
    if (fine != null) item.suggestFine = fine;
    return { tunes: [item], errors: [], size: text.length };
  } catch (e) {
    const msg = e instanceof MusicXmlError ? e.message : "Die Datei lässt sich nicht lesen.";
    return { tunes: [], errors: [{ number: null, title: "", line: 0, message: msg }], size: text.length };
  }
}

function withXmlOmitted(tune: AbcTune, omitted: string[]): AbcTune {
  if (omitted.length) tune.omitted = [...omitted, ...tune.omitted.filter((o) => !omitted.includes(o))];
  return tune;
}

/** Datei lesen: .mxl entpacken, MusicXML erkennen, sonst ABC. */
export async function readFileImport(bytes: Uint8Array): Promise<ImportResult> {
  if (isZip(bytes)) {
    try {
      return readXmlImport(await mxlText(bytes));
    } catch (e) {
      const msg = e instanceof ZipError ? e.message : "Die Datei lässt sich nicht entpacken.";
      return { tunes: [], errors: [{ number: null, title: "", line: 0, message: msg }], size: bytes.length };
    }
  }
  const text = decodeAbc(bytes);
  return looksLikeXml(text) ? readXmlImport(text) : readImport(text);
}

/** Eingefügter Text: MusicXML oder ABC */
export function readTextImport(text: string): ImportResult {
  return looksLikeXml(text) ? readXmlImport(text) : readImport(text);
}

/**
 * Dateiinhalt als Text. ABC-Dateien sind meist UTF-8, ältere Sammlungen aber oft Latin-1 bzw.
 * Windows-1252 (Standard bis ABC 2.0): Ist der Inhalt kein gültiges UTF-8, wird er so gelesen, statt
 * Umlaute still durch „�“ zu ersetzen. Eine BOM am Anfang fällt weg.
 */
export function decodeAbc(bytes: ArrayBuffer | Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** „12 kB“ */
export function kb(chars: number): string {
  return `${Math.max(1, Math.round(chars / 1000))} kB`;
}

/**
 * Quelltext des Stücks, das in Zeile `line` (1-basiert) beginnt: von X: bis zur nächsten Leerzeile,
 * wie der Leser die Stücke trennt. Ohne X: gehört die ganze Eingabe zu einem Stück (null = ganze Eingabe).
 */
function tuneSource(lines: string[], line: number): string | null {
  if (!lines.some((l) => /^X:/.test(l))) return null;
  const from = line - 1;
  if (!/^X:/.test(lines[from] ?? "")) return null;
  let to = from + 1;
  while (to < lines.length && lines[to].trim()) to++;
  return lines.slice(from, to).join("\n") + "\n";
}

function sameTune(a: AbcTune, b: AbcTune): boolean {
  const len = (t: AbcTune) => t.song.notes.map((n) => n.q).join(",");
  return a.title === b.title && a.song.bars.length === b.song.bars.length && len(a) === len(b);
}

// ---------------------------------------------------------------- Gespeicherte Lieder lesen

/** Ein gespeichertes eigenes Lied, frisch gelesen. */
export interface OwnEntry {
  stored: OwnSong;
  /** gelesenes Lied (Oktavverschiebung angewandt, Kennung = stored.id); null, wenn nicht mehr lesbar */
  song: Song | null;
  /** das gelesene Stück (für Hinweise und Weggelassenes); null, wenn nicht lesbar */
  tune: AbcTune | null;
  /** Grund, wenn das Stück sich nicht lesen lässt */
  error: string | null;
  /** Fine/D.C., die die App selbst erkannt hat (Fermate am Abschnittsende), sonst null */
  autoJumps?: JumpSetting | null;
}

/** Gelesene Lieder, nach Quelltext und Einstellungen gemerkt: jedes Stück wird nur einmal gelesen. */
const cache = new Map<string, OwnEntry>();

function cacheKey(o: OwnSong, voice: number): string {
  return `${voice}\u0000${o.fine}\u0000${o.dc}\u0000${o.id}\u0000${o.format}\u0000${o.shift}\u0000${o.bpm}\u0000${o.number}\u0000${o.index}\u0000${o.title}\u0000${o.composer}\u0000${o.source}`;
}

/** Liest ein gespeichertes Lied (ohne Zwischenspeicher); voice = Stimme bei mehrstimmigen Stücken (0 = erste). */
export function readOwn(o: OwnSong, voice = 0): OwnEntry {
  const opts: ParseOptions = voice > 0 ? { voice } : {};
  let res: AbcResult;
  let xmlOmitted: string[] = [];
  let fermatas: number[] = [];
  try {
    if (o.format === "musicxml") {
      const conv = musicXmlToAbc(o.source);
      xmlOmitted = conv.omitted;
      fermatas = conv.fermatas;
      res = parseAbc(conv.abc, opts);
    } else res = parseAbc(o.source, opts);
  } catch (e) {
    return { stored: o, song: null, tune: null, error: e instanceof MusicXmlError ? e.message : "Der Leser ist an diesem Stück gescheitert." };
  }
  const byNumber = o.number != null ? res.tunes.filter((t) => t.number === o.number) : [];
  const tune = byNumber.length === 1 ? byNumber[0] : (res.tunes[o.index] ?? (res.tunes.length === 1 && !res.errors.length ? res.tunes[0] : undefined));
  if (!tune) {
    const err = res.errors.find((e) => o.number == null || e.number === o.number) ?? res.errors[0];
    return { stored: o, song: null, tune: null, error: err ? err.message : "Das Stück ist im gespeicherten Text nicht mehr zu finden." };
  }
  withXmlOmitted(tune, xmlOmitted);
  const song = o.shift ? transposeSong(tune.song, o.shift) : structuredClone(tune.song);
  if (o.bpm) song.tempo = { beat: beatUnit(song.time), bpm: o.bpm };
  // Fine/D.C.: von Hand gesetzt (auch „keins“) oder selbst erkannt – gespielt wird wie im Notenblatt
  const fine = suggestFine(song, fermatas);
  const autoJumps: JumpSetting | null = fine != null ? { fine, dc: true } : null;
  if (o.fine !== undefined || o.dc !== undefined) applyJumps(song, { fine: o.fine ?? null, dc: !!o.dc });
  else if (autoJumps) applyJumps(song, autoJumps);
  song.id = o.id;
  if (o.title.trim()) song.title = o.title.trim();
  if (o.composer) song.composer = o.composer;
  return { stored: o, song, tune, error: null, autoJumps };
}

/** Alle eigenen Lieder in der gespeicherten Reihenfolge, gelesen. */
export function ownEntries(data: AppData): OwnEntry[] {
  return data.ownSongs.map((o) => {
    // alle Stimmen zusammen: oben steht die erste
    const voice = Math.max(0, data.songs[o.id]?.voice ?? 0);
    const e = cachedOwn(o, voice);
    // Der Eintrag kann nach dem Einlesen einer Sicherung ein anderes, gleich aussehendes Objekt sein
    return e.stored === o ? e : { ...e, stored: o };
  });
}

function cachedOwn(o: OwnSong, voice: number): OwnEntry {
  const k = cacheKey(o, voice);
  let e = cache.get(k);
  if (!e) {
    e = readOwn(o, voice);
    cache.set(k, e);
  }
  return e;
}

/** Alle Stimmen eines eigenen Lieds (gelesen; Stimmen, die sich nicht lesen lassen, fehlen). */
export function ownVoiceSongs(entry: OwnEntry): Song[] {
  const n = entry.tune?.voices.length ?? 0;
  const out: Song[] = [];
  for (let v = 0; v < Math.max(1, n); v++) {
    const s = cachedOwn(entry.stored, v).song;
    if (s) out.push(s);
  }
  return out;
}

/** Kopie des Lieds, deren Notenkennungen bei base beginnen (damit mehrere Stimmen in einem Notenbild eindeutig sind) */
export function withIdBase(song: Song, base: number): Song {
  const out = structuredClone(song);
  const seen = new Set<object>();
  const shift = (ev: { id: number; kind: string; syllable?: { extendTo: number | null } | null }) => {
    if (seen.has(ev)) return;
    seen.add(ev);
    ev.id += base;
    if (ev.syllable?.extendTo != null) ev.syllable.extendTo += base;
  };
  for (const b of out.bars) for (const ev of b.events) shift(ev as never);
  for (const n of out.notes) shift(n as never);
  return out;
}

/** Eigenes Lied zu einer Kennung */
export function ownEntryById(data: AppData, id: string): OwnEntry | undefined {
  return ownEntries(data).find((e) => e.stored.id === id);
}

// ---------------------------------------------------------------- Übernehmen und löschen

/** Kennung für ein neues eigenes Lied: "abc-" + Titel, eindeutig gegenüber Heft und eigenen Liedern. */
export function newOwnId(data: AppData, song: Song, taken: Set<string> = takenIds(data), format: OwnFormat = "abc"): string {
  const slug = song.id.replace(/^abc-/, "").slice(0, SLUG_MAX).replace(/-+$/, "") || "stueck";
  return uniqueId(`${format === "abc" ? "abc" : "xml"}-${slug}`, taken);
}

function takenIds(data: AppData): Set<string> {
  return new Set([...SONGS.map((s) => s.id), ...data.ownSongs.map((o) => o.id)]);
}

/** Merkmale, die sie beim Hinzufügen wählt */
export interface OwnMeta {
  /** geänderter Titel (leer: der aus der Datei) */
  title?: string;
  /** Grundtempo (Schläge pro Minute); fehlt: aus der Datei bzw. nach Taktart */
  bpm?: number;
  /** Fine / Da Capo von Hand */
  jumps?: JumpSetting;
  composer?: string;
  genres?: Genre[];
  moods?: Mood[];
}

/** Übernimmt gewählte Stücke (mit Oktavverschiebung und Merkmalen je Stück). Gibt die neuen Einträge zurück. */
export function addOwnSongs(data: AppData, picks: { item: ImportTune; shift: number; meta?: OwnMeta }[], now = Date.now()): OwnSong[] {
  const taken = takenIds(data);
  const added: OwnSong[] = [];
  for (const { item, shift, meta } of picks) {
    const id = newOwnId(data, item.tune.song, taken, item.format);
    taken.add(id);
    const o: OwnSong = {
      id,
      title: (meta?.title ?? "").trim() || item.tune.title,
      format: item.format,
      source: item.source,
      number: item.tune.number,
      index: item.index,
      shift,
      added: now,
      composer: (meta?.composer ?? "").trim(),
      genres: meta?.genres ?? [],
      moods: meta?.moods ?? [],
    };
    if (meta?.bpm) o.bpm = meta.bpm;
    if (meta?.jumps) {
      if (meta.jumps.fine != null) o.fine = meta.jumps.fine;
      o.dc = meta.jumps.dc;
    }
    data.ownSongs.push(o);
    added.push(o);
  }
  return added;
}

/** Löscht ein eigenes Lied samt gemerktem Tempo, Favorit und Eintrag unter „zuletzt gespielt“. */
export function removeOwnSong(data: AppData, id: string): boolean {
  const i = data.ownSongs.findIndex((o) => o.id === id);
  if (i < 0) return false;
  data.ownSongs.splice(i, 1);
  delete data.songs[id];
  data.recent = data.recent.filter((x) => x !== id);
  return true;
}

/** Ungefährer Platzbedarf der eigenen Lieder im Speicher (Zeichen) */
export function ownSize(data: AppData): number {
  return data.ownSongs.reduce((n, o) => n + o.source.length + 160, 0);
}

/** Titel schon im Liederbuch (Heft oder eigene Lieder)? Vergleich ohne Groß/Klein, Akzente und Satzzeichen. */
export function titleTaken(data: AppData, title: string, exceptId?: string): boolean {
  const key = (t: string) =>
    t
      .toLowerCase()
      .replace(/ß/g, "ss")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "");
  const k = key(title);
  if (!k) return false;
  return SONGS.some((s) => key(s.title) === k) || ownEntries(data).some((e) => e.stored.id !== exceptId && key(e.song?.title ?? e.stored.title) === k);
}
