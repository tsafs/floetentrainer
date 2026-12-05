// MusicXML einlesen (.musicxml, .xml und gepackt .mxl), z. B. aus MuseScore oder einer Notenerkennungs-App
// wie Andromr. Die Datei wird in ABC übersetzt und dann vom ABC-Leser (./abc.ts) gelesen: So gelten für
// beide Formate dieselben Regeln für Notensatz, Vorzeichen, Wiederholungen, Liedtext und Vorspielen.
//
// Jede Stimme wird eine ABC-Stimme (V:1, V:2 …): alle Parts, darin je Notenzeile jede Stimme mit Noten, in
// dieser Reihenfolge. Die erste ist die Melodie; die übrigen lassen sich auf der Liedseite wählen (z. B. die
// zweite Flöte eines Duetts). Fehlt eine Stimme in einem Takt oder ist sie dort kürzer, füllen Pausen auf.
// Übernommen werden: Titel, Komponist, Tonart, Taktart (auch Wechsel), Tempo, Noten und Pausen samt
// Vorzeichen, Punktierung, Triolen, Halte- und Bindebögen, Atemzeichen, Wiederholungen mit Klammern,
// Segno, Fine, Da Capo und Dal Segno (als Zeichen oder Text „Fine“, „D.C. al Fine“ …),
// Zeilenumbrüche und Liedtext (erste Strophe unter den Noten, weitere als Strophen darunter).
// Weggelassen (und gemeldet): Vorschläge, Akkordtöne unter dem obersten Ton, Coda-Sprünge.

import { markOfText } from "./abc";
import { child, kids, parseXml, text, XmlError, type XmlEl } from "./xml";

export interface XmlConversion {
  /** ABC-Text des Stücks */
  abc: string;
  title: string;
  composer: string;
  /** Weggelassenes, z. B. "Vorschläge (3)" */
  omitted: string[];
  /** Namen der Stimmen (eine je V: im ABC), mindestens eine */
  voices: string[];
  /** Takte (0-basiert), in denen die erste Stimme eine Fermate hat – Hinweis auf ein mögliches „Fine“ */
  fermatas: number[];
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
  /** Länge der Stimme in diesem Takt (Viertel) */
  len: number;
}

/** Sprungzeichen eines Takts */
interface Marks {
  segno: boolean;
  fine: boolean;
  jump: "dc" | "ds" | null;
}

/** Eine Stimme: Part, Notenzeile, Stimme im Sinne von MusicXML */
interface VoiceRef {
  part: number;
  staff: string;
  voice: string;
  /** erste Stelle (Takt, Element) zum Sortieren */
  at: number;
}

const MAX_VOICES = 8;
const EPS = 1e-6;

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

  const partMeasures = parts.map((p) => kids(p, "measure"));
  if (!partMeasures[0].length) throw new MusicXmlError("Die Datei enthält keine Takte.");
  const nMeasures = Math.max(...partMeasures.map((m) => m.length));

  // ---------------------------------------------------------- Stimmen finden
  const found = new Map<string, VoiceRef>();
  partMeasures.forEach((ms, pi) =>
    ms.forEach((m, mi) =>
      m.children.forEach((n, ni) => {
        if (n.name !== "note" || child(n, "grace") || child(n, "cue") || child(n, "chord") || !child(n, "pitch")) return;
        const staff = text(n, "staff") ?? "1";
        const voice = text(n, "voice") ?? "1";
        const k = `${pi}|${staff}|${voice}`;
        if (!found.has(k)) found.set(k, { part: pi, staff, voice, at: mi * 10000 + ni });
      }),
    ),
  );
  const refs = [...found.values()].sort((a, b) => a.part - b.part || Number(a.staff) - Number(b.staff) || a.at - b.at);
  // Die Melodie: wie bisher die erste Stimme der ersten Notenzeile des ersten Parts, sonst die erste gefundene
  if (!refs.length) throw new MusicXmlError("In der ersten Stimme stehen keine Noten.");
  if (refs.length > MAX_VOICES) omit("weitere Stimmen", refs.length - MAX_VOICES);
  const voices = refs.slice(0, MAX_VOICES);

  // ---------------------------------------------------------- Sprungzeichen je Takt (aus allen Parts)
  const marks: Marks[] = Array.from({ length: nMeasures }, () => ({ segno: false, fine: false, jump: null }));
  const setMark = (mi: number, kind: "segno" | "fine" | "dc" | "ds") => {
    const m = marks[mi];
    if (kind === "segno") m.segno = true;
    else if (kind === "fine") m.fine = true;
    else m.jump ??= kind;
  };
  let codas = 0;
  partMeasures.forEach((ms) =>
    ms.forEach((mEl, mi) => {
      const sounds: XmlEl[] = [];
      for (const el of mEl.children) {
        if (el.name === "sound") sounds.push(el);
        if (el.name === "barline") {
          if (child(el, "segno")) setMark(mi, "segno");
          if (child(el, "coda")) codas++;
          sounds.push(...kids(el, "sound"));
        }
        if (el.name !== "direction") continue;
        sounds.push(...kids(el, "sound"));
        for (const dt of kids(el, "direction-type")) {
          if (child(dt, "segno")) setMark(mi, "segno");
          if (child(dt, "coda")) codas++;
          for (const w of kids(dt, "words")) {
            const mk = markOfText(w.text);
            if (mk) setMark(mi, mk);
            else if (/coda/i.test(w.text)) codas++;
          }
        }
      }
      for (const s of sounds) {
        if (s.attrs.fine && s.attrs.fine !== "no") setMark(mi, "fine");
        if (s.attrs.dacapo === "yes") setMark(mi, "dc");
        if (s.attrs.dalsegno) setMark(mi, "ds");
        if (s.attrs.segno) setMark(mi, "segno");
        if (s.attrs.tocoda || s.attrs.coda) codas++;
      }
    }),
  );
  if (codas) omit("Coda-Sprünge");
  // Sprünge gelten am Taktende: steht „D.C.“ mit dem Segno zusammen, gehört das Segno an den Anfang

  // ---------------------------------------------------------- eine Stimme lesen
  let tempo: { beat: string; bpm: number } | null = null;
  let firstTime: string | null = null;

  const readVoice = (ref: VoiceRef) => {
    const measuresEl = partMeasures[ref.part];
    const isMine = (n: XmlEl) => (text(n, "staff") ?? "1") === ref.staff && (text(n, "voice") ?? "1") === ref.voice;
    let divisions = 1;
    let fifths = 0;
    let mode = "major";
    let time: string | null = null;
    let vFirstTime: string | null = null;
    let firstKey: string | null = null;
    let startFifths: number | null = null;
    const measures: Measure[] = [];
    const fermatas: number[] = [];
    let openTuplet: { left: number } | null = null;

    measuresEl.forEach((mEl, mi) => {
      const m: Measure = { events: [], inline: [], keyFifths: null, repeatStart: false, repeatEnd: false, endingStart: null, style: "regular", newLine: false, len: 0 };
      const pr = child(mEl, "print");
      if (mi > 0 && pr && (pr.attrs["new-system"] === "yes" || pr.attrs["new-page"] === "yes")) m.newLine = true;
      for (const b of kids(mEl, "barline")) {
        const loc = b.attrs.location ?? "right";
        const rep = child(b, "repeat");
        const end = child(b, "ending");
        // Wiederholungsbeginn gehört immer an den Taktanfang (Notenerkennung setzt ihn manchmal nach rechts)
        if (rep?.attrs.direction === "forward") m.repeatStart = true;
        if (loc === "left") {
          if (end && end.attrs.type === "start") m.endingStart = (end.attrs.number ?? "1").replace(/\s+/g, "").replace(/[^0-9,-]/g, "") || "1";
        } else {
          if (rep?.attrs.direction === "backward") m.repeatEnd = true;
          const st = text(b, "bar-style");
          if (st) m.style = st;
        }
      }
      const add = (ev: Ev) => {
        m.events.push(ev);
        m.len += ev.n / ev.d;
      };
      for (const el of mEl.children) {
        if (el.name === "attributes") {
          const dv = Number(text(el, "divisions"));
          if (dv > 0) divisions = dv;
          const k = child(el, "key");
          if (k && text(k, "fifths") != null) {
            const f = Number(text(k, "fifths"));
            const md = text(k, "mode") ?? "major";
            const field = keyField(f, md);
            if (firstKey === null) {
              firstKey = field;
              startFifths = f;
            } else if (f !== fifths || md !== mode) {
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
              if (time === null) vFirstTime = field;
              else if (field !== time) m.inline.push(`M:${field}`);
              time = field;
            }
          }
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
          if ((text(el, "voice") ?? ref.voice) === ref.voice && (text(el, "staff") ?? "1") === ref.staff) {
            const dur = Number(text(el, "duration"));
            if (dur > 0) add(restEv(dur, divisions));
          }
        } else if (el.name === "note") {
          if (child(el, "cue") || !isMine(el)) continue;
          if (child(el, "grace")) {
            omit("Vorschläge");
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
                const sibs = mEl.children.filter((c) => c.name === "note" && !child(c, "chord") && !child(c, "grace") && isMine(c));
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
          if (nots.some((x) => !!child(x, "fermata")) && !fermatas.includes(mi)) fermatas.push(mi);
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
          // Eine Note in einer Triole zählt mit ihrer tatsächlichen Dauer
          m.events.push(ev);
          m.len += dur / divisions;
        }
      }
      measures.push(m);
    });
    firstTime ??= vFirstTime;
    return { measures, firstKey, startFifths: startFifths ?? 0, firstTime: vFirstTime, fermatas };
  };

  const read = voices.map(readVoice);

  // Takte auffüllen: fehlt eine Stimme in einem Takt oder ist sie kürzer als die längste, folgen Pausen
  for (let mi = 0; mi < nMeasures; mi++) {
    const full = Math.max(0, ...read.map((r) => r.measures[mi]?.len ?? 0));
    for (const r of read) {
      const m = r.measures[mi];
      if (!m) continue;
      const gap = full - m.len;
      if (gap > EPS) {
        // als Bruch mit kleinem Nenner (Viertel × 48 deckt Triolen und Sechzehntel ab)
        m.events.push(restEv(Math.round(gap * 48), 48));
        m.len = full;
      }
    }
  }

  // ---------------------------------------------------------- ABC schreiben
  const writeVoice = (measures: Measure[], startFifths: number): string[] => {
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
      const mk = marks[mi];
      if (mk?.segno) line += "!segno! ";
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
      if (mk?.fine) line += "!fine! ";
      if (mk?.jump) line += mk.jump === "dc" ? "!D.C.! " : "!D.S.! ";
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
    return lines;
  };

  const key0 = read[0].firstKey;
  const head = ["X:1", `T:${title}`];
  if (composer) head.push(`C:${composer}`);
  if (lyricist) head.push(`C:Text: ${headText(lyricist)}`);
  head.push(`M:${firstTime ?? "4/4"}`, "L:1/4");
  const q = tempo as { beat: string; bpm: number } | null;
  if (q) head.push(`Q:${q.beat}=${q.bpm}`);
  head.push(`K:${key0 ?? "C"}`);

  const names = voiceNames(voices, parts, doc);
  const body: string[] = [];
  read.forEach((r, k) => {
    const lines = writeVoice(r.measures, r.startFifths);
    if (voices.length > 1) {
      body.push(`V:${k + 1} name="${names[k].replace(/"/g, "'")}"`);
      // eigene Tonart (z. B. anderer Part): am Anfang der ersten Notenzeile dieser Stimme
      if (r.firstKey && r.firstKey !== key0 && lines.length) lines[0] = `[K:${r.firstKey}] ${lines[0]}`;
    }
    body.push(...lines);
  });
  const omittedList = [...omitted.entries()].map(([w, k]) => (k > 1 ? `${w} (${k})` : w));
  return { abc: [...head, ...body].join("\n") + "\n", title, composer, omitted: omittedList, voices: names, fermatas: read[0].fermatas };
}

/** Namen der Stimmen: Partname, wenn es mehrere Parts mit verschiedenen Namen gibt, sonst „1. Stimme“ … */
function voiceNames(voices: VoiceRef[], parts: XmlEl[], doc: XmlEl): string[] {
  const partName = (pi: number) => {
    const id = parts[pi].attrs.id;
    const sp = kids(child(doc, "part-list"), "score-part").find((x) => x.attrs.id === id);
    return headText(text(sp, "part-name") ?? "");
  };
  const byPart = new Map<number, number>();
  for (const v of voices) byPart.set(v.part, (byPart.get(v.part) ?? 0) + 1);
  const pnames = [...byPart.keys()].map(partName);
  const useParts = byPart.size > 1 && new Set(pnames).size === pnames.length && pnames.every(Boolean);
  const seen = new Map<number, number>();
  return voices.map((v, k) => {
    if (!useParts) return `${k + 1}. Stimme`;
    const n = (seen.get(v.part) ?? 0) + 1;
    seen.set(v.part, n);
    return byPart.get(v.part)! > 1 ? `${partName(v.part)} ${n}` : partName(v.part);
  });
}

function restEv(dur: number, divisions: number): Ev {
  return { rest: true, step: "C", octave: 4, alter: 0, n: dur, d: divisions, tieStart: false, slurStart: 0, slurStop: 0, tuplet: null, inTuplet: false, breath: false, lyrics: new Map() };
}
