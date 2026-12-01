// MusicXML einlesen (.musicxml, .xml und gepackt .mxl), z. B. aus MuseScore oder einer Notenerkennungs-App
// wie Andromr. Die Datei wird in ABC übersetzt und dann vom ABC-Leser (./abc.ts) gelesen: So gelten für
// beide Formate dieselben Regeln für Notensatz, Vorzeichen, Wiederholungen, Liedtext und Vorspielen.
//
// Gelesen wird die erste Stimme (Part) und darin die erste Stimme der ersten Notenzeile – also die Melodie.
// Übernommen werden: Titel, Komponist, Tonart, Taktart (auch Wechsel), Tempo, Noten und Pausen samt
// Vorzeichen, Punktierung, Triolen, Halte- und Bindebögen, Atemzeichen, Wiederholungen mit Klammern,
// Zeilenumbrüche und Liedtext (erste Strophe unter den Noten, weitere als Strophen darunter).
// Weggelassen (und gemeldet): Vorschläge, Akkordtöne unter dem obersten Ton, weitere Stimmen und Parts.

import { child, kids, parseXml, text, XmlError, type XmlEl } from "./xml";

export interface XmlConversion {
  /** ABC-Text des Stücks */
  abc: string;
  title: string;
  composer: string;
  /** Weggelassenes, z. B. "Vorschläge (3)" */
  omitted: string[];
}

export class MusicXmlError extends Error {}

const STEPS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const SHARP_ORDER = ["F", "C", "G", "D", "A", "E", "B"];
const MAJOR = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"];
const MINOR = ["Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#", "G#", "D#", "A#"];
/** Kirchentonarten: Abstand des Grundtons zur Dur-Tonart mit derselben Vorzeichnung (Stufen im Quintenzirkel) */
const MODE_SHIFT: Record<string, [number, string]> = {
  dorian: [2, "dor"],
  phrygian: [4, "phr"],
  lydian: [-1, "lyd"],
  mixolydian: [1, "mix"],
  locrian: [5, "loc"],
};

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));

/** Länge in Vierteln als Bruch n/d → ABC-Längenangabe bei L:1/4 */
function lenStr(n: number, d: number): string {
  const g = gcd(n, d) || 1;
  n /= g;
  d /= g;
  if (n === d) return "";
  if (d === 1) return String(n);
  if (n === 1) return d === 2 ? "/" : `/${d}`;
  return `${n}/${d}`;
}

function keyField(fifths: number, mode: string): string {
  const f = Math.max(-7, Math.min(7, Math.round(fifths)));
  if (mode === "minor" || mode === "aeolian") return `${MINOR[f + 7]}m`;
  const sh = MODE_SHIFT[mode];
  if (sh) {
    const idx = f + 7 + sh[0];
    const names = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#", "G#", "D#", "A#", "E#", "B#"];
    const name = idx >= 0 && idx < names.length ? names[idx] : null;
    if (name) return `${name}${sh[1]}`;
  }
  return MAJOR[f + 7];
}

function keyAlters(fifths: number): Record<string, number> {
  const out: Record<string, number> = {};
  const f = Math.max(-7, Math.min(7, Math.round(fifths)));
  if (f > 0) for (const s of SHARP_ORDER.slice(0, f)) out[s] = 1;
  if (f < 0) for (const s of [...SHARP_ORDER].reverse().slice(0, -f)) out[s] = -1;
  return out;
}

/** Tonhöhe als ABC-Note (ohne Vorzeichen): Oktave 4 = C…B, 5 = c…b, 6 = c'…, 3 = C,… */
function abcPitch(step: string, octave: number): string {
  if (octave >= 5) return step.toLowerCase() + "'".repeat(octave - 5);
  return step + ",".repeat(Math.max(0, 4 - octave));
}

/** Text für w:-Zeilen: Leerzeichen und Sonderzeichen der ABC-Silbentrennung entschärfen */
function lyricText(s: string): string {
  return s.replace(/[\s~]+/g, "~").replace(/[-_*|\\]/g, "").trim() || "~";
}

/** Text für Kopffelder */
const headText = (s: string) => s.replace(/\s+/g, " ").replace(/%/g, "").trim();

interface Ev {
  rest: boolean;
  step: string;
  octave: number;
  alter: number;
  /** geschriebene Länge in Vierteln als Bruch */
  n: number;
  d: number;
  tieStart: boolean;
  slurStart: number;
  slurStop: number;
  /** Triole beginnt hier: (p:q:r */
  tuplet: { p: number; q: number; r: number } | null;
  inTuplet: boolean;
  breath: boolean;
  /** Silbe je Strophe */
  lyrics: Map<number, { text: string; hyphenAfter: boolean; extend: boolean }>;
}

interface Measure {
  events: Ev[];
  /** Felder vor dem Takt, z. B. [M:3/4] */
  inline: string[];
  /** neue Vorzeichnung ab diesem Takt (Zahl der Kreuze bzw. −Be) */
  keyFifths: number | null;
  repeatStart: boolean;
  repeatEnd: boolean;
  /** Klammer beginnt: "1" oder "1,2" */
  endingStart: string | null;
  style: string;
  newLine: boolean;
}

/** MusicXML-Text (score-partwise) → ABC. Wirft MusicXmlError mit verständlicher Meldung. */
export function musicXmlToAbc(src: string): XmlConversion {
  let doc: XmlEl;
  try {
    doc = parseXml(src);
  } catch (e) {
    throw new MusicXmlError(`Die Datei ist kein lesbares XML (${e instanceof XmlError ? e.message : "Fehler"}).`);
  }
  if (doc.name === "score-timewise") throw new MusicXmlError("Diese MusicXML-Form (score-timewise) wird nicht unterstützt. Bitte als „partwise“ speichern.");
  if (doc.name !== "score-partwise") throw new MusicXmlError("Das ist keine MusicXML-Datei.");

  const omitted = new Map<string, number>();
  const omit = (what: string, k = 1) => omitted.set(what, (omitted.get(what) ?? 0) + k);

  const parts = kids(doc, "part");
  if (!parts.length) throw new MusicXmlError("Die Datei enthält keine Noten.");
  if (parts.length > 1) omit("weitere Stimmen", parts.length - 1);
  const part = parts[0];

  // Titel, Komponist, Texter
  let title = text(doc, "work", "work-title") || text(doc, "movement-title") || "";
  let composer = "";
  let lyricist = "";
  for (const c of kids(child(doc, "identification"), "creator")) {
    if (c.attrs.type === "composer" && !composer) composer = c.text.trim();
    if ((c.attrs.type === "lyricist" || c.attrs.type === "poet") && !lyricist) lyricist = c.text.trim();
  }
  for (const cr of kids(doc, "credit")) {
    const type = text(cr, "credit-type");
    const words = kids(cr, "credit-words").map((w) => w.text.trim()).join(" ").trim();
    if (!words) continue;
    if (type === "title" && !title) title = words;
    if (type === "composer" && !composer) composer = words;
  }
  title = headText(title) || "Ohne Titel";
  composer = headText(composer);

  const measuresEl = kids(part, "measure");
  if (!measuresEl.length) throw new MusicXmlError("Die Datei enthält keine Takte.");

  // Stimme der Melodie: die erste Stimme der ersten Notenzeile
  let voice: string | null = null;
  for (const m of measuresEl) {
    for (const n of kids(m, "note")) {
      if (child(n, "grace") || child(n, "cue")) continue;
      if ((text(n, "staff") ?? "1") !== "1") continue;
      voice = text(n, "voice") ?? "1";
      break;
    }
    if (voice) break;
  }
  voice ??= "1";

  let divisions = 1;
  let fifths = 0;
  let mode = "major";
  let time: string | null = null;
  let firstTime: string | null = null;
  let tempo: { beat: string; bpm: number } | null = null;
  let firstKey: string | null = null;
  let otherVoices = 0;
  let otherStaffs = false;
  const measures: Measure[] = [];
  let openTuplet: { left: number } | null = null;

  measuresEl.forEach((mEl, mi) => {
    const m: Measure = { events: [], inline: [], keyFifths: null, repeatStart: false, repeatEnd: false, endingStart: null, style: "regular", newLine: false };
    const pr = child(mEl, "print");
    if (mi > 0 && pr && (pr.attrs["new-system"] === "yes" || pr.attrs["new-page"] === "yes")) m.newLine = true;
    for (const b of kids(mEl, "barline")) {
      const loc = b.attrs.location ?? "right";
      const rep = child(b, "repeat");
      const end = child(b, "ending");
      if (loc === "left") {
        if (rep?.attrs.direction === "forward") m.repeatStart = true;
        if (end && end.attrs.type === "start") m.endingStart = (end.attrs.number ?? "1").replace(/\s+/g, "").replace(/[^0-9,-]/g, "") || "1";
      } else {
        if (rep?.attrs.direction === "backward") m.repeatEnd = true;
        const st = text(b, "bar-style");
        if (st) m.style = st;
      }
    }
    for (const el of mEl.children) {
      if (el.name === "attributes") {
        const dv = Number(text(el, "divisions"));
        if (dv > 0) divisions = dv;
        const k = child(el, "key");
        if (k && text(k, "fifths") != null) {
          const f = Number(text(k, "fifths"));
          const md = text(k, "mode") ?? "major";
          const field = keyField(f, md);
          if (firstKey === null) firstKey = field;
          else if (f !== fifths || md !== mode) {
            m.inline.push(`K:${field}`);
            m.keyFifths = f;
          }
          fifths = f;
          mode = md;
        }
        const t = child(el, "time");
        if (t) {
          const beats = text(t, "beats");
          const type = text(t, "beat-type");
          let field: string | null = null;
          if (child(t, "senza-misura")) field = "none";
          else if (beats && type && /^[\d+]+$/.test(beats)) field = `${beats.split("+").reduce((s, x) => s + Number(x), 0)}/${type}`;
          if (field) {
            if (time === null) firstTime = field;
            else if (field !== time) m.inline.push(`M:${field}`);
            time = field;
          }
        }
        if (child(el, "staves") && Number(text(el, "staves")) > 1) otherStaffs = true;
      } else if (el.name === "direction" || el.name === "sound") {
        const snd = el.name === "sound" ? el : child(el, "sound");
        const mt = el.name === "direction" ? child(child(el, "direction-type"), "metronome") : undefined;
        if (!tempo && mt) {
          const unit = text(mt, "beat-unit");
          const bpm = Number(text(mt, "per-minute"));
          const base: Record<string, string> = { whole: "1/1", half: "1/2", quarter: "1/4", eighth: "1/8", "16th": "1/16" };
          if (unit && base[unit] && bpm > 0) {
            let beat = base[unit];
            if (child(mt, "beat-unit-dot")) {
              const [a, b] = beat.split("/").map(Number);
              beat = `${a * 3}/${b * 2}`;
            }
            tempo = { beat, bpm: Math.round(bpm) };
          }
        }
        if (!tempo && snd?.attrs.tempo && Number(snd.attrs.tempo) > 0) tempo = { beat: "1/4", bpm: Math.round(Number(snd.attrs.tempo)) };
      } else if (el.name === "forward") {
        const v = text(el, "voice");
        const st = text(el, "staff") ?? "1";
        if ((v ?? voice) === voice && st === "1") {
          const dur = Number(text(el, "duration"));
          if (dur > 0) m.events.push(restEv(dur, divisions));
        }
      } else if (el.name === "note") {
        if (child(el, "grace")) {
          omit("Vorschläge");
          continue;
        }
        if (child(el, "cue")) continue;
        const st = text(el, "staff") ?? "1";
        const v = text(el, "voice") ?? "1";
        if (st !== "1") continue;
        if (v !== voice) {
          if (!child(el, "chord")) otherVoices++;
          continue;
        }
        const isChord = !!child(el, "chord");
        const p = child(el, "pitch");
        const prev = m.events[m.events.length - 1];
        if (isChord) {
          omit("Akkordtöne");
          // obersten Ton behalten
          if (p && prev && !prev.rest) {
            const step = text(p, "step")!;
            const oct = Number(text(p, "octave"));
            const alt = Math.round(Number(text(p, "alter") ?? 0));
            const mid = (o: number, s: string, a: number) => o * 12 + [0, 2, 4, 5, 7, 9, 11][STEPS.indexOf(s as (typeof STEPS)[number])] + a;
            if (mid(oct, step, alt) > mid(prev.octave, prev.step, prev.alter)) {
              prev.step = step;
              prev.octave = oct;
              prev.alter = alt;
            }
          }
          continue;
        }
        const dur = Number(text(el, "duration"));
        if (!(dur > 0)) continue;
        const tm = child(el, "time-modification");
        const actual = tm ? Number(text(tm, "actual-notes")) : 0;
        const normal = tm ? Number(text(tm, "normal-notes")) : 0;
        let n = dur;
        let d = divisions;
        let tuplet: Ev["tuplet"] = null;
        let inTuplet = false;
        if (actual > 1 && normal > 0) {
          // geschriebene Länge = tatsächliche × actual / normal
          n = dur * actual;
          d = divisions * normal;
          inTuplet = true;
          if (!openTuplet) {
            const notations = kids(el, "notations");
            const startEl = notations.flatMap((x) => kids(x, "tuplet")).find((t) => t.attrs.type === "start");
            // Länge der Gruppe: bis zum tuplet type="stop", sonst actual Noten
            let count = actual;
            if (startEl) {
              count = 0;
              const sibs = mEl.children.filter((c) => c.name === "note" && !child(c, "chord") && !child(c, "grace") && (text(c, "voice") ?? "1") === voice && (text(c, "staff") ?? "1") === "1");
              const at = sibs.indexOf(el);
              for (let k = at; k < sibs.length; k++) {
                count++;
                if (kids(sibs[k], "notations").some((x) => kids(x, "tuplet").some((t) => t.attrs.type === "stop"))) break;
              }
            }
            tuplet = { p: actual, q: normal, r: Math.max(1, count) };
            openTuplet = { left: tuplet.r };
          }
          if (openTuplet && --openTuplet.left <= 0) openTuplet = null;
        }
        const nots = kids(el, "notations");
        const tieStart = kids(el, "tie").some((t) => t.attrs.type === "start") || nots.some((x) => kids(x, "tied").some((t) => t.attrs.type === "start"));
        const slurs = nots.flatMap((x) => kids(x, "slur"));
        const ev: Ev = {
          rest: !p,
          step: p ? text(p, "step")! : "C",
          octave: p ? Number(text(p, "octave")) : 4,
          alter: p ? Math.round(Number(text(p, "alter") ?? 0)) : 0,
          n,
          d,
          tieStart: !!p && tieStart,
          slurStart: p ? slurs.filter((s) => s.attrs.type === "start").length : 0,
          slurStop: p ? slurs.filter((s) => s.attrs.type === "stop").length : 0,
          tuplet,
          inTuplet,
          breath: nots.some((x) => kids(x, "articulations").some((a) => !!child(a, "breath-mark"))),
          lyrics: new Map(),
        };
        if (p) {
          for (const ly of kids(el, "lyric")) {
            const num = Number(ly.attrs.number ?? 1) || 1;
            const txt = kids(ly, "text").map((t) => t.text).join("");
            const syl = text(ly, "syllabic") ?? "single";
            if (!txt.trim() && !child(ly, "extend")) continue;
            ev.lyrics.set(num, { text: txt, hyphenAfter: syl === "begin" || syl === "middle", extend: !!child(ly, "extend") });
          }
        }
        if (p && (!STEPS.includes(ev.step as (typeof STEPS)[number]) || !Number.isFinite(ev.octave))) throw new MusicXmlError(`Takt ${mi + 1}: Note ohne gültige Tonhöhe.`);
        m.events.push(ev);
      }
    }
    measures.push(m);
  });
  if (otherVoices) omit("weitere Stimmen", 0);
  if (otherStaffs) omit("weitere Notenzeilen", 0);
  if (!measures.some((m) => m.events.some((e) => !e.rest))) throw new MusicXmlError("In der ersten Stimme stehen keine Noten.");

  // ---------------------------------------------------------- ABC schreiben
  const verses = new Set<number>();
  for (const m of measures) for (const e of m.events) for (const k of e.lyrics.keys()) verses.add(k);
  const verseList = [...verses].sort((a, b) => a - b);

  const lines: string[] = [];
  let line = "";
  /** Silben je Strophe für die aktuelle Zeile */
  let words: string[][] = verseList.map(() => []);
  const extending = new Map<number, boolean>();
  const flush = () => {
    if (!line.trim()) return;
    lines.push(line.trim());
    // Alle Strophen oder keine: Der ABC-Leser zählt die w:-Zeilen unter einer Notenzeile als 1., 2. … Strophe
    if (words.some((ws) => ws.some((w) => w !== "*" && w !== "_"))) for (const ws of words) lines.push(`w:${ws.join(" ")}`);
    line = "";
    words = verseList.map(() => []);
  };

  // Tonart am Anfang: erste gefundene
  const startFifths = (() => {
    for (const mEl of measuresEl) for (const a of kids(mEl, "attributes")) if (text(a, "key", "fifths") != null) return Number(text(a, "key", "fifths"));
    return 0;
  })();
  let curKey = keyAlters(startFifths);
  let lastBar = "";
  const BAR_PER_LINE = 4;
  let barsInLine = 0;

  measures.forEach((m, mi) => {
    if ((m.newLine || barsInLine >= BAR_PER_LINE * 2) && !m.endingStart) {
      // Zeilenwechsel nur, wo die Datei einen hat (sonst nach 8 Takten, damit Zeilen lesbar bleiben)
      flush();
      barsInLine = 0;
    }
    // Taktstrich vor dem Takt (Wiederholungsbeginn), Klammer
    if (m.repeatStart) {
      if (mi === 0 || !lastBar) line += "|: ";
      else {
        // vorigen Strich zum Wiederholungsbeginn machen
        const trimmed = line.trimEnd();
        if (trimmed.endsWith(":|")) line = trimmed.slice(0, -2) + ":: ";
        else if (trimmed.endsWith("|]") || trimmed.endsWith("||")) line = trimmed + " |: ";
        else if (trimmed.endsWith("|")) line = trimmed.slice(0, -1) + "|: ";
        else line += "|: ";
      }
    }
    if (m.endingStart) line = line.trimEnd() + `[${m.endingStart} `;
    for (const f of m.inline) line += `[${f}] `;
    if (m.keyFifths !== null) curKey = keyAlters(m.keyFifths);
    const barAcc = new Map<string, number>();
    for (const e of m.events) {
      let tok = "";
      if (e.tuplet) tok += `(${e.tuplet.p}:${e.tuplet.q}:${e.tuplet.r}`;
      tok += "(".repeat(e.slurStart);
      if (e.rest) tok += "z";
      else {
        const key = `${e.step}${e.octave}`;
        const cur = barAcc.get(key) ?? curKey[e.step] ?? 0;
        if (e.alter !== cur) {
          tok += e.alter === 0 ? "=" : e.alter > 0 ? "^".repeat(Math.min(2, e.alter)) : "_".repeat(Math.min(2, -e.alter));
          barAcc.set(key, e.alter);
        }
        tok += abcPitch(e.step, e.octave);
      }
      tok += lenStr(e.n, e.d);
      if (e.tieStart) tok += "-";
      tok += ")".repeat(e.slurStop);
      if (e.breath) tok += "!breath!";
      line += tok + " ";
      if (!e.rest) {
        verseList.forEach((v, k) => {
          const l = e.lyrics.get(v);
          if (l) {
            words[k].push(lyricText(l.text) + (l.hyphenAfter ? "-" : ""));
            extending.set(v, l.extend);
          } else words[k].push(extending.get(v) ? "_" : "*");
        });
      }
    }
    // Strich am Taktende
    let bar = "|";
    if (m.repeatEnd) bar = ":|";
    else if (m.style === "light-heavy" || m.style === "heavy") bar = "|]";
    else if (m.style === "light-light") bar = "||";
    if (mi === measures.length - 1 && bar === "|") bar = "|]";
    line += bar + " ";
    lastBar = bar;
    barsInLine++;
  });
  flush();

  const head = ["X:1", `T:${title}`];
  if (composer) head.push(`C:${composer}`);
  if (lyricist) head.push(`C:Text: ${headText(lyricist)}`);
  head.push(`M:${firstTime ?? "4/4"}`, "L:1/4");
  const q = tempo as { beat: string; bpm: number } | null;
  if (q) head.push(`Q:${q.beat}=${q.bpm}`);
  head.push(`K:${firstKey ?? "C"}`);
  const omittedList = [...omitted.entries()].map(([w, k]) => (k > 1 ? `${w} (${k})` : w));
  return { abc: [...head, ...lines].join("\n") + "\n", title, composer, omitted: omittedList };
}

function restEv(dur: number, divisions: number): Ev {
  return { rest: true, step: "C", octave: 4, alter: 0, n: dur, d: divisions, tieStart: false, slurStart: 0, slurStop: 0, tuplet: null, inTuplet: false, breath: false, lyrics: new Map() };
}
