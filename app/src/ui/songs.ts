// Liedseite (#/lied/<Kennung>): Noten lesen, vorspielen lassen und dazu üben (docs/app-liederbuch.md).
//
// - Klang: Melodie · nur Metronom · still. Die Markierung (klingende Note und ein mitlaufender Balken,
//   ./playhead.ts) läuft in jedem Fall im eingestellten Tempo mit, sodass sie selbst mitspielen kann.
// - Vor jedem Start wird ein Takt eingezählt – auch wenn sie einen Takt antippt (dann ab diesem Takt).
// - Mitlauf: Die aktuelle Zeile steht im oberen Drittel; vergangene Zeilen werden blass. Die Ansicht rückt
//   nur beim Zeilenwechsel weiter. Scrollt sie selbst, hält das Mitscrollen ein paar Sekunden still.
// - Stelle wiederholen: Schalter „Wiederholen“, dann Anfangs- und Endtakt antippen; die Stelle läuft in
//   Schleife. „Schneller werden“ hebt das Tempo je Durchgang um 5 % bis 100 %.
// - Griff: Tippen auf eine Note zeigt ihr Griffbild in einem schwebenden Fenster über den Noten.
// - Querformat: Lesemodus über das ganze Bild; statt der Leiste ein kleiner schwebender Start-/Stopp-Knopf.
// Wischen (Scrollen) tippt nichts an.

import { songPlayer, type PlayerPosition } from "../audio/song-player";
import { keepAwake } from "../audio/wake";
import { GLYPHS } from "../music/bravura";
import { fluteSvg } from "../music/flute";
import { GRIP_TIPS } from "../music/hints";
import { midiNameHtml, nameHtml } from "../music/names";
import { chartNoteByMidi } from "../music/notes";
import { heftComposer } from "../songs/catalog";
import { renderScore, type Score } from "../songs/engrave";
import { metricsFor, sameBars } from "../songs/layout";
import { songById } from "../songs/library";
import type { NoteEvent, Song } from "../songs/model";
import { ownEntryById, ownVoiceSongs, withIdBase } from "../songs/own";
import { baseTempo, clampPercent, secPerQuarter, TEMPO_MAX, TEMPO_MIN } from "../songs/tempo";
import { FLUTE_HIGH, FLUTE_LOW } from "../songs/range";
import { transposeSong, TRANSPOSE_MAX } from "../songs/transpose";
import { buildTimeline, fromBarTimeline, sectionTimeline, withVoices, type Timeline } from "../songs/timeline";
import { ALL_VOICES, isFav, isKnown, markRecent, toggleFav, toggleKnown, ZOOM_MAX, ZOOM_MIN, ZOOM_STEP, type Sound } from "../store/data";
import { esc, ICON_BACK, ICON_EDIT, ICON_KNOWN, ICON_TRASH, menuSlot, type View } from "./common";
import { setMenuActions, type MenuAction } from "./menu";
import { brokenSongPage, mountOwnBox } from "./own-songs";
import { extraSongById } from "./collections";
import { Playhead } from "./playhead";

/** so weit (px) darf sich der Finger bewegen, ohne dass es als Wischen gilt */
const TAP_SLOP = 10;
/** nach eigenem Scrollen so lange (ms) nicht mitscrollen */
const USER_SCROLL_PAUSE_MS = 4000;
/** Tempo: Schritt der Knöpfe − und + (Prozent des Grundtempos) */
export const TEMPO_STEP = 5;
/** Tempo steigern: Schritt je Durchgang und Ziel (Prozent des Grundtempos) */
export const RAMP_STEP = 5;
export const RAMP_TARGET = 100;
/** Lage der aktuellen Zeile: Anteil der sichtbaren Höhe über ihr */
const FOLLOW_AT = 0.28;
/** Querformat: Bedienknopf blendet sich so lange (ms) nach dem Start aus */
const FLOAT_HIDE_MS = 2500;

// ---------------------------------------------------------------- kleine Bausteine

/** Notenzeichen für die Tempoangabe (♩, ♩. , 𝅗𝅥, ♪) aus Bravura, als kleines Inline-SVG */
export function beatMarkSvg(beat: number): string {
  const half = beat >= 2 - 1e-6;
  const dotted = Math.abs(beat - 1.5) < 1e-6 || Math.abs(beat - 3) < 1e-6;
  const eighth = beat < 1 - 1e-6;
  const head = half ? GLYPHS.half : GLYPHS.black;
  const w = head.x1;
  const sx = w - 0.065;
  let s = `<path d="${head.d}"/>` + `<rect x="${sx - 0.12}" y="-3.3" width="0.12" height="3.12"/>`;
  let right = w + 0.25;
  if (eighth) {
    s += `<path d="${GLYPHS.flag8Up.d}" transform="translate(${sx - 0.06} -3.3)"/>`;
    right = w + 1.15;
  }
  if (dotted) {
    s += `<path d="${GLYPHS.dot.d}" transform="translate(${w + 0.35} -0.25)"/>`;
    right = Math.max(right, w + 0.95);
  }
  const name = half ? "Halbe" : eighth ? "Achtel" : dotted ? "punktierte Viertel" : "Viertel";
  return `<svg class="bm" viewBox="-0.1 -3.6 ${(right + 0.1).toFixed(2)} 4.3" role="img" aria-label="${name}">` + s + `</svg>`;
}

/** „♩ = 72“ */
function tempoMark(song: Song, percent: number): string {
  const b = baseTempo(song);
  return `${beatMarkSvg(b.beat)}<span class="eq"> = </span>${Math.round((b.bpm * percent) / 100)}`;
}

const ICON_PLAY = `<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><path d="M8.5 5.2v15.6L21 13z"/></svg>`;
const ICON_STOP = `<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="7" y="7" width="12" height="12" rx="1.6"/></svg>`;
const ICON_METRO = `<svg width="24" height="24" viewBox="0 0 26 26" aria-hidden="true"><path d="M9.6 3.6h6.8l4.2 18.4H5.4z" fill="none" stroke-width="1.5" stroke-linejoin="round"/><path d="M6.6 17.4h12.8" fill="none" stroke-width="1.3"/><path d="M13 17.4L18.6 6.4" fill="none" stroke-width="1.5" stroke-linecap="round"/><circle cx="17.2" cy="9.2" r="1.6"/></svg>`;
const ICON_NOTE = `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="8.6" cy="17.4" rx="3.6" ry="2.7" transform="rotate(-20 8.6 17.4)"/><path d="M11.8 16.4V4.2c2.4 1.6 5.2 2.4 6.2 5.6" fill="none" stroke-width="1.5" stroke-linecap="round"/></svg>`;
const ICON_MUTE = `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9h3.3L11 5.2v13.6L6.8 15H3.5z" fill="none" stroke-width="1.4" stroke-linejoin="round"/><path d="M15 9.5l5 5M20 9.5l-5 5" fill="none" stroke-width="1.4" stroke-linecap="round"/></svg>`;
const ICON_LOOP = `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5V11a4 4 0 0 1 4-4h9.5M15.6 4.2 18.5 7l-2.9 2.8M19 11.5V13a4 4 0 0 1-4 4H5.5M8.4 19.8 5.5 17l2.9-2.8" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICON_RAMP = `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18.5h16" fill="none" stroke-width="1.3" stroke-linecap="round"/><path d="M5 16l4.5-3.5 3.5 2 6-6.5M15 8h4v4" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICON_ZOOM_OUT = `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.6" cy="8.6" r="5.6" fill="none" stroke-width="1.4"/><path d="M12.8 12.8l4.4 4.4M6 8.6h5.2" fill="none" stroke-width="1.5" stroke-linecap="round"/></svg>`;
const ICON_ZOOM_IN = `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.6" cy="8.6" r="5.6" fill="none" stroke-width="1.4"/><path d="M12.8 12.8l4.4 4.4M6 8.6h5.2M8.6 6v5.2" fill="none" stroke-width="1.5" stroke-linecap="round"/></svg>`;
const ICON_STAR = `<svg class="star" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 2.6l2.55 5.36 5.86.74-4.3 4.05 1.1 5.8L11 15.73l-5.2 2.82 1.1-5.8-4.3-4.05 5.86-.74z" stroke-width="1.3" stroke-linejoin="round"/></svg>`;

const SOUND_OPTS: { v: Sound; label: string; icon: string }[] = [
  { v: "melody", label: "Melodie", icon: ICON_NOTE },
  { v: "click", label: "Metronom", icon: ICON_METRO },
  { v: "silent", label: "Still", icon: ICON_MUTE },
];

function stanzasHtml(song: Song): string {
  if (!song.stanzas.length) return "";
  const maxLen = Math.max(...song.stanzas.flat().map((l) => l.length));
  let cols = maxLen <= 30 ? 3 : maxLen <= 48 ? 2 : 1;
  if (song.stanzas.length === 1) cols = 1;
  if (song.stanzas.length === 2 && cols === 3) cols = 2;
  if (song.stanzaCols) cols = song.stanzaCols;
  const items = song.stanzas.map((lines, i) => `<div class="stz"><span class="stn">${i + 2}.</span>${lines.map(esc).join("<br>")}</div>`).join("");
  return `<section class="stanzas" style="--cols:${cols};--minw:${(maxLen * 0.43 + 1.6).toFixed(1)}em" aria-label="Weitere Strophen">${items}</section>`;
}

/** Inhalt des Griff-Fensters zu einer Note */
export function gripCardHtml(n: NoteEvent): string {
  const chart = chartNoteByMidi(n.pitch.midi);
  const name = nameHtml(n.pitch.id);
  if (!chart) {
    return `<div class="gtxt"><strong>${name}</strong><p>Diesen Ton hat die Grifftabelle nicht (Sopranflöte c¹–d³).</p></div>`;
  }
  const same = chart.id !== n.pitch.id ? `<p class="soft">Griff wie ${midiNameHtml(chart.midi)}</p>` : "";
  const tip = GRIP_TIPS[chart.id];
  return (
    `<div class="gfl">${fluteSvg(chart.fingering, `Griffbild ${chart.id}`)}</div>` +
    `<div class="gtxt"><strong>${name}</strong>${same}${tip ? `<p>${tip}</p>` : ""}<a href="#/ton/${chart.id}?von=griffe" class="glink">Mehr zum Ton</a></div>`
  );
}

/** Lage im Notenbild: Bereich (Takte) zum Wiederholen */
interface Section {
  from: number;
  to: number;
}

// ---------------------------------------------------------------- Tonart

/** Tonart-Feld offen (bleibt beim Neuzeichnen nach einem Wechsel offen) */
let keyPanelOpen = false;

/** „Umfang c¹–f²“ */
export function rangeText(song: Song): string {
  return `${midiNameHtml(song.range.low.midi)}–${midiNameHtml(song.range.high.midi)}`;
}

/** Hinweis unter der Tonart: Original, Verschiebung, Töne außerhalb der Flöte bzw. sehr hohe Töne */
export function keyHint(original: Song, song: Song, t: number): string {
  const parts: string[] = [];
  if (t) parts.push(`Original: ${esc(original.keyName)} · ${t > 0 ? "+" : "−"}${Math.abs(t)} Halbt${Math.abs(t) === 1 ? "on" : "öne"}`);
  else parts.push("Wie notiert.");
  const lo = song.range.low.midi;
  const hi = song.range.high.midi;
  if (lo < FLUTE_LOW || hi > FLUTE_HIGH) parts.push(`<span class="warn">Einige Töne liegen außerhalb der Flöte (c¹–d³).</span>`);
  else if (hi > 79) parts.push(`<span class="warn">Sehr hohe Töne bis ${midiNameHtml(hi)}.</span>`);
  return parts.join(" ");
}

// ---------------------------------------------------------------- Liedseite

/** Notenkennungen der zweiten, dritten … Stimme beginnen bei k · VOICE_IDS */
const VOICE_IDS = 100_000;

const ICON_VOICES = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 9h18M3 15h18M3 18h18" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>`;

/** Aufschrift des Stimmen-Knopfs */
function voiceLabel(voices: { name: string }[], v: number): string {
  if (v === ALL_VOICES) return voices.length === 2 ? "Beide Stimmen" : "Alle Stimmen";
  const name = voices[v]?.name ?? `${v + 1}. Stimme`;
  return name;
}

export const songView: View = (root, ctx) => {
  const id = decodeURIComponent(location.hash.replace(/^#\/?lied\/?/, "").split("?")[0]);
  // Übungen und Tonleitern öffnen sich wie Lieder (zurück zu ihrer Liste, ohne Favorit und „zuletzt gespielt“)
  const extra = extraSongById(id);
  const ownEntry = songById(id) || extra ? undefined : ownEntryById(ctx.data, id);
  const found = songById(id) ?? extra?.song ?? ownEntry?.song;
  if (ownEntry && !ownEntry.song) {
    brokenSongPage(root, ctx, ownEntry);
    return;
  }
  if (!found) {
    ctx.go("#/");
    return;
  }
  const original: Song = found;
  if (!extra) markRecent(ctx.data, original.id);
  ctx.save();
  // Tonart: je Lied gewählte Verschiebung in Halbtönen
  const transpose = ctx.data.songs[original.id]?.transpose ?? 0;
  const song: Song = transposeSong(original, transpose);

  // Mehrstimmige eigene Lieder (z. B. Duett): eine Stimme oder alle zusammen untereinander
  const voices = ownEntry?.tune?.voices ?? [];
  const allVoices = ownEntry ? ownVoiceSongs(ownEntry) : [];
  const canTogether = allVoices.length > 1 && allVoices.length === voices.length && sameBars(allVoices);
  const together = canTogether && ctx.data.songs[original.id]?.voice === ALL_VOICES;
  const voiceNow = together ? ALL_VOICES : (ownEntry?.tune?.voice ?? 0);
  /** die übrigen Stimmen unter der ersten (Kennungen der Noten je Stimme ab k · VOICE_IDS) */
  const others: Song[] = together ? allVoices.slice(1).map((s, k) => withIdBase(transposeSong(s, transpose), (k + 1) * VOICE_IDS)) : [];

  const noteById = new Map<number, NoteEvent>([song, ...others].flatMap((s) => s.notes.map((n) => [n.id, n] as const)));
  const full = withVoices(buildTimeline(song), others);
  const prefs = ctx.data.songs[song.id] ?? {};
  let percent = clampPercent(prefs.tempo ?? 100);
  let sound: Sound = ctx.data.settings.sound;
  let zoom = ctx.data.settings.zoom;
  const composer = ownEntry ? (song.composer ?? "") : heftComposer(song.id);

  root.innerHTML = `
<main class="screen songpage" data-song="${esc(song.id)}">
  <header class="topbar songhead">
    <a class="iconbtn" href="${extra?.back ?? "#/"}" aria-label="Zurück">${ICON_BACK}</a>
    <div class="ttl">
      <h1>${esc(song.title)}</h1>
      <p class="meta">${composer ? `<span class="cmp" title="${composer === "Volksweise" ? "Volksweise: überlieferte Melodie, Komponist unbekannt" : esc(composer)}">${esc(composer)}</span><span class="sep">·</span>` : ""}<span class="rest">${song.subtitle ? `${esc(song.subtitle)} · ` : ""}${esc(song.keyName)} · <span class="ts">${song.time.num}/${song.time.den}</span> · ${tempoMark(song, 100)}</span></p>
    </div>
    ${menuSlot()}
  </header>
  ${extra?.note ? `<p class="exnote" data-testid="exercise-note">${esc(extra.note)}</p>` : ""}
  <div class="scoretools">
    <button class="keybtn${transpose ? " moved" : ""}" data-act="key" aria-expanded="${keyPanelOpen}" aria-controls="keypanel" data-testid="key-btn"><span class="kl">Tonart</span> ${esc(song.keyName.replace(/ \(.*\)$/, ""))}</button>
    ${voices.length > 1 ? `<button class="keybtn voicebtn" data-act="voice" data-testid="voice-btn" aria-label="Stimme: ${esc(voiceLabel(voices, voiceNow))} (tippen zum Wechseln)">${ICON_VOICES}<span>${esc(voiceLabel(voices, voiceNow))}</span></button>` : ""}
    <div class="zoom" role="group" aria-label="Notengröße">
      <button class="iconbtn sm" data-act="smaller" aria-label="Noten kleiner" title="Noten kleiner">${ICON_ZOOM_OUT}</button>
      <button class="iconbtn sm" data-act="bigger" aria-label="Noten größer" title="Noten größer">${ICON_ZOOM_IN}</button>
    </div>
  </div>
  <div class="keypanel" id="keypanel" data-testid="key-panel"${keyPanelOpen ? "" : " hidden"}>
    <div class="krow">
      <button class="tstep" data-act="key-down" aria-label="Einen Halbton tiefer"${transpose <= -TRANSPOSE_MAX ? " disabled" : ""}>−</button>
      <output data-testid="key-out"><b>${esc(song.keyName)}</b><small>${rangeText(song)}</small></output>
      <button class="tstep" data-act="key-up" aria-label="Einen Halbton höher"${transpose >= TRANSPOSE_MAX ? " disabled" : ""}>+</button>
    </div>
    <div class="krow2">
      <button class="pilltog" data-act="oct-down"${transpose - 12 < -TRANSPOSE_MAX ? " disabled" : ""}>Oktave tiefer</button>
      <button class="pilltog" data-act="oct-up"${transpose + 12 > TRANSPOSE_MAX ? " disabled" : ""}>Oktave höher</button>
      <button class="pilltog" data-act="key-reset"${transpose ? "" : " disabled"}>Original</button>
    </div>
    <p class="khint" data-testid="key-hint">${keyHint(original, song, transpose)}</p>
  </div>
  <div class="scorebox" data-testid="score"></div>
  ${stanzasHtml(song)}
  ${!extra && song.credit ? `<p class="credit">${esc(song.credit)}</p>` : ""}
  ${ownEntry ? `<section class="ownbox" data-testid="own-info"></section>` : ""}
  <div class="gripcard" role="dialog" aria-label="Griff" data-testid="grip" hidden></div>
  <div class="player" role="region" aria-label="Bedienung">
    <div class="prow">
      <button class="playbtn" data-act="play" aria-label="Abspielen">${ICON_PLAY}</button>
      <div class="pinfo">
        <span class="pname" data-testid="note-name" aria-live="off"></span>
        <span class="pcount" data-testid="count" hidden></span>
        <span class="pstat" data-testid="status" aria-live="polite"></span>
      </div>
      <div class="tempo" role="group" aria-label="Tempo">
        <button class="tstep" data-act="slower" aria-label="Langsamer">−</button>
        <output data-testid="tempo" aria-live="polite"></output>
        <button class="tstep" data-act="faster" aria-label="Schneller">+</button>
      </div>
    </div>
    <div class="prow2">
      <div class="seg sound" role="group" aria-label="Klang">${SOUND_OPTS.map(
        (o) => `<button data-sound="${o.v}" aria-pressed="${sound === o.v}" title="${o.label}">${o.icon}<span>${o.label}</span></button>`,
      ).join("")}</div>
      <button class="tog" data-act="loop" aria-pressed="false" title="Wiederholen" aria-label="Wiederholen">${ICON_LOOP}</button>
      <button class="pilltog" data-act="ramp" aria-pressed="false" title="Bei jedem Durchgang 5 % schneller, bis 100 %" aria-label="Bei jedem Durchgang schneller werden" hidden>${ICON_RAMP}<span>schneller</span></button>
    </div>
  </div>
  <div class="floatctl" aria-label="Bedienung (Lesemodus)">
    <button class="playbtn fl" data-act="fplay" aria-label="Abspielen">${ICON_PLAY}</button>
  </div>
</main>`;
  const main = root.querySelector("main") as HTMLElement;
  const box = main.querySelector(".scorebox") as HTMLElement;
  const player = main.querySelector(".player") as HTMLElement;
  const pname = main.querySelector(".pname") as HTMLElement;
  const pcount = main.querySelector(".pcount") as HTMLElement;
  const pstat = main.querySelector(".pstat") as HTMLElement;
  const playBtn = main.querySelector('[data-act="play"]') as HTMLButtonElement;
  const fplayBtn = main.querySelector('[data-act="fplay"]') as HTMLButtonElement;
  const floatCtl = main.querySelector(".floatctl") as HTMLElement;
  const loopBtn = main.querySelector('[data-act="loop"]') as HTMLButtonElement;
  const rampBtn = main.querySelector('[data-act="ramp"]') as HTMLButtonElement;
  const tempoOut = main.querySelector(".tempo output") as HTMLOutputElement;

  const gripCard = main.querySelector(".gripcard") as HTMLElement;

  // ------------------------------------------------------------ Zustand
  let score: Score | null = null;
  let width = 0;
  let cur: number[] = [];
  /** Wiederholen: an, gewählte Takte; extendable = erst ein Takt angetippt */
  let looping = false;
  let ramp = false;
  let section: Section | null = null;
  let extendable = false;
  /** Takt, ab dem gerade gespielt wird (null = vom Anfang) */
  let fromBar: number | null = null;
  let playingTl: Timeline | null = null;
  let lastPos: PlayerPosition | null = null;
  let lastPass = 0;
  let followedSys = -1;
  let userScrollUntil = 0;
  let shownMidi: number | null | undefined;
  let gripFor: number | null = null;
  let floatTimer = 0;
  const playhead = new Playhead(song);

  // ------------------------------------------------------------ Notenbild
  const landscape = () => window.innerWidth > window.innerHeight && window.innerHeight <= 520;

  const draw = () => {
    const w = Math.floor(box.clientWidth);
    if (w <= 0 || w === width) return;
    width = w;
    // Notengröße: Grundgröße nach Breite (quer nach Höhe, da ist Breite genug), mal der gewählten Größe
    const base = landscape() ? Math.min(11, Math.max(8, Math.round(window.innerHeight / 34))) : metricsFor(w).sp;
    score = renderScore(song, { width: w, sp: (base * zoom) / 100, others });
    box.replaceChildren(score.el);
    playhead.attach(box, score);
    for (const i of cur) score.noteEl(i)?.classList.add("cur");
    for (const i of curAcc) score.noteEl(i)?.classList.add("cur");
    markBars();
    main.dataset.systems = String(score.systems.length);
    hideGrip();
    if (playingTl && lastPos?.bar != null) {
      followedSys = -1;
      follow(playingTl.bars[lastPos.bar].index, true);
    }
  };

  /** Auswahl (Wiederholen) bzw. Takt „ab hier“ hinterlegen */
  const markBars = () => {
    if (!score) return;
    for (let i = 0; i < song.bars.length; i++) {
      const r = score.barEl(i);
      if (!r) continue;
      r.classList.toggle("picked", looping && !!section && i >= section.from && i <= section.to);
      r.classList.toggle("from", !looping && !!playingTl && fromBar === i);
    }
  };

  const setCur = (ids: number[]) => {
    for (const i of cur) score?.noteEl(i)?.classList.remove("cur");
    cur = ids;
    for (const i of cur) score?.noteEl(i)?.classList.add("cur");
  };
  /** mitklingende Stimmen: ihre gerade klingenden Noten auch markieren (q = Stelle in Vierteln, null = keine) */
  let curAcc: number[] = [];
  const setAccomp = (tl: Timeline | null, q: number | null) => {
    const ids: number[] = [];
    if (tl?.accomp && q != null && q >= 0)
      for (const list of tl.accomp) for (const t of list) if (t.start <= q + 1e-6 && t.start + t.dur > q + 1e-6) ids.push(...t.ids);
    if (ids.length === curAcc.length && ids.every((x, i) => x === curAcc[i])) return;
    for (const i of curAcc) score?.noteEl(i)?.classList.remove("cur");
    curAcc = ids;
    for (const i of curAcc) score?.noteEl(i)?.classList.add("cur");
  };

  // ------------------------------------------------------------ Anzeige
  const showNote = (n: NoteEvent | undefined) => {
    const midi = n ? n.pitch.midi : null;
    if (midi === shownMidi) return;
    shownMidi = midi;
    pname.innerHTML = n ? nameHtml(n.pitch.id) : "";
  };


  const updateStatus = () => {
    const parts: string[] = [];
    if (playingTl && lastPos?.bar != null) parts.push(`Takt ${playingTl.bars[lastPos.bar].index + 1}`);
    if (playingTl && looping) parts.push(`Durchgang ${lastPass + 1}`);
    pstat.textContent = parts.join(" · ");
  };

  const showCount = (k: number | null) => {
    if (k == null) {
      pcount.hidden = true;
      pname.hidden = false;
      return;
    }
    const n = (playingTl ?? full).countInBeats;
    pcount.innerHTML = Array.from({ length: n }, (_, i) => `<i${i + 1 === k ? ' class="on"' : ""}>${i + 1}</i>`).join("");
    pcount.setAttribute("aria-label", `Einzählen ${k}`);
    pcount.hidden = false;
    pname.hidden = true;
  };

  const showTempo = () => {
    tempoOut.innerHTML = `<span class="tm">${tempoMark(song, percent)}</span><small>${percent} %</small>`;
    (main.querySelector('[data-act="slower"]') as HTMLButtonElement).disabled = percent <= TEMPO_MIN;
    (main.querySelector('[data-act="faster"]') as HTMLButtonElement).disabled = percent >= TEMPO_MAX;
  };

  // ------------------------------------------------------------ Mitlauf
  const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  /** gut sichtbarer Bereich (Fensterkoordinaten): ohne die Bedienleiste unten */
  const viewArea = () => {
    const pr = player.getBoundingClientRect();
    const bottom = player.offsetParent !== null && pr.top > window.innerHeight / 2 ? pr.top : window.innerHeight;
    return { top: 0, bottom };
  };
  /** vergangene Zeilen blass */
  const fadePast = (k: number) => {
    score?.systems.forEach((s, i) => {
      s.el.classList.toggle("past", playingTl !== null && i < k - 1);
      s.el.classList.toggle("prev", playingTl !== null && i === k - 1);
    });
  };
  /** Zeile des Takts ins obere Drittel rücken – nur beim Zeilenwechsel */
  const follow = (barIndex: number, force = false) => {
    if (!score) return;
    const k = score.systemOfBar(barIndex);
    if (k < 0 || k === followedSys) return;
    followedSys = k;
    fadePast(k);
    if (!force && performance.now() < userScrollUntil) return;
    const r = score.systems[k].el.getBoundingClientRect();
    const v = viewArea();
    const h = v.bottom - v.top;
    const target = window.scrollY + r.top - v.top - Math.min(h * FOLLOW_AT, Math.max(8, h - r.height - 8));
    window.scrollTo({ top: Math.max(0, target), behavior: reduceMotion() ? "auto" : "smooth" });
  };
  const userScrolled = () => {
    userScrollUntil = performance.now() + USER_SCROLL_PAUSE_MS;
  };
  const onKey = (e: KeyboardEvent) => {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(e.key) && e.target === document.body) userScrolled();
    if (e.key === "Escape") hideGrip();
  };

  // ------------------------------------------------------------ Abspielen
  const setPlayingUi = (on: boolean) => {
    for (const b of [playBtn, fplayBtn]) {
      b.innerHTML = on ? ICON_STOP : ICON_PLAY;
      b.setAttribute("aria-label", on ? "Stopp" : "Abspielen");
      b.classList.toggle("on", on);
    }
    main.classList.toggle("playing", on);
    showFloat(!on);
    if (on) armFloatHide();
  };

  const resetUi = () => {
    playingTl = null;
    lastPos = null;
    fromBar = null;
    followedSys = -1;
    lastPass = 0;
    setCur([]);
    setAccomp(null, null);
    playhead.hide();
    showCount(null);
    setPlayingUi(false);
    shownMidi = undefined;
    showNote(song.notes[0]);
    fadePast(-1);
    updateStatus();
    markBars();
    keepAwake(false);
  };

  const stop = () => {
    if (playingTl) songPlayer.stop();
    resetUi();
  };

  const onPosition = (p: PlayerPosition) => {
    const tl = playingTl;
    if (!tl) return;
    lastPos = p;
    showCount(p.countIn);
    const tone = p.tone != null ? tl.tones[p.tone] : null;
    setCur(tone ? tone.ids : []);
    if (tone) showNote(noteById.get(tone.ids[0]));
    if (p.pass !== lastPass) {
      lastPass = p.pass;
      // Tempo steigern: je Durchgang ein Schritt, bis zum Ziel
      if (ramp && percent < RAMP_TARGET) {
        percent = Math.min(RAMP_TARGET, percent + RAMP_STEP);
        showTempo();
        songPlayer.setTempo(secPerQuarter(song, percent));
      }
      followedSys = -1;
    }
    if (p.bar != null) follow(tl.bars[p.bar].index);
    else if (p.countIn != null && tl.bars.length) follow(tl.bars[0].index, true);
    updateStatus();
  };

  /** Starten, vom Anfang, ab einem Takt oder die gewählte Stelle (direkt aus dem Tippen heraus). Immer mit Einzählen. */
  const start = (from: number | null) => {
    if (playingTl) songPlayer.stop();
    hideGrip();
    // Wiederholen ohne gewählte Stelle: das ganze Lied in Schleife
    const loop = looping;
    const tl = looping
      ? section
        ? withVoices(sectionTimeline(song, section.from, section.to), others)
        : full
      : from == null
        ? full
        : withVoices(fromBarTimeline(song, from), others);
    playingTl = tl;
    fromBar = looping ? (section?.from ?? null) : from;
    lastPos = null;
    lastPass = 0;
    followedSys = -1;
    userScrollUntil = 0;
    setPlayingUi(true);
    keepAwake(true);
    markBars();
    if (tl.bars.length) follow(tl.bars[0].index, true);
    songPlayer.play(tl, {
      secPerQuarter: secPerQuarter(song, percent),
      countIn: true,
      loop,
      metronome: sound === "click",
      melody: sound === "melody",
      onPosition,
      onFrame: (p) => {
        if (playingTl === tl) {
          playhead.show(tl, p.quarter);
          if (others.length) setAccomp(tl, p.countIn == null ? p.quarter : null);
        }
      },
      onEnd: () => {
        if (playingTl === tl) resetUi();
      },
    });
  };

  const togglePlay = () => {
    if (playingTl) stop();
    else start(null);
  };
  playBtn.addEventListener("click", togglePlay);
  fplayBtn.addEventListener("click", togglePlay);

  // ------------------------------------------------------------ Klang, Metronom, Wiederholen
  const applySound = () => {
    main.querySelectorAll<HTMLButtonElement>("[data-sound]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sound === sound)));
  };
  main.querySelectorAll<HTMLButtonElement>("[data-sound]").forEach((b) =>
    b.addEventListener("click", () => {
      const v = b.dataset.sound as Sound;
      if (v === sound) return;
      sound = v;
      ctx.data.settings.sound = v;
      ctx.save();
      applySound();
      // Melodie lässt sich nicht im Lauf ein- und ausschalten: neu starten (mit Einzählen), wo sie gerade war
      if (playingTl) {
        const at = lastPos?.bar != null ? playingTl.bars[lastPos.bar].index : fromBar;
        start(looping ? null : at);
      }
    }),
  );
  applySound();

  const setLooping = (on: boolean) => {
    looping = on;
    loopBtn.setAttribute("aria-pressed", String(on));
    rampBtn.hidden = !on;
    if (!on) {
      section = null;
      extendable = false;
      ramp = false;
      rampBtn.setAttribute("aria-pressed", "false");
    }
    main.classList.toggle("looping", on);
    if (playingTl) stop();
    markBars();
  };
  loopBtn.addEventListener("click", () => setLooping(!looping));
  rampBtn.addEventListener("click", () => {
    ramp = !ramp;
    rampBtn.setAttribute("aria-pressed", String(ramp));
  });

  const stepTempo = (dir: number) => {
    percent = clampPercent(percent + dir * TEMPO_STEP);
    showTempo();
    if (playingTl) songPlayer.setTempo(secPerQuarter(song, percent));
    const p = (ctx.data.songs[song.id] ??= {});
    p.tempo = percent;
    ctx.save();
  };
  main.querySelector('[data-act="slower"]')!.addEventListener("click", () => stepTempo(-1));
  main.querySelector('[data-act="faster"]')!.addEventListener("click", () => stepTempo(1));

  // ------------------------------------------------------------ Notengröße
  const setZoom = (dir: number) => {
    const z = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoom + dir * ZOOM_STEP));
    if (z === zoom) return;
    zoom = z;
    ctx.data.settings.zoom = z;
    ctx.save();
    showZoom();
    width = 0;
    draw();
  };
  const showZoom = () => {
    (main.querySelector('[data-act="smaller"]') as HTMLButtonElement).disabled = zoom <= ZOOM_MIN;
    (main.querySelector('[data-act="bigger"]') as HTMLButtonElement).disabled = zoom >= ZOOM_MAX;
    main.dataset.zoom = String(zoom);
  };
  // ------------------------------------------------------------ Tonart
  const keyPanel = main.querySelector(".keypanel") as HTMLElement;
  main.querySelector('[data-act="key"]')!.addEventListener("click", (e) => {
    keyPanelOpen = keyPanel.hidden;
    keyPanel.hidden = !keyPanelOpen;
    (e.currentTarget as HTMLElement).setAttribute("aria-expanded", String(keyPanelOpen));
  });
  /** neue Verschiebung merken und die Seite neu zeichnen (Scrollstand bleibt) */
  const setTranspose = (t: number) => {
    t = Math.max(-TRANSPOSE_MAX, Math.min(TRANSPOSE_MAX, t));
    const p = (ctx.data.songs[original.id] ??= {});
    if (t) p.transpose = t;
    else delete p.transpose;
    if (!Object.keys(p).length) delete ctx.data.songs[original.id];
    ctx.save();
    const y = window.scrollY;
    ctx.go(location.hash);
    window.scrollTo(0, y);
  };
  // Stimme wechseln (1. → 2. → … → alle zusammen → 1.): gemerkt je Lied; Tonart und Tempo bleiben
  main.querySelector('[data-act="voice"]')?.addEventListener("click", () => {
    const n = voices.length;
    const k = voiceNow === ALL_VOICES ? 0 : voiceNow + 1 < n ? voiceNow + 1 : canTogether ? ALL_VOICES : 0;
    if (playingTl) stop();
    const p = (ctx.data.songs[original.id] ??= {});
    if (k) p.voice = k;
    else delete p.voice;
    ctx.save();
    const y = window.scrollY;
    ctx.go(location.hash);
    window.scrollTo(0, y);
  });
  main.querySelector('[data-act="key-down"]')!.addEventListener("click", () => setTranspose(transpose - 1));
  main.querySelector('[data-act="key-up"]')!.addEventListener("click", () => setTranspose(transpose + 1));
  main.querySelector('[data-act="oct-down"]')!.addEventListener("click", () => setTranspose(transpose - 12));
  main.querySelector('[data-act="oct-up"]')!.addEventListener("click", () => setTranspose(transpose + 12));
  main.querySelector('[data-act="key-reset"]')!.addEventListener("click", () => setTranspose(0));

  main.querySelector('[data-act="smaller"]')!.addEventListener("click", () => setZoom(-1));
  main.querySelector('[data-act="bigger"]')!.addEventListener("click", () => setZoom(1));
  showZoom();
  showTempo();


  // ------------------------------------------------------------ Griff
  function hideGrip() {
    gripFor = null;
    gripCard.hidden = true;
    main.querySelectorAll(".score .gripsel").forEach((g) => g.classList.remove("gripsel"));
  }
  const showGrip = (noteId: number) => {
    const n = noteById.get(noteId);
    const g = score?.noteEl(noteId);
    if (!n || !g) return;
    if (gripFor === noteId) {
      hideGrip();
      return;
    }
    hideGrip();
    gripFor = noteId;
    g.classList.add("gripsel");
    gripCard.innerHTML = gripCardHtml(n);
    gripCard.hidden = false;
    // neben der Note schweben, ohne etwas zu verschieben: über der Note, wenn Platz ist, sonst darunter
    const r = g.getBoundingClientRect();
    const cw = gripCard.offsetWidth;
    const ch = gripCard.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const left = Math.max(8, Math.min(vw - cw - 8, r.left + r.width / 2 - cw / 2));
    const above = r.top - ch - 14;
    // nicht unter die stehenbleibende Kopfzeile schieben
    const minTop = (document.querySelector(".songhead")?.getBoundingClientRect().bottom ?? 0) + 8;
    const top = above >= minTop ? above : Math.min(window.innerHeight - ch - 8, r.bottom + 14);
    gripCard.style.left = `${left}px`;
    gripCard.style.top = `${top}px`;
  };
  /** Note, die ein Tipp bei (x, y) trifft (Notenkopf, großzügig umrandet) */
  const noteAt = (x: number, y: number, bar: number): number | null => {
    if (!score) return null;
    const b = song.bars[bar];
    // knapp um den Kopf: Tippen daneben (auch auf die Linien des Takts) startet ab dem Takt
    const slop = Math.max(5, score.sp * 0.6);
    let best: number | null = null;
    let bestD = Infinity;
    for (const ev of b?.events ?? []) {
      if (ev.kind !== "note") continue;
      const head = score.noteEl(ev.id)?.querySelector("path.h") ?? score.noteEl(ev.id);
      if (!head) continue;
      const r = head.getBoundingClientRect();
      const dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      const dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
      if (dx <= slop && dy <= slop) {
        const d = Math.hypot(dx, dy);
        if (d < bestD) {
          bestD = d;
          best = ev.id;
        }
      }
    }
    return best;
  };

  // ------------------------------------------------------------ Takt antippen
  const tapBar = (i: number) => {
    if (looping) {
      if (section && extendable) {
        section = { from: Math.min(section.from, i), to: Math.max(section.from, i) };
        extendable = false;
      } else {
        section = { from: i, to: i };
        extendable = true;
      }
      if (playingTl) stop();
      markBars();
      return;
    }
    // ab hier, immer mit Einzählen (auch während des Spielens)
    start(i);
  };

  let press: { id: number; x: number; y: number; bar: number; scrollY: number } | null = null;
  box.addEventListener("pointerdown", (e) => {
    const t = (e.target as Element).closest?.("rect.takt") as SVGRectElement | null;
    if (!t || (e.pointerType === "mouse" && e.button !== 0)) {
      press = null;
      return;
    }
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, bar: Number(t.dataset.bar), scrollY: window.scrollY };
  });
  box.addEventListener("pointermove", (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_SLOP) press = null;
  });
  box.addEventListener("pointerup", (e) => {
    if (!press || e.pointerId !== press.id) return;
    const p = press;
    press = null;
    if (Math.abs(window.scrollY - p.scrollY) > TAP_SLOP) return;
    // Querformat während des Spielens: Tippen holt nur den Bedienknopf zurück
    if (landscape() && playingTl && floatCtl.classList.contains("away")) {
      showFloat(true);
      armFloatHide();
      return;
    }
    const nid = noteAt(p.x, p.y, p.bar);
    if (nid != null) {
      showGrip(nid);
      return;
    }
    if (gripFor != null) {
      hideGrip();
      return;
    }
    tapBar(p.bar);
  });
  box.addEventListener("pointercancel", () => (press = null));
  box.addEventListener("contextmenu", (e) => e.preventDefault());
  const onDocDown = (e: PointerEvent) => {
    if (gripFor == null) return;
    const t = e.target as Element;
    if (gripCard.contains(t) || box.contains(t)) return;
    hideGrip();
  };
  document.addEventListener("pointerdown", onDocDown);

  // ------------------------------------------------------------ Querformat: schwebender Knopf
  function showFloat(on: boolean) {
    floatCtl.classList.toggle("away", !on);
  }
  function armFloatHide() {
    window.clearTimeout(floatTimer);
    floatTimer = window.setTimeout(() => {
      if (playingTl) showFloat(false);
    }, FLOAT_HIDE_MS);
  }

  // ------------------------------------------------------------ Größe, Hintergrund, Verlassen
  const ro = new ResizeObserver(() => {
    draw();
    main.style.setProperty("--ph", `${Math.ceil(player.getBoundingClientRect().height)}px`);
  });
  ro.observe(box);
  ro.observe(player);
  const onVisibility = () => {
    if (document.hidden) stop();
  };
  const onScroll = () => {
    if (gripFor != null) hideGrip();
  };
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("wheel", userScrolled, { passive: true });
  window.addEventListener("touchmove", userScrolled, { passive: true });
  window.addEventListener("keydown", onKey);
  window.addEventListener("scroll", onScroll, { passive: true });

  const ownBox = ownEntry
    ? mountOwnBox(
        main.querySelector(".ownbox") as HTMLElement,
        ctx,
        ownEntry,
        () => stop(),
        () => ctx.go(`#/lied/${encodeURIComponent(song.id)}`),
        false,
      )
    : null;
  // Aktionen im Menü (links neben dem ×): Kann ich, Favorit; bei eigenen Liedern Bearbeiten und Löschen
  const menuActions: MenuAction[] = [
    {
      id: "known",
      label: (on) => (on ? "Kann ich – zurücknehmen" : "Als „kann ich“ markieren"),
      icon: ICON_KNOWN,
      cls: "knownbtn",
      pressed: isKnown(ctx.data, song.id),
      run: () => {
        const on = toggleKnown(ctx.data, song.id);
        ctx.save();
        return on;
      },
    },
    {
      id: "fav",
      label: (on) => (on ? "Aus den Favoriten nehmen" : "Zu den Favoriten"),
      icon: ICON_STAR,
      cls: "favbtn",
      pressed: isFav(ctx.data, song.id),
      run: () => {
        const on = toggleFav(ctx.data, song.id);
        ctx.save();
        return on;
      },
    },
  ];
  if (ownBox)
    menuActions.push(
      { id: "edit", label: "Lied bearbeiten", icon: ICON_EDIT, run: () => ownBox.edit() },
      {
        id: "delete",
        label: "Lied löschen",
        icon: ICON_TRASH,
        cls: "danger",
        run: () => {
          stop();
          ownBox.askDelete();
        },
      },
    );
  const dropActions = setMenuActions(menuActions);
  draw();
  resetUi();
  // Für automatische Tests
  (window as unknown as { __lied: unknown }).__lied = { song, full, player: songPlayer, timeline: () => playingTl, percent: () => percent };

  return () => {
    dropActions();
    stop();
    hideGrip();
    press = null;
    ro.disconnect();
    window.clearTimeout(floatTimer);
    document.removeEventListener("visibilitychange", onVisibility);
    document.removeEventListener("pointerdown", onDocDown);
    window.removeEventListener("wheel", userScrolled);
    window.removeEventListener("touchmove", userScrolled);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("scroll", onScroll);
  };
};
