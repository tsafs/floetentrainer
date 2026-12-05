// Eigene Lieder in der Oberfläche: Seite „Lied hinzufügen“ (#/lied-hinzufuegen), Kasten auf der Liedseite
// (Hinweise, Weggelassenes, Lied bearbeiten, Löschen) und die Seite für ein Lied, das sich nicht mehr lesen
// lässt.
//
// Ablauf beim Hinzufügen: ABC- oder MusicXML-Datei (.abc, .musicxml, .xml, .mxl) wählen oder Text einfügen →
// „Noten lesen“ → gefundene Stücke erscheinen; nicht lesbare stehen darunter mit Grund. Bei mehreren Stücken
// wählt sie aus. Jedes gewählte Stück zeigt Titel (änderbar, mit Hinweis, wenn es den Titel schon gibt),
// Tonart (− / +, vorgeschlagen so, dass es gut für die Flöte liegt), Grundtempo, das Notenbild als Vorschau
// und „Probe hören“. Darunter Komponist, Rubriken und Stimmungen (für alle gewählten Stücke), dann
// „Übernehmen“.
//
// Lied bearbeiten (auf der Liedseite eigener Lieder): Titel, Komponist, Rubriken, Stimmungen, Grundtempo und
// der Notentext (ABC; ein MusicXML-Lied wird dafür in ABC umgewandelt) mit Vorschau beim Tippen.

import { songPlayer } from "../audio/song-player";
import { BPM_MAX, BPM_MIN, COMPOSER_MAX, GENRES, MOODS, TITLE_MAX, type Genre, type Mood } from "../store/data";
import { parseAbc } from "../songs/abc";
import { renderScore } from "../songs/engrave";
import { musicXmlToAbc } from "../songs/musicxml";
import { baseTempo, secPerQuarter } from "../songs/tempo";
import { buildTimeline } from "../songs/timeline";
import { suggestTranspose, transposeSong, TRANSPOSE_MAX } from "../songs/transpose";
import { beatMarkSvg, keyHint, rangeText } from "./songs";
import { GENRE_LABEL, MOOD_LABEL } from "../songs/catalog";
import { dayKey } from "../store/dates";
import type { Song } from "../songs/model";
import { sharedRequested, takeShared } from "../store/shared";
import {
  addOwnSongs,
  applyJumps,
  hasOwnJumps,
  kb,
  LARGE_INPUT,
  ownSize,
  readFileImport,
  readTextImport,
  removeOwnSong,
  titleTaken,
  type ImportResult,
  sameJumps,
  type JumpSetting,
  type OwnEntry,
} from "../songs/own";
import { FLUTE_HIGH, FLUTE_LOW, type OutsideNote } from "../songs/range";
import { esc, ICON_BACK, menuSlot, plural, type Ctx, type View } from "./common";

// ---------------------------------------------------------------- Meldung für die Liederliste

let listNote: string | null = null;

/** Kurze Meldung, die die Liederliste einmal oben zeigt (nach Hinzufügen oder Löschen). */
export function setListNote(text: string): void {
  listNote = text;
}
/** Meldung abholen (danach ist sie weg) */
export function takeListNote(): string | null {
  const t = listNote;
  listNote = null;
  return t;
}

// ---------------------------------------------------------------- kleine Bausteine

const CHECK = `<svg class="ck" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11.6"/><path d="M8 13.4l3.4 3.4 6.8-7.2"/></svg>`;

/** Tonname mit Hochzahl wie in der übrigen App; kleine Oktave ohne Zeichen, große Oktave groß */
function pitchHtml(p: { name: string; octave: number }): string {
  if (p.octave >= 1) return `<span class="nn">${p.name}<span class="o">${p.octave}</span></span>`;
  if (p.octave === 0) return `<span class="nn">${p.name}</span>`;
  return `<span class="nn">${p.name[0].toUpperCase() + p.name.slice(1)}</span>`;
}
const RANGE_HTML = `${pitchHtml({ name: "c", octave: 1 })}–${pitchHtml({ name: "d", octave: 3 })}`;

function outsideHtml(list: OutsideNote[]): string {
  return list.map(pitchHtml).join(", ");
}

function metaHtml(song: Song): string {
  return `${esc(song.keyName)} · <span class="ts">${song.time.num}/${song.time.den}-Takt</span>`;
}

/** Vorschau eines Lieds (kleines Notenbild) in el */
function preview(el: HTMLElement | null, song: Song): void {
  if (!el) return;
  const w = Math.floor(el.clientWidth) || 320;
  el.replaceChildren(renderScore(song, { width: w, sp: Math.max(5.5, Math.min(7, w / 52)) }).el);
}

/** − Wert + als kleine Stufenleiste */
function stepRow(label: string, act: string, value: string, canDown: boolean, canUp: boolean, testid: string): string {
  return (
    `<div class="steprow"><span class="slab">${label}</span>` +
    `<button class="tstep" data-act="${act}-down" aria-label="${label}: weniger"${canDown ? "" : " disabled"}>−</button>` +
    `<output data-testid="${testid}"${act.includes("bpm") ? ' class="inl"' : ""}>${value}</output>` +
    `<button class="tstep" data-act="${act}-up" aria-label="${label}: mehr"${canUp ? "" : " disabled"}>+</button></div>`
  );
}

const BPM_STEP = 4;

// ---------------------------------------------------------------- Merkmale wählen

interface MetaPick {
  composer: string;
  genres: Genre[];
  moods: Mood[];
}

/** Komponist, Rubriken und Stimmungen als Eingabefeld und Chips */
function metaHtml2(m: MetaPick, composerHint = ""): string {
  const chips = <T extends string>(group: string, all: readonly T[], on: T[], label: Record<T, string>) =>
    all.map((v) => `<button type="button" class="chip" data-mchip="${group}" data-v="${v}" aria-pressed="${on.includes(v)}">${esc(label[v])}</button>`).join("");
  return (
    `<div class="metapick" data-testid="meta">` +
    `<label class="field"><span>Komponist oder Herkunft</span><input type="text" maxlength="${COMPOSER_MAX}" value="${esc(m.composer)}" placeholder="${esc(composerHint || "z. B. Volksweise")}" data-testid="meta-composer" autocomplete="off"></label>` +
    `<p class="flab">Rubrik</p><div class="chips" role="group" aria-label="Rubrik">${chips("genres", GENRES, m.genres, GENRE_LABEL)}</div>` +
    `<p class="flab">Stimmung</p><div class="chips" role="group" aria-label="Stimmung">${chips("moods", MOODS, m.moods, MOOD_LABEL)}</div>` +
    `</div>`
  );
}

/** Chips und Eingabefeld eines Merkmal-Blocks an m binden */
function bindMeta(el: HTMLElement, m: MetaPick): void {
  el.querySelectorAll<HTMLButtonElement>("[data-mchip]").forEach((b) =>
    b.addEventListener("click", () => {
      const v = b.dataset.v!;
      if (b.dataset.mchip === "genres") {
        const set = new Set<string>(m.genres);
        if (set.has(v)) set.delete(v);
        else set.add(v);
        m.genres = GENRES.filter((g) => set.has(g));
      } else {
        const set = new Set<string>(m.moods);
        if (set.has(v)) set.delete(v);
        else set.add(v);
        m.moods = MOODS.filter((g) => set.has(g));
      }
      b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
    }),
  );
  const inp = el.querySelector<HTMLInputElement>('[data-testid="meta-composer"]');
  inp?.addEventListener("input", () => (m.composer = inp.value));
}

// ---------------------------------------------------------------- Seite „Lied hinzufügen“

interface Source {
  /** Dateiname oder null bei eingefügtem Text */
  name: string | null;
  res: ImportResult;
}

/** Einstellungen je Stück vor dem Übernehmen */
// ---------------------------------------------------------------- Fine und Da Capo

/** Sprungzeichen eines Stücks in Worten, z. B. „Fine nach Takt 5, D.C. al Fine am Ende“ */
function jumpsText(song: Song): string {
  const out: string[] = [];
  song.bars.forEach((b, i) => {
    if (b.segno) out.push(`Segno in Takt ${i + 1}`);
    if (b.fine) out.push(`Fine nach Takt ${i + 1}`);
    if (b.jump) out.push(`${b.jump === "dc" ? "Da Capo" : "Dal Segno"} nach Takt ${i + 1}`);
  });
  return out.join(", ");
}

/**
 * Fine und Da Capo von Hand (für Dateien ohne, z. B. aus der Notenerkennung, die „Fine“ und „D.C. al Fine“
 * nicht überträgt). Hat das Stück eigene Sprungzeichen, stehen nur diese da.
 */
function jumpHtml(song: Song, j: JumpSetting, id: string): string {
  if (hasOwnJumps(song)) return `<p class="note soft" data-testid="jumps-${id}">Sprungzeichen aus den Noten: ${esc(jumpsText(song))}.</p>`;
  const opts = song.bars.map((_, k) => `<option value="${k}"${j.fine === k ? " selected" : ""}>nach Takt ${k + 1}</option>`).join("");
  return (
    `<div class="jumps" data-testid="jumps-${id}"><span class="jl">Fine und Da Capo</span>` +
    `<label class="jrow"><span>Fine</span><select data-jump="fine" data-testid="fine-${id}"><option value=""${j.fine == null ? " selected" : ""}>keins</option>${opts}</select></label>` +
    `<label class="jrow jchk"><input type="checkbox" data-jump="dc" data-testid="dc-${id}"${j.dc ? " checked" : ""}><span>Am Ende „Da Capo al Fine“ – noch einmal von vorn bis „Fine“</span></label>` +
    `</div>`
  );
}

function bindJumps(el: HTMLElement, j: JumpSetting, changed: () => void): void {
  el.querySelector<HTMLSelectElement>('[data-jump="fine"]')?.addEventListener("change", (e) => {
    const v = (e.target as HTMLSelectElement).value;
    j.fine = v === "" ? null : Number(v);
    changed();
  });
  el.querySelector<HTMLInputElement>('[data-jump="dc"]')?.addEventListener("change", (e) => {
    j.dc = (e.target as HTMLInputElement).checked;
    changed();
  });
}

interface TuneSetup {
  jumps: JumpSetting;
  title: string;
  shift: number;
  /** Grundtempo (Schläge pro Minute) */
  bpm: number;
  /** Grundtempo aus der Datei bzw. nach Taktart (nur Abweichungen werden gespeichert) */
  bpm0: number;
}

export const songAddView: View = (root, ctx) => {
  let src: Source | null = null;
  /** gewählte Stücke (Index in src.res.tunes) */
  let chosen = new Set<number>();
  let setups: TuneSetup[] = [];
  let pasted = "";
  let message: string | null = null;
  let meta: MetaPick = { composer: "", genres: [], moods: [] };
  /** Stück, das gerade zur Probe klingt */
  let probe: number | null = null;

  const load = (name: string | null, res: ImportResult) => {
    stopProbe();
    src = { name, res };
    meta = { composer: "", genres: [], moods: [] };
    setups = res.tunes.map((t) => {
      const bpm0 = Math.round(baseTempo(t.tune.song).bpm);
      // Fine/D.C. selbst erkannt (Fermate am Abschnittsende): gespielt wird wie im Notenblatt, ohne Auswahl
      const jumps: JumpSetting = t.suggestFine != null ? { fine: t.suggestFine, dc: true } : { fine: null, dc: false };
      return { title: t.tune.title, shift: suggestTranspose(t.tune.song), bpm: bpm0, bpm0, jumps };
    });
    chosen = new Set(res.tunes.length === 1 ? [0] : []);
    message = null;
    render();
    root.querySelector<HTMLElement>(".addres")?.scrollIntoView?.({ block: "nearest" });
  };

  /** Stück i mit gewählter Tonart und gewähltem Grundtempo */
  const songOf = (i: number): Song => {
    const s = transposeSong(src!.res.tunes[i].tune.song, setups[i].shift);
    const out = s === src!.res.tunes[i].tune.song ? structuredClone(s) : s;
    out.tempo = { beat: baseTempo(out).beat, bpm: setups[i].bpm };
    applyJumps(out, setups[i].jumps);
    return out;
  };

  function stopProbe() {
    if (probe !== null && songPlayer.playing) songPlayer.stop();
    probe = null;
    root.querySelectorAll<HTMLButtonElement>('[data-act="probe"]').forEach((b) => {
      b.textContent = "Probe hören";
      b.classList.remove("on");
    });
  }

  const inputHtml = () => `
  <section class="addsrc">
    <p class="help">Eigene Lieder kommen als <b>MusicXML</b> (.musicxml, .mxl, .xml – zum Beispiel aus MuseScore oder einer Notenerkennungs-App wie Andromr, die Fotos von Noten liest) oder als <b>ABC</b> (.abc – zum Beispiel von thesession.org oder abcnotation.com). Die App liest daraus eine einstimmige Melodie.</p>
    <button class="big alt" data-act="file">Datei wählen</button>
    <input type="file" accept=".abc,.txt,.musicxml,.mxl,.xml,text/plain,text/vnd.abc,application/vnd.recordare.musicxml+xml,application/vnd.recordare.musicxml,application/xml,text/xml" hidden data-testid="abc-file">
    <p class="or">oder</p>
    <label class="paste"><span>ABC- oder MusicXML-Text einfügen</span>
      <textarea rows="7" spellcheck="false" autocapitalize="off" autocomplete="off" data-testid="abc-text" placeholder="X:1&#10;T:Titel&#10;M:3/4&#10;L:1/4&#10;K:G&#10;G A B | c2 B | A3 |]">${esc(pasted)}</textarea>
    </label>
    <button class="big" data-act="read"${pasted.trim() ? "" : " disabled"}>Noten lesen</button>
    ${message ? `<p class="msg err" data-testid="msg">${esc(message)}</p>` : ""}
  </section>`;

  /** Einstellungen und Vorschau eines gewählten Stücks */
  const detailHtml = (i: number) => {
    const { tune } = src!.res.tunes[i];
    const st = setups[i];
    const song = songOf(i);
    const dup = titleTaken(ctx.data, st.title);
    const b = baseTempo(song);
    return (
      `<label class="field"><span>Titel</span><input type="text" maxlength="${TITLE_MAX}" value="${esc(st.title)}" data-title="${i}" data-testid="title-${i}" autocomplete="off"></label>` +
      `<p class="note warn" data-testid="dup-${i}"${dup ? "" : " hidden"}>Ein Lied mit diesem Titel steht schon im Liederbuch. Du kannst den Titel oben ändern.</p>` +
      stepRow("Tonart", "shift", `<b>${esc(song.keyName)}</b><small>${rangeText(song)}</small>`, st.shift > -TRANSPOSE_MAX, st.shift < TRANSPOSE_MAX, `key-${i}`) +
      `<p class="note soft khint" data-testid="keyhint-${i}">${keyHint(tune.song, song, st.shift)}${st.shift && st.shift === suggestTranspose(tune.song) ? " – vorgeschlagen, damit es gut für die Flöte liegt." : ""}</p>` +
      stepRow("Grundtempo", "bpm", `${beatMarkSvg(b.beat)}<span class="eq"> = </span>${st.bpm}`, st.bpm - BPM_STEP >= BPM_MIN, st.bpm + BPM_STEP <= BPM_MAX, `bpm-${i}`) +
      (tune.voices.length > 1
        ? `<p class="note soft" data-testid="voices-${i}">${tune.voices.length === 2 ? "Zwei" : tune.voices.length} Stimmen: ${tune.voices.map((v) => esc(v.name)).join(", ")}. Die Vorschau zeigt die erste; auf der Liedseite kannst du umschalten.</p>`
        : "") +
      (hasOwnJumps(song) ? `<p class="note soft" data-testid="jumps-${i}">Gespielt wie im Notenblatt: ${esc(jumpsText(song))}.</p>` : "") +
      `<div class="pv" data-pv="${i}" data-testid="preview-${i}" aria-label="Vorschau"></div>` +
      `<button class="pilltog probe${probe === i ? " on" : ""}" data-act="probe" data-i="${i}" data-testid="probe-${i}">${probe === i ? "Stopp" : "Probe hören"}</button>`
    );
  };

  const tuneHtml = (i: number) => {
    const { tune } = src!.res.tunes[i];
    const many = src!.res.tunes.length > 1;
    const fits = suggestTranspose(tune.song) === 0;
    const head =
      `<span class="st">${esc(tune.title)}</span><span class="sm">${metaHtml(tune.song)}${tune.number != null && many ? ` · Nr. ${tune.number}` : ""} · ${rangeText(tune.song)}</span>` +
      (many && fits ? `<span class="fits">passt ohne Verschieben</span>` : "");
    return (
      `<li class="pick${chosen.has(i) ? " on" : ""}" data-testid="tune-${i}" data-i="${i}">` +
      (many
        ? `<label class="pk"><input type="checkbox" data-pick="${i}"${chosen.has(i) ? " checked" : ""}>${CHECK}<span class="pt">${head}</span></label>`
        : `<div class="pk one"><span class="pt">${head}</span></div>`) +
      `<div class="pd">` +
      (tune.omitted.length ? `<p class="note" data-testid="omitted-${i}">Weggelassen: ${tune.omitted.map(esc).join(", ")}.</p>` : "") +
      (tune.hints.length ? `<p class="note">Hinweis: ${tune.hints.map(esc).join("; ")}.</p>` : "") +
      (chosen.has(i) ? `<div class="detail" data-detail="${i}">${detailHtml(i)}</div>` : "") +
      `</div></li>`
    );
  };

  /** Komponist aus der Datei (C:-Feld bzw. MusicXML), wenn alle gewählten Stücke denselben haben */
  const composerGuess = () => {
    const cs = new Set(src!.res.tunes.map((t) => t.tune.song.composer ?? ""));
    return cs.size === 1 ? [...cs][0] : "";
  };

  const resultHtml = () => {
    const { res, name } = src!;
    const n = res.tunes.length;
    const what = n ? plural(n, "Stück", "Stücke") : "kein lesbares Stück";
    const anyOmitted = res.tunes.some((t) => t.tune.omitted.length);
    const errs = res.errors.length
      ? `<section class="bad" data-testid="abc-errors"><h3>${res.errors.length === 1 && !n ? "Nicht lesbar" : `Nicht lesbar: ${plural(res.errors.length, "Stück", "Stücke")}`}</h3><ul>${res.errors
          .map(
            (e) =>
              `<li>${e.title ? `<b>${esc(e.title)}</b>${e.number != null ? ` <span class="soft">(Nr. ${e.number})</span>` : ""}<br>` : ""}${esc(e.message)}</li>`,
          )
          .join("")}</ul>${n ? `<p class="help">Die übrigen Stücke lassen sich trotzdem übernehmen.</p>` : ""}</section>`
      : "";
    const k = chosen.size;
    return `
  <section class="addres" data-testid="abc-result">
    <div class="srcline"><span>${name ? `<b>${esc(name)}</b>` : "Eingefügter Text"} · ${what}</span><button class="textbtn" data-act="again">Andere Eingabe</button></div>
    ${res.size > LARGE_INPUT ? `<p class="note">Die Eingabe ist groß (${kb(res.size)}). Gespeichert wird nur, was du übernimmst – wähle am besten nur die Stücke, die du brauchst.</p>` : ""}
    ${anyOmitted ? `<p class="help">Die App zeigt nur die Melodie. Was sie dafür weglässt, steht beim Stück.</p>` : ""}
    ${
      n > 1
        ? `<div class="selall"><span>${n === k ? "Alle gewählt" : `${k} von ${n} gewählt`}</span><button class="textbtn" data-act="${n === k ? "none" : "all"}">${n === k ? "Keins wählen" : "Alle wählen"}</button></div>`
        : ""
    }
    ${n ? `<ul class="picks">${res.tunes.map((_, i) => tuneHtml(i)).join("")}</ul>` : ""}
    ${errs}
    ${n ? `<h3 class="metah">Einordnen</h3>${metaHtml2(meta, composerGuess())}` : ""}
    ${n ? `<button class="big" data-act="take"${k ? "" : " disabled"}>${k > 1 ? `${k} Lieder übernehmen` : "Lied übernehmen"}</button>` : ""}
    ${message ? `<p class="msg err" data-testid="msg">${esc(message)}</p>` : ""}
  </section>`;
  };

  function render() {
    root.innerHTML = `
<main class="screen page songadd">
  <header class="topbar"><a class="iconbtn" href="#/" aria-label="Zurück">${ICON_BACK}</a><h1>Lied hinzufügen</h1>${menuSlot()}</header>
  ${src ? resultHtml() : inputHtml()}
</main>`;
    bind();
  }

  /** nur die Einstellungen eines Stücks neu zeichnen (Titelfeld der anderen bleibt, wie es ist) */
  function renderDetail(i: number) {
    const el = root.querySelector<HTMLElement>(`[data-detail="${i}"]`);
    if (!el) return;
    el.innerHTML = detailHtml(i);
    bindDetail(el, i);
  }

  function bindDetail(el: HTMLElement, i: number) {
    const st = setups[i];
    preview(el.querySelector<HTMLElement>(".pv"), songOf(i));
    const ti = el.querySelector<HTMLInputElement>("[data-title]")!;
    const dup = el.querySelector<HTMLElement>(`[data-testid="dup-${i}"]`)!;
    ti.addEventListener("input", () => {
      st.title = ti.value;
      dup.hidden = !titleTaken(ctx.data, st.title);
    });
    const on = (act: string, fn: () => void) => el.querySelector(`[data-act="${act}"]`)?.addEventListener("click", fn);
    const change = (fn: () => void) => () => {
      stopProbe();
      fn();
      renderDetail(i);
    };
    on("shift-down", change(() => (st.shift = Math.max(-TRANSPOSE_MAX, st.shift - 1))));
    on("shift-up", change(() => (st.shift = Math.min(TRANSPOSE_MAX, st.shift + 1))));
    on("bpm-down", change(() => (st.bpm = Math.max(BPM_MIN, st.bpm - BPM_STEP))));
    on("bpm-up", change(() => (st.bpm = Math.min(BPM_MAX, st.bpm + BPM_STEP))));
    on("probe", () => {
      if (probe === i) {
        stopProbe();
        return;
      }
      stopProbe();
      const song = songOf(i);
      probe = i;
      const btn = el.querySelector<HTMLButtonElement>('[data-act="probe"]')!;
      btn.textContent = "Stopp";
      btn.classList.add("on");
      songPlayer.play(buildTimeline(song), {
        secPerQuarter: secPerQuarter(song, 100),
        countIn: true,
        onEnd: () => stopProbe(),
      });
    });
  }

  function bind() {
    const on = (act: string, fn: () => void) => root.querySelector(`[data-act="${act}"]`)?.addEventListener("click", fn);
    const file = root.querySelector<HTMLInputElement>('input[type="file"]');
    const ta = root.querySelector<HTMLTextAreaElement>("textarea");
    const readBtn = root.querySelector<HTMLButtonElement>('[data-act="read"]');
    on("file", () => file?.click());
    file?.addEventListener("change", async () => {
      const f = file.files?.[0];
      if (!f) return;
      load(f.name, await readFileImport(new Uint8Array(await f.arrayBuffer())));
    });
    ta?.addEventListener("input", () => {
      pasted = ta.value;
      if (readBtn) readBtn.disabled = !pasted.trim();
    });
    on("read", () => {
      if (pasted.trim()) load(null, readTextImport(pasted));
    });
    on("again", () => {
      stopProbe();
      src = null;
      render();
    });
    on("all", () => {
      chosen = new Set(src!.res.tunes.map((_, i) => i));
      render();
    });
    on("none", () => {
      stopProbe();
      chosen = new Set();
      render();
    });
    root.querySelectorAll<HTMLInputElement>("[data-pick]").forEach((cb) =>
      cb.addEventListener("change", () => {
        const i = Number(cb.dataset.pick);
        if (cb.checked) chosen.add(i);
        else {
          chosen.delete(i);
          if (probe === i) stopProbe();
        }
        render();
      }),
    );
    root.querySelectorAll<HTMLElement>("[data-detail]").forEach((el) => bindDetail(el, Number(el.dataset.detail)));
    const metaEl = root.querySelector<HTMLElement>(".metapick");
    if (metaEl) bindMeta(metaEl, meta);
    on("take", () => take());
  }

  function take() {
    if (!src || !chosen.size) return;
    stopProbe();
    const items = src.res.tunes;
    const composer = (meta.composer.trim() || composerGuess()).slice(0, COMPOSER_MAX);
    const picks = [...chosen]
      .sort((a, b) => a - b)
      .map((i) => ({
        item: items[i],
        shift: setups[i].shift,
        meta: {
          title: setups[i].title.slice(0, TITLE_MAX),
          bpm: setups[i].bpm !== setups[i].bpm0 ? setups[i].bpm : undefined,
          composer: meta.composer.trim() ? composer : "",
          genres: meta.genres,
          moods: meta.moods,
        },
      }));
    const before = ctx.data.ownSongs.length;
    const added = addOwnSongs(ctx.data, picks);
    ctx.save();
    if (ctx.saveFailed) {
      // nichts halb speichern: wieder herausnehmen
      ctx.data.ownSongs.splice(before);
      ctx.save();
      message = `Der Speicher des Browsers ist voll – die Lieder wurden nicht übernommen. Eigene Lieder belegen zurzeit etwa ${kb(ownSize(ctx.data))}.`;
      render();
      return;
    }
    // Übernommen: Ein zweiter Klick (Doppelklick, bevor die Liste erscheint) darf nichts noch einmal
    // speichern – der Seitenwechsel über die Adresse kommt erst danach.
    src = null;
    chosen = new Set();
    setListNote(added.length === 1 ? `„${added[0].title}“ ist jetzt in deinem Liederbuch.` : `${added.length} Lieder sind jetzt in deinem Liederbuch.`);
    ctx.go("#/");
  }

  render();
  // Aus einer anderen App geteilt (Android, src/store/shared.ts): gleich einlesen
  let gone = false;
  if (sharedRequested()) {
    history.replaceState(history.state, "", "#/lied-hinzufuegen");
    void takeShared().then(async (sh) => {
      if (gone) return;
      if (!sh) {
        message = "Die geteilte Datei ist nicht angekommen. Wähle sie bitte über „Datei wählen“.";
        render();
      } else if (sh.kind === "file") load(sh.name, await readFileImport(sh.bytes));
      else load(null, readTextImport(sh.text));
    });
  }
  return () => {
    gone = true;
    stopProbe();
  };
};

// ---------------------------------------------------------------- Kasten auf der Liedseite

/**
 * Kasten „Eigenes Lied“ unter den Noten: wann eingelesen, Weggelassenes, Hinweise, Löschen (mit
 * Bestätigung in der Seite). onDelete wird vor dem Löschen aufgerufen (z. B. Wiedergabe beenden).
 */
/** Steuerung des Kastens, wenn Bearbeiten und Löschen von außen kommen (Liedseite: aus dem Menü) */
export interface OwnBoxControl {
  edit(): void;
  askDelete(): void;
}

/**
 * Kasten zu einem eigenen Lied. Mit buttons = false fehlen die Knöpfe „Lied bearbeiten“ und „Lied löschen“;
 * beides geht dann über die zurückgegebene Steuerung (auf der Liedseite aus dem Menü).
 */
export function mountOwnBox(
  el: HTMLElement,
  ctx: Ctx,
  entry: OwnEntry,
  onDelete: () => void = () => {},
  onChange: () => void = () => {},
  buttons = true,
): OwnBoxControl {
  let confirm = false;
  let editing: (MetaPick & { title: string; bpm: number; text: string; jumps: JumpSetting }) | null = null;
  /** Notentext beim Öffnen (nur geändert speichern) */
  let text0 = "";
  let previewTimer = 0;
  const o = entry.stored;
  const title = entry.song?.title ?? (o.title || "Ohne Titel");
  const beat = entry.song ? baseTempo(entry.song).beat : 1;
  const draw = () => {
    // Beim Bearbeiten nur die Vorschau zeigen: Notenbild, Bedienleiste usw. der Seite treten zurück
    el.closest("main")?.classList.toggle("editing", !!editing);
    const t = entry.tune;
    const lines: string[] = [];
    const when = o.added ? ` am ${formatDay(o.added)}` : "";
    const sh = Math.abs(o.shift);
    lines.push(`<p>Eigenes Lied, eingelesen${when}${o.shift ? ` und ${sh % 12 === 0 ? `${sh === 12 ? "eine Oktave" : `${sh / 12} Oktaven`}` : `${sh} Halbt${sh === 1 ? "on" : "öne"}`} ${o.shift > 0 ? "höher" : "tiefer"} gesetzt` : ""}.</p>`);
    if (t?.omitted.length) lines.push(`<p data-testid="own-omitted">Weggelassen: ${t.omitted.map(esc).join(", ")}.</p>`);
    if (t?.hints.length) lines.push(`<p>Hinweis: ${t.hints.map(esc).join("; ")}.</p>`);
    const song = entry.song;
    if (song) {
      const out = outsideOf(song);
      if (out.length) lines.push(`<p>Außerhalb der Sopranflöte (${RANGE_HTML}): ${outsideHtml(out)}.</p>`);
    }
    const tags = [...o.genres.map((g) => GENRE_LABEL[g]), ...o.moods.map((m) => MOOD_LABEL[m])];
    if (!editing) lines.push(`<p data-testid="own-tags">${tags.length ? `Eingeordnet: ${tags.map(esc).join(", ")}` : "Noch nicht eingeordnet."}</p>`);
    el.innerHTML =
      `<div class="ownnotes">${lines.join("")}</div>` +
      (editing
        ? `<div class="ownedit"><h3>Lied bearbeiten</h3><label class="field"><span>Titel</span><input type="text" maxlength="${TITLE_MAX}" value="${esc(editing.title)}" data-testid="meta-title" autocomplete="off"></label>` +
          `<p class="note warn" data-testid="meta-dup" hidden>Ein anderes Lied hat schon diesen Titel.</p>` +
          metaHtml2(editing, entry.song?.composer ?? "") +
          stepRow("Grundtempo", "ebpm", bpmHtml(editing.bpm, beat), editing.bpm - BPM_STEP >= BPM_MIN, editing.bpm + BPM_STEP <= BPM_MAX, "edit-bpm") +
          (entry.tune ? `<div class="ejumps">${jumpHtml(entry.tune.song, editing.jumps, "edit")}</div>` : "") +
          `<label class="field"><span>Notentext (ABC)${o.format === "musicxml" ? " – aus MusicXML umgewandelt; gespeichert wird dann der ABC-Text" : ""}</span><textarea rows="9" spellcheck="false" autocapitalize="off" autocomplete="off" data-testid="edit-text">${esc(editing.text)}</textarea></label>` +
          `<p class="note warn" data-testid="edit-error" hidden></p>` +
          `<div class="pv" data-testid="edit-preview" aria-label="Vorschau"></div>` +
          `<div class="btnrow"><button class="big" data-act="edit-ok">Übernehmen</button><button class="big alt" data-act="edit-no">Abbrechen</button></div></div>`
        : buttons
          ? `<button class="big alt" data-act="edit">Lied bearbeiten</button>`
          : "") +
      (confirm
        ? `<div class="confirm"><p>„${esc(title)}“ wirklich löschen? Das gemerkte Tempo geht mit verloren.</p><div class="btnrow"><button class="big danger" data-act="del-yes">Ja, löschen</button><button class="big alt" data-act="del-no">Abbrechen</button></div></div>`
        : buttons
          ? `<button class="big alt" data-act="del">Lied löschen</button>`
          : "");
    const on = (act: string, fn: () => void) => el.querySelector(`[data-act="${act}"]`)?.addEventListener("click", fn);
    const ed = el.querySelector<HTMLElement>(".ownedit");
    if (ed && editing) {
      const e = editing;
      bindMeta(ed, e);
      const ti = ed.querySelector<HTMLInputElement>('[data-testid="meta-title"]')!;
      const dup = ed.querySelector<HTMLElement>('[data-testid="meta-dup"]')!;
      const checkDup = () => (dup.hidden = !titleTaken(ctx.data, e.title, o.id));
      ti.addEventListener("input", () => {
        e.title = ti.value;
        checkDup();
      });
      checkDup();
      const bpmOut = ed.querySelector<HTMLOutputElement>('[data-testid="edit-bpm"]')!;
      const stepBpm = (d: number) => {
        e.bpm = Math.max(BPM_MIN, Math.min(BPM_MAX, e.bpm + d * BPM_STEP));
        bpmOut.innerHTML = bpmHtml(e.bpm, beat);
        (ed.querySelector('[data-act="ebpm-down"]') as HTMLButtonElement).disabled = e.bpm - BPM_STEP < BPM_MIN;
        (ed.querySelector('[data-act="ebpm-up"]') as HTMLButtonElement).disabled = e.bpm + BPM_STEP > BPM_MAX;
      };
      const ej = ed.querySelector<HTMLElement>(".ejumps");
      if (ej) bindJumps(ej, e.jumps, () => {});
      on("ebpm-down", () => stepBpm(-1));
      on("ebpm-up", () => stepBpm(1));
      const ta = ed.querySelector<HTMLTextAreaElement>('[data-testid="edit-text"]')!;
      const err = ed.querySelector<HTMLElement>('[data-testid="edit-error"]')!;
      const pv = ed.querySelector<HTMLElement>('[data-testid="edit-preview"]')!;
      const okBtn = ed.querySelector<HTMLButtonElement>('[data-act="edit-ok"]')!;
      /** Notentext lesen und Vorschau zeigen; Fehler sperren „Übernehmen“ */
      const refresh = () => {
        const r = readEdited(e.text, o.shift);
        err.hidden = !r.error;
        err.textContent = r.error ?? "";
        okBtn.disabled = !!r.error;
        if (r.song) preview(pv, r.song);
        else pv.replaceChildren();
      };
      ta.addEventListener("input", () => {
        e.text = ta.value;
        window.clearTimeout(previewTimer);
        previewTimer = window.setTimeout(refresh, 250);
      });
      refresh();
    }
    on("edit", () => startEdit());
    on("del", () => askDelete());
    on("del-no", () => {
      confirm = false;
      draw();
    });
    on("del-yes", () => {
      onDelete();
      removeOwnSong(ctx.data, o.id);
      ctx.save();
      setListNote(`„${title}“ wurde gelöscht.`);
      ctx.go("#/");
    });
    on("edit-no", () => {
      editing = null;
      draw();
    });
    on("edit-ok", () => {
      if (!editing) return;
      if (editing.text !== text0) {
        const r = parseAbc(editing.text);
        const tune = r.tunes[0];
        if (!tune) return;
        o.format = "abc";
        o.source = editing.text;
        o.number = tune.number;
        o.index = 0;
      }
      const songBpm = entry.song ? Math.round(baseTempo(entry.song).bpm) : 0;
      if (editing.bpm !== songBpm) o.bpm = editing.bpm;
      const t = editing.title.trim().slice(0, TITLE_MAX);
      if (t) o.title = t;
      o.composer = editing.composer.trim().slice(0, COMPOSER_MAX);
      o.genres = editing.genres;
      o.moods = editing.moods;
      // wie selbst erkannt: nichts speichern (gilt dann weiter automatisch), sonst die Wahl samt „keins“
      delete o.fine;
      delete o.dc;
      if (o.format !== "musicxml" || !sameJumps(editing.jumps, entry.autoJumps)) {
        if (editing.jumps.fine != null) o.fine = editing.jumps.fine;
        if (editing.jumps.fine != null || editing.jumps.dc || entry.autoJumps) o.dc = editing.jumps.dc;
      }
      editing = null;
      ctx.save();
      onChange();
    });
  };
  function startEdit() {
    if (editing) {
      el.querySelector<HTMLElement>(".ownedit")?.scrollIntoView?.({ block: "start" });
      return;
    }
    let text = o.source;
    if (o.format === "musicxml") {
      try {
        text = musicXmlToAbc(o.source).abc;
      } catch {
        text = "";
      }
    }
    text0 = text;
    const bpm = entry.song ? Math.round(baseTempo(entry.song).bpm) : 100;
    editing = {
      title,
      composer: o.composer,
      genres: [...o.genres],
      moods: [...o.moods],
      bpm,
      text,
      jumps: o.fine !== undefined || o.dc !== undefined ? { fine: o.fine ?? null, dc: !!o.dc } : { ...(entry.autoJumps ?? { fine: null, dc: false }) },
    };
    confirm = false;
    draw();
    el.querySelector<HTMLElement>(".ownedit")?.scrollIntoView?.({ block: "start" });
  }
  function askDelete() {
    confirm = true;
    editing = null;
    draw();
    el.querySelector<HTMLElement>(".confirm")?.scrollIntoView?.({ block: "center" });
  }
  draw();
  return { edit: startEdit, askDelete };
}

/** „♩ = 96“ */
function bpmHtml(bpm: number, beat = 1): string {
  return `${beatMarkSvg(beat)}<span class="eq">\u2009=\u2009</span>${bpm}`;
}

/** bearbeiteten Notentext lesen: erstes Stück, mit der Verschiebung des Lieds; sonst ein Fehler */
function readEdited(text: string, shift: number): { song: Song | null; error: string | null } {
  if (!text.trim()) return { song: null, error: "Der Notentext ist leer." };
  let r;
  try {
    r = parseAbc(text);
  } catch {
    return { song: null, error: "Der Notentext lässt sich nicht lesen." };
  }
  const tune = r.tunes[0];
  if (!tune) return { song: null, error: r.errors[0]?.message ?? "Keine Noten gefunden." };
  return { song: transposeSong(tune.song, shift), error: null };
}

/** Töne außerhalb c¹–d³ in der Schreibweise des Lieds */
function outsideOf(song: Song): OutsideNote[] {
  const seen = new Map<number, OutsideNote>();
  for (const n of song.notes) {
    const p = n.pitch;
    if ((p.midi < FLUTE_LOW || p.midi > FLUTE_HIGH) && !seen.has(p.midi)) seen.set(p.midi, { midi: p.midi, id: p.id, name: p.name, octave: p.octave, text: "" });
  }
  return [...seen.values()].sort((a, b) => a.midi - b.midi);
}

function formatDay(ms: number): string {
  const [y, m, d] = dayKey(ms).split("-");
  return `${Number(d)}.${Number(m)}.${y}`;
}

// ---------------------------------------------------------------- nicht mehr lesbar

/** Seite für ein gespeichertes Lied, das sich nicht (mehr) lesen lässt: nichts löschen, erklären. */
export function brokenSongPage(root: HTMLElement, ctx: Ctx, entry: OwnEntry): void {
  const title = entry.stored.title || "Eigenes Lied";
  root.innerHTML = `
<main class="screen page songbroken" data-song="${esc(entry.stored.id)}">
  <header class="topbar"><a class="iconbtn" href="#/" aria-label="Zurück">${ICON_BACK}</a><h1>${esc(title)}</h1>${menuSlot()}</header>
  <p class="help">Dieses Lied lässt sich zurzeit nicht lesen. Es ist weiter gespeichert und in der Sicherung enthalten – eine spätere Fassung der App kann es vielleicht wieder lesen.</p>
  <p class="note" data-testid="own-error">${esc(entry.error ?? "")}</p>
  <section class="ownbox"></section>
</main>`;
  mountOwnBox(root.querySelector(".ownbox") as HTMLElement, ctx, entry);
}
