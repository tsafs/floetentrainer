// Töne lernen (#/lernen, Menüpunkt): erst wählen, welche Töne sie schon kann, dann neue Töne vorstellen und
// auf einer durchlaufenden Notenzeile üben – wie das frühere Notenband (Git-Stand 44330f2, src/ui/band.ts):
// Schlüssel fest links, eine Lesemarke bei etwa einem Drittel, rechts sind die nächsten Noten schon zu sehen,
// links die gespielten (grün bzw. rot). Statt zu spielen tippt sie unten den Namen (bzw. den Griff) der Note an
// der Marke; ist er richtig, gleitet das Band sofort zur nächsten – man kann also schnell hintereinander tippen.
// Falsch: Note rot, der Knopf blinkt rot, das Band wartet auf den richtigen. Vorstellung neuer Töne und
// Auswertung wie in der früheren Übung (src/ui/practice.ts, Sitzungsende in src/ui/pages.ts).
// Ohne Mikrofon, ohne Vorspielen (docs/app-liederbuch.md).

import { GLYPHS } from "../music/bravura";
import { fluteSvg } from "../music/flute";
import { GRIP_TIPS, introSentence } from "../music/hints";
import { answerKinds, bandAbc, bandSequence, bandSet, currentNew, noteChoices, recordAnswer, unseenNew, upcomingNew, type AnswerKind, type AnswerMode } from "../music/learn";
import { joinNames, nameHtml, nameText } from "../music/names";
import { CHART, note } from "../music/notes";
import { staffRange, staffSvg } from "../music/staff";
import { parseAbc } from "../songs/abc";
import { renderScore, type Score } from "../songs/engrave";
import type { Song } from "../songs/model";
import type { Learn } from "../store/data";
import { ICON_X, pressGuard, topbar, type Ctx, type View } from "./common";

/** feste senkrechte Ausdehnung des Bands in Zwischenräumen (Platz für d³ und für c¹), wie früher */
const FRAME = { top: -8, bottom: 2.2 };
/** Dehnung der Notenabstände */
const STRETCH = 0.9;
/** Gleiten zur nächsten Note (kurz, damit schnelles Tippen mitkommt) */
const GLIDE_MS = 220;
/** Breite des feststehenden Zeilenkopfs (Schlüssel, Taktangabe) in Zwischenräumen */
const HEAD = 3.4;
const HEAD_TIME = 2.3;
/** Notenbereich der Vorstellung: alle Töne der Grifftabelle */
const RANGE = staffRange(CHART.map((n) => n.id));

const r = (v: number) => String(Math.round(v * 1000) / 1000);

type Phase = "choose" | "start" | "intro" | "band" | "done";

interface Run {
  /** Noten des Bands */
  ids: string[];
  /** Antwortknöpfe je Note (für jede Note neu gemischt) */
  choices: string[][];
  /** Antwortart je Note */
  kinds: AnswerKind[];
  /** je Note: gleich richtig (true), mit Fehler (false), offen (undefined) */
  ok: (boolean | undefined)[];
  learned: string[];
}

function learnOf(ctx: Ctx): Learn {
  return (ctx.data.learn ??= { known: [], streak: {} });
}

export const learnView: View = (root, ctx) => {
  let phase: Phase = ctx.data.learn ? "start" : "choose";
  let run: Run | null = null;
  let timer = 0;
  const cleanups: (() => void)[] = [];

  function cleanup() {
    window.clearTimeout(timer);
    while (cleanups.length) cleanups.pop()!();
  }

  // ------------------------------------------------------------ Töne wählen
  function poolInfo(): string {
    const known = ctx.data.learn?.known ?? [];
    const now = currentNew(known);
    if (!now.length) return "Du kannst alle Töne – geübt werden dann alle zur Wiederholung.";
    const next = upcomingNew(known);
    return `Als Nächstes: ${joinNames(now)}${next.length ? `, danach ${joinNames(next)}` : ""}. Die übrigen Töne kommen Schritt für Schritt, sobald diese sitzen.`;
  }

  function modeOf(): AnswerMode {
    return ctx.data.learn?.mode ?? "name";
  }

  /** Wahl der Antwortart: Namen, Griffe oder abwechselnd */
  function modeSeg(): string {
    const m = modeOf();
    const b = (v: AnswerMode, label: string) => `<button data-mode="${v}" aria-pressed="${m === v}">${label}</button>`;
    return `<p class="flab">Was möchtest du üben?</p>
  <div class="seg" role="group" aria-label="Antworten">${b("name", "Namen")}${b("griff", "Griffe")}${b("mix", "Abwechselnd")}</div>`;
  }

  function bindModeSeg() {
    root.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((b) =>
      b.addEventListener("click", () => {
        const l = learnOf(ctx);
        const m = b.dataset.mode;
        if (m === "griff" || m === "mix") l.mode = m;
        else delete l.mode;
        ctx.save();
        root.querySelectorAll("[data-mode]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      }),
    );
  }

  // ------------------------------------------------------------ Start: was üben?
  function renderStart() {
    const known = learnOf(ctx).known;
    root.innerHTML = `
<main class="screen page learnpick" data-phase="start">
  ${topbar("Töne lernen")}
  <p class="help" data-testid="pool-info">Du kannst ${known.length} von ${CHART.length} Tönen. ${poolInfo()}</p>
  ${modeSeg()}
  <p class="help">Bei „Abwechselnd“ fragt jede Note zufällig nach dem Namen oder nach dem Griff.</p>
  <div class="spacer"></div>
  <div class="btnrow">
    <button class="big" data-act="start">Üben</button>
    <button class="big alt" data-act="choose">Töne auswählen</button>
  </div>
</main>`;
    bindModeSeg();
    root.querySelector('[data-act="start"]')!.addEventListener("click", () => {
      phase = "intro";
      render();
    });
    root.querySelector('[data-act="choose"]')!.addEventListener("click", () => {
      phase = "choose";
      render();
    });
  }

  function renderChoose() {
    const l = learnOf(ctx);
    const known = new Set(l.known);
    const chip = (id: string) => `<button class="chip notechip" data-note="${id}" aria-pressed="${known.has(id)}" aria-label="${nameText(id)}">${nameHtml(id)}</button>`;
    root.innerHTML = `
<main class="screen page learnpick" data-phase="choose">
  ${topbar("Töne auswählen")}
  <p class="help">Tippe die Töne an, die du schon sicher kannst – Note, Name und Griff. Geübt werden dann die übrigen.</p>
  <div class="quick">
    <button class="pilltog" data-act="none">Ich kann noch keinen</button>
    <button class="pilltog" data-act="plain">Alle ohne Vorzeichen</button>
  </div>
  <p class="flab">Ohne Vorzeichen</p>
  <div class="chips notechips" data-testid="plain-notes">${CHART.filter((n) => n.alter === 0).map((n) => chip(n.id)).join("")}</div>
  <p class="flab">Halbtöne (mit ♯ oder ♭)</p>
  <div class="chips notechips" data-testid="half-notes">${CHART.filter((n) => n.alter !== 0).map((n) => chip(n.id)).join("")}</div>
  <p class="help" data-testid="pool-info">${poolInfo()}</p>
  ${modeSeg()}
  <div class="spacer"></div>
  <button class="big" data-act="start">Üben</button>
</main>`;
    const on = (act: string, fn: () => void) => root.querySelector(`[data-act="${act}"]`)?.addEventListener("click", fn);
    root.querySelectorAll<HTMLButtonElement>("[data-note]").forEach((b) =>
      b.addEventListener("click", () => {
        const id = b.dataset.note!;
        const set = new Set(l.known);
        if (set.has(id)) set.delete(id);
        else set.add(id);
        l.known = CHART.map((n) => n.id).filter((x) => set.has(x));
        b.setAttribute("aria-pressed", String(set.has(id)));
        root.querySelector<HTMLElement>('[data-testid="pool-info"]')!.innerHTML = poolInfo();
        ctx.save();
      }),
    );
    bindModeSeg();
    on("none", () => {
      l.known = [];
      ctx.save();
      renderChoose();
    });
    on("plain", () => {
      // ohne d³: der schwierigste Griff kommt erst in der letzten Lernstufe dran
      l.known = CHART.filter((n) => n.alter === 0 && n.id !== "d3").map((n) => n.id);
      ctx.save();
      renderChoose();
    });
    on("start", () => {
      ctx.save();
      phase = "intro";
      render();
    });
  }

  // ------------------------------------------------------------ gemeinsame Kopfzeile (wie früher)
  function header(label: string, pct: number): string {
    return (
      `<div class="barrow"><button class="iconbtn x" data-act="close" aria-label="Üben beenden">${ICON_X}</button>` +
      `<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><i style="width:${pct}%"></i></div>` +
      `<span class="count" data-testid="count">${label}</span></div>`
    );
  }

  function bindClose(main: HTMLElement) {
    main.querySelector('[data-act="close"]')!.addEventListener("click", (e) => {
      e.stopPropagation();
      if (run && run.ok.some((x) => x !== undefined)) finish();
      else {
        // noch nichts beantwortet: zurück zur Startseite (dort Antwortart und Töne wählen)
        run = null;
        phase = "start";
        render();
      }
    });
  }

  // ------------------------------------------------------------ Vorstellung neuer Töne
  function renderIntro(id: string) {
    const tip = GRIP_TIPS[id];
    root.innerHTML = `
<main class="screen fit prac intro" data-step="intro" data-note="${id}">
  ${header("Neuer Ton", 0)}
  <div class="stage">${staffSvg(id, { range: RANGE, label: `Note ${nameText(id)}` })}<p class="q">Ein neuer Ton</p></div>
  <div class="answer">
    <div class="panel neutral" data-testid="panel"><div class="fl">${fluteSvg(note(id).fingering, `Griffbild ${nameText(id)}`)}</div><div class="txt">
      <span class="newtag">Neu</span><span class="name">${nameHtml(id)}</span>
      <span class="sub">${introSentence(id)}</span>${tip ? `<span class="tip">${tip}</span>` : ""}
    </div></div>
    <button class="go" data-act="intro-ok">Verstanden</button>
  </div>
</main>`;
    const main = root.querySelector("main")!;
    bindClose(main);
    const pressedHere = pressGuard(main);
    const ok = main.querySelector('[data-act="intro-ok"]')!;
    ok.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!pressedHere(e, ok)) return;
      learnOf(ctx).streak[id] ??= 0; // vorgestellt
      ctx.save();
      render();
    });
  }

  // ------------------------------------------------------------ Das Band
  function newRun(): Run {
    const l = learnOf(ctx);
    const set = bandSet(l.known, l.streak, Math.random);
    const ids = bandSequence(set.inBand, l.known, Math.random, undefined, set.extra);
    const choices = ids.map((id) => noteChoices(id, set.inBand, Math.random));
    return { ids, choices, kinds: answerKinds(l.mode ?? "name", ids.length, Math.random), ok: [], learned: [] };
  }

  function renderBand() {
    run ??= newRun();
    const R = run;
    const song: Song = parseAbc(bandAbc(R.ids)).tunes[0].song;
    const kindAt = (k: number): AnswerKind => R.kinds[Math.min(k, R.kinds.length - 1)] ?? "name";
    const question = (k: number) => (kindAt(k) === "griff" ? "Tippe den Griff der Note an der Marke." : "Tippe den Namen der Note an der Marke.");
    const btn = (id: string, kind: AnswerKind) =>
      kind === "griff"
        ? `<button data-choice="${id}" aria-label="Griff ${nameText(id)}">${fluteSvg(note(id).fingering, `Griff ${nameText(id)}`)}</button>`
        : `<button data-choice="${id}" aria-label="${nameText(id)}">${nameHtml(id)}</button>`;
    root.innerHTML = `
<main class="screen fit prac band learnband${new Set(R.kinds).size > 1 ? " mix" : ""}" data-step="band" data-i="0">
  ${header("", 0)}
  <div class="stage">
    <div class="bandview" role="img" aria-label="Notenband">
      <svg class="bandbg" aria-hidden="true"></svg>
      <div class="bandtrack"></div>
      <svg class="bandhead" aria-hidden="true"></svg>
      <i class="bandmark" aria-hidden="true"></i>
    </div>
    <p class="q" aria-live="polite" data-testid="band-q"></p>
  </div>
  <div class="answer">
    <div class="btns bandbtns" data-testid="band-buttons"></div>
  </div>
</main>`;
    const main = root.querySelector("main")!;
    bindClose(main);
    const view = main.querySelector<HTMLElement>(".bandview")!;
    const track = main.querySelector<HTMLElement>(".bandtrack")!;
    const bg = main.querySelector<SVGSVGElement>(".bandbg")!;
    const head = main.querySelector<SVGSVGElement>(".bandhead")!;
    const mark = main.querySelector<HTMLElement>(".bandmark")!;
    const q = main.querySelector<HTMLElement>(".q")!;
    const count = main.querySelector<HTMLElement>('[data-testid="count"]')!;
    const barI = main.querySelector<HTMLElement>(".bar i")!;
    const btnBox = main.querySelector<HTMLElement>(".bandbtns")!;
    let shown = "";
    let score: Score | null = null;
    let markX = 0;
    let lastW = 0;
    let cur = R.ok.findIndex((x) => x === undefined);
    if (cur < 0) cur = 0;
    let wrongHere = false;

    /** x-Lage (Pixel im Band) der Note k */
    const xOf = (k: number): number | null => {
      const n = song.notes[k];
      if (!n || !score) return null;
      const g = score.barGeom(n.bar);
      const i = song.bars[n.bar].events.findIndex((e) => e.id === n.id);
      return g && i >= 0 ? g.xs[i] : null;
    };
    const el = (k: number) => (song.notes[k] && score ? score.noteEl(song.notes[k].id) : undefined);

    function draw() {
      const w = view.clientWidth || 320;
      lastW = w;
      const sp = Math.max(9.5, Math.min(13, w / 32));
      score = renderScore(song, { width: w, sp, band: { stretch: STRETCH, ...FRAME } });
      const svg = score.systems[0].el;
      const hPx = svg.height.baseVal.value || Number(svg.getAttribute("height"));
      const yTop = FRAME.top;
      const hSp = hPx / sp;
      view.style.height = `${hPx}px`;
      track.replaceChildren(score.el);
      // Hintergrund: Linien über die ganze Breite; Kopf: Schlüssel und Taktangabe auf Papier, sanft auslaufend
      const W = w / sp;
      const headW = HEAD + HEAD_TIME;
      bg.setAttribute("viewBox", `0 ${r(yTop)} ${r(W)} ${r(hSp)}`);
      bg.setAttribute("width", String(w));
      bg.setAttribute("height", String(hPx));
      bg.innerHTML = [0, 1, 2, 3, 4].map((i) => `<line class="sline" x1="0" x2="${r(W)}" y1="${-i}" y2="${-i}" stroke-width="0.13"/>`).join("");
      const digits = (n: number, y: number) =>
        [...String(n)].map((c, i, a) => `<path d="${GLYPHS[`time${c}`].d}" transform="translate(${r(HEAD + 0.15 + (i - (a.length - 1) / 2) * GLYPHS[`time${c}`].adv)} ${y})"/>`).join("");
      head.setAttribute("viewBox", `0 ${r(yTop)} ${r(headW + 2)} ${r(hSp)}`);
      head.setAttribute("width", String((headW + 2) * sp));
      head.setAttribute("height", String(hPx));
      head.innerHTML =
        `<defs><linearGradient id="bandfade" x1="0" x2="1" y1="0" y2="0"><stop offset="0" class="fade0"/><stop offset="1" class="fade1"/></linearGradient></defs>` +
        `<rect class="paper" x="0" y="${r(yTop)}" width="${r(headW)}" height="${r(hSp)}"/>` +
        `<rect x="${r(headW)}" y="${r(yTop)}" width="2" height="${r(hSp)}" fill="url(#bandfade)"/>` +
        [0, 1, 2, 3, 4].map((i) => `<line class="sline" x1="0" x2="${r(headW + 2)}" y1="${-i}" y2="${-i}" stroke-width="0.13"/>`).join("") +
        `<path class="clef" d="${GLYPHS.clef.d}" transform="translate(0.45 -1)"/>` +
        `<g class="tsig">${digits(4, -3)}${digits(4, -1)}</g>`;
      markX = Math.round(Math.max((headW + 3.5) * sp, w * 0.34));
      mark.style.left = `${markX}px`;
      const staffTop = (-4 - yTop) * sp;
      mark.style.top = `${staffTop - 1.2 * sp}px`;
      mark.style.height = `${6.4 * sp}px`;
      R.ok.forEach((v, k) => v !== undefined && el(k)?.classList.add(v ? "hit" : "miss"));
      setCur(cur, false);
    }

    function setCur(k: number, glide = true) {
      main.querySelectorAll(".bandtrack .cur").forEach((x) => x.classList.remove("cur"));
      el(k)?.classList.add("cur");
      const x = xOf(k) ?? xOf(k - 1) ?? 0;
      track.style.transition = glide ? `transform ${GLIDE_MS}ms cubic-bezier(.3,.7,.3,1)` : "none";
      track.style.transform = `translateX(${Math.round(markX - x)}px)`;
      main.dataset.i = String(k);
      main.dataset.note = R.ids[k] ?? "";
      count.textContent = `${Math.min(k, R.ids.length)} von ${R.ids.length}`;
      if (k < R.ids.length) showButtons(k);
      barI.style.width = `${Math.round((k / R.ids.length) * 100)}%`;
    }

    /** Antwortknöpfe und Frage für Note k (nur neu aufbauen, wenn sich etwas ändert) */
    function showButtons(k: number) {
      const kind = kindAt(k);
      const choices = R.choices[k] ?? R.choices[0];
      const key = kind + ":" + choices.join(",");
      if (!q.classList.contains("warn")) q.textContent = question(k);
      if (key === shown) return;
      shown = key;
      btnBox.classList.toggle("fing", kind === "griff");
      btnBox.innerHTML = choices.map((id) => btn(id, kind)).join("");
      btnBox.querySelectorAll<HTMLButtonElement>("[data-choice]").forEach((b) => {
        b.addEventListener("pointerdown", (e) => {
          // schon beim Antippen auslösen: schnelles Tippen hintereinander geht so ohne Verzögerung
          e.preventDefault();
          answer(b.dataset.choice!, b);
        });
        // Tastatur und Bildschirmleser (ohne Zeiger)
        b.addEventListener("click", (e) => {
          if ((e as MouseEvent).detail === 0) answer(b.dataset.choice!, b);
        });
      });
    }

    /**
     * Rückmeldung am getippten Knopf: kurz grün bzw. rot. Immer nur an einem Knopf – die anderen verlieren
     * ihre Markierung sofort, und sie verschwindet nach dem Aufblinken von selbst.
     */
    function flash(b: HTMLButtonElement, cls: "tap-ok" | "tap-err") {
      main.querySelectorAll<HTMLButtonElement>(".bandbtns button").forEach((x) => x.classList.remove("tap-ok", "tap-err"));
      void b.offsetWidth;
      b.classList.add(cls);
      b.addEventListener("animationend", () => b.classList.remove(cls), { once: true });
    }

    function answer(id: string, b: HTMLButtonElement) {
      if (cur >= R.ids.length) return;
      const want = R.ids[cur];
      if (id !== want) {
        // falsch: Note rot, Knopf blinkt rot, das Band wartet
        if (!wrongHere) {
          wrongHere = true;
          R.ok[cur] = false;
          if (recordAnswer(learnOf(ctx), want, false)) R.learned.push(want);
          ctx.save();
        }
        el(cur)?.classList.add("miss");
        flash(b, "tap-err");
        q.innerHTML = `Nicht ganz – das war ${kindAt(cur) === "griff" ? "der Griff für " : ""}${nameHtml(id)}.`;
        q.classList.add("warn");
        return;
      }
      if (!wrongHere) {
        R.ok[cur] = true;
        if (recordAnswer(learnOf(ctx), want, true)) R.learned.push(want);
        ctx.save();
      }
      const e = el(cur);
      e?.classList.remove("miss");
      e?.classList.add(R.ok[cur] ? "hit" : "miss");
      flash(b, "tap-ok");
      q.classList.remove("warn");
      wrongHere = false;
      cur++;
      if (cur >= R.ids.length) {
        setCur(cur);
        timer = window.setTimeout(finish, 700);
        return;
      }
      setCur(cur);
    }

    draw();
    const onResize = () => {
      if (view.clientWidth && view.clientWidth !== lastW) draw();
    };
    window.addEventListener("resize", onResize);
    cleanups.push(() => window.removeEventListener("resize", onResize));
  }

  // ------------------------------------------------------------ Auswertung (wie das frühere Sitzungsende)
  function finish() {
    cleanup();
    phase = "done";
    render();
  }

  function renderDone() {
    const R = run;
    const done = R ? R.ok.filter((x) => x !== undefined).length : 0;
    const right = R ? R.ok.filter((x) => x === true).length : 0;
    const difficult = R ? CHART.map((n) => n.id).filter((id) => R.ids.some((x, k) => x === id && R.ok[k] === false)) : [];
    const known = ctx.data.learn?.known ?? [];
    const next = currentNew(known);
    root.innerHTML = `
<main class="screen summary" data-phase="done">
  <h1>${done > 0 && right === done ? "Wunderbar" : "Geschafft"}</h1>
  <section class="block"><span class="num" data-testid="score">${right} von ${done}</span><span class="lbl">gleich richtig</span></section>
  <section class="block">${
    difficult.length
      ? `<span class="lbl">Schwierig waren</span><span class="v" data-testid="difficult">${joinNames(difficult)}</span>`
      : done
        ? `<span class="v">Alles ohne Fehler.</span>`
        : ""
  }</section>
  ${R?.learned.length ? `<div class="new" data-testid="learned"><span class="soft">Fünfmal hintereinander richtig</span><span class="v">Neu gelernt: ${joinNames(R.learned)}</span></div>` : ""}
  <p class="soft" data-testid="known-count">Du kannst ${known.length} von ${CHART.length} Tönen.${next.length ? ` Als Nächstes: ${joinNames(next)}.` : ""}</p>
  <div class="spacer"></div>
  <div class="btnrow">
    <button class="big" data-act="again">Weiter üben</button>
    <button class="big alt" data-act="choose">Töne auswählen</button>
  </div>
</main>`;
    const main = root.querySelector("main")!;
    const pressedHere = pressGuard(main);
    const again = main.querySelector('[data-act="again"]')!;
    again.addEventListener("click", (e) => {
      if (!pressedHere(e, again)) return;
      run = null;
      phase = "intro";
      render();
    });
    const choose = main.querySelector('[data-act="choose"]')!;
    choose.addEventListener("click", (e) => {
      if (!pressedHere(e, choose)) return;
      run = null;
      phase = "choose";
      render();
    });
  }

  function render() {
    cleanup();
    if (phase === "choose") return renderChoose();
    if (phase === "start") return renderStart();
    if (phase === "done") return renderDone();
    if (phase === "intro") {
      // erst die neuen Töne der Gruppe vorstellen, die noch nie dran waren; dann das Band
      const l = learnOf(ctx);
      const unseen = unseenNew(l.known, l.streak);
      if (unseen.length) return renderIntro(unseen[0]);
      phase = "band";
    }
    renderBand();
  }

  render();
  // Für automatische Tests: das Band mit einer festen Notenfolge
  (window as unknown as { __learnBand: unknown }).__learnBand = (ids: string[], buttons: string[]) => {
    cleanup();
    run = { ids, choices: ids.map(() => buttons), kinds: answerKinds(learnOf(ctx).mode ?? "name", ids.length, Math.random), ok: [], learned: [] };
    phase = "band";
    renderBand();
  };
  return () => cleanup();
};

