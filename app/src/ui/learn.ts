// Töne lernen (#/lernen, Menüpunkt): erst wählen, welche Töne sie schon kann, dann üben – Oberfläche wie die
// frühere Übung (Git-Stand 44330f2, src/ui/practice.ts und das Sitzungsende in src/ui/pages.ts): Kopfzeile mit
// ×, Fortschrittsbalken und Zähler; oben die Frage (Note bzw. Griffbild), darunter die Antworten in einer Zeile
// und „Weiß nicht“. Richtig: Häkchen, nach kurzer Zeit (oder einem Tipp) weiter. Falsch: Feld mit der
// richtigen Lösung über den Antworten, „Weiter“. Neue Töne werden beim ersten Mal vorgestellt.
// Ohne Mikrofon, ohne Vorspielen, ohne Stufen (docs/app-liederbuch.md).

import { fluteSvg } from "../music/flute";
import { GRIP_TIPS, introSentence } from "../music/hints";
import { choicesFor, currentNew, nextStep, practicePool, QUESTION, upcomingNew, recordAnswer, SESSION_CARDS, type CardKind, type Step } from "../music/learn";
import { joinNames, nameHtml, nameText } from "../music/names";
import { CHART, note } from "../music/notes";
import { staffRange, staffSvg } from "../music/staff";
import type { Learn } from "../store/data";
import { ICON_CHECK, ICON_X, pressGuard, topbar, type Ctx, type View } from "./common";

/** Nach „Richtig“ so lange stehen lassen, dass man die Bestätigung in Ruhe sieht (Tippen geht schneller) */
const AUTO_NEXT_MS = 1800;

/** kleines Häkchen am richtigen Antwortknopf (wie früher) */
const TICK = `<span class="okmark" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 14 14"><path d="M3 7.4l2.6 2.6L11 4.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;

/** Notenbereich der Fragen: alle Töne der Grifftabelle, damit die Note nicht springt */
const RANGE = staffRange(CHART.map((n) => n.id));

function flute(id: string): string {
  return fluteSvg(note(id).fingering, `Griffbild ${nameText(id)}`);
}

type Phase = "choose" | "practice" | "done";

interface Run {
  step: Step | null;
  /** beantwortete Karten */
  graded: number;
  correct: number;
  difficult: Set<string>;
  learned: string[];
}

function learnOf(ctx: Ctx): Learn {
  return (ctx.data.learn ??= { known: [], streak: {} });
}

export const learnView: View = (root, ctx) => {
  let phase: Phase = ctx.data.learn ? "practice" : "choose";
  let run: Run = newRun();
  let timer = 0;
  let advanceArmed = false;
  let lastCard: { id: string; kind?: CardKind } | null = null;

  function newRun(): Run {
    return { step: null, graded: 0, correct: 0, difficult: new Set(), learned: [] };
  }

  const pool = () => practicePool(learnOf(ctx).known);

  function clearTimer() {
    window.clearTimeout(timer);
    advanceArmed = false;
  }

  // ------------------------------------------------------------ Töne wählen
  function renderChoose() {
    const known = new Set(ctx.data.learn?.known ?? []);
    const chip = (id: string) => `<button class="chip notechip" data-note="${id}" aria-pressed="${known.has(id)}" aria-label="${nameText(id)}">${nameHtml(id)}</button>`;
    const plain = CHART.filter((n) => n.alter === 0);
    const half = CHART.filter((n) => n.alter !== 0);
    root.innerHTML = `
<main class="screen page learnpick" data-phase="choose">
  ${topbar("Töne auswählen")}
  <p class="help">Tippe die Töne an, die du schon sicher kannst – Note, Name und Griff. Geübt werden dann die übrigen.</p>
  <div class="quick">
    <button class="pilltog" data-act="none">Ich kann noch keinen</button>
    <button class="pilltog" data-act="plain">Alle ohne Vorzeichen</button>
  </div>
  <p class="flab">Ohne Vorzeichen</p>
  <div class="chips notechips" data-testid="plain-notes">${plain.map((n) => chip(n.id)).join("")}</div>
  <p class="flab">Halbtöne (mit ♯ oder ♭)</p>
  <div class="chips notechips" data-testid="half-notes">${half.map((n) => chip(n.id)).join("")}</div>
  <p class="help" data-testid="pool-info">${poolInfo()}</p>
  <div class="spacer"></div>
  <button class="big" data-act="start">Üben</button>
</main>`;
    const l = learnOf(ctx);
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
    on("none", () => {
      l.known = [];
      ctx.save();
      renderChoose();
    });
    on("plain", () => {
      l.known = CHART.filter((n) => n.alter === 0).map((n) => n.id);
      ctx.save();
      renderChoose();
    });
    on("start", () => {
      ctx.save();
      startRun();
    });
  }

  function poolInfo(): string {
    const known = ctx.data.learn?.known ?? [];
    const now = currentNew(known);
    if (!now.length) return "Du kannst alle Töne – geübt werden dann alle zur Wiederholung.";
    const next = upcomingNew(known);
    return `Als Nächstes: ${joinNames(now)}${next.length ? `, danach ${joinNames(next)}` : ""}. Die übrigen Töne kommen Schritt für Schritt, sobald diese sitzen.`;
  }

  // ------------------------------------------------------------ Üben
  function startRun() {
    phase = "practice";
    run = newRun();
    lastCard = null;
    advance();
  }

  function advance() {
    clearTimer();
    if (run.graded >= SESSION_CARDS) return finish();
    run.step = nextStep(pool(), learnOf(ctx).streak, lastCard, Math.random, learnOf(ctx).known);
    render();
  }

  function finish() {
    clearTimer();
    phase = "done";
    render();
  }

  function header(label: string): string {
    const pct = Math.round((run.graded / SESSION_CARDS) * 100);
    return (
      `<div class="barrow"><button class="iconbtn x" data-act="close" aria-label="Üben beenden">${ICON_X}</button>` +
      `<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${SESSION_CARDS}" aria-valuenow="${run.graded}"><i style="width:${pct}%"></i></div>` +
      `<span class="count" data-testid="count">${label}</span></div>`
    );
  }

  function bindCommon(main: HTMLElement) {
    main.querySelector('[data-act="close"]')!.addEventListener("click", (e) => {
      e.stopPropagation();
      if (run.graded > 0) finish();
      else ctx.go("#/");
    });
    // Nach „Richtig“: Tippen irgendwo geht schneller weiter
    main.addEventListener("click", (e) => {
      if (advanceArmed && !(e.target as HTMLElement).closest('[data-act="close"]')) advance();
    });
  }

  function renderIntro(id: string) {
    const tip = GRIP_TIPS[id];
    root.innerHTML = `
<main class="screen fit prac intro" data-step="intro" data-note="${id}">
  ${header("Neuer Ton")}
  <div class="stage">${staffSvg(id, { range: RANGE, label: `Note ${nameText(id)}` })}<p class="q">Ein neuer Ton</p></div>
  <div class="answer">
    <div class="panel neutral" data-testid="panel"><div class="fl">${flute(id)}</div><div class="txt">
      <span class="newtag">Neu</span><span class="name">${nameHtml(id)}</span>
      <span class="sub">${introSentence(id)}</span>${tip ? `<span class="tip">${tip}</span>` : ""}
    </div></div>
    <button class="go" data-act="intro-ok">Verstanden</button>
  </div>
</main>`;
    const main = root.querySelector("main")!;
    bindCommon(main);
    const pressedHere = pressGuard(main);
    const ok = main.querySelector('[data-act="intro-ok"]')!;
    ok.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!pressedHere(e, ok)) return;
      const l = learnOf(ctx);
      l.streak[id] ??= 0; // vorgestellt
      ctx.save();
      lastCard = { id };
      advance();
    });
  }

  function renderCard(st: Extract<Step, { type: "card" }>) {
    const { id, kind, choices } = st;
    const stage = kind === "note" ? `<div class="flbig">${flute(id)}</div>` : staffSvg(id, { range: RANGE, label: "Note" });
    let btns: string;
    if (kind === "name") {
      btns = `<div class="btns">${choices.map((c) => `<button data-choice="${c}" aria-label="${nameText(c)}">${nameHtml(c)}</button>`).join("")}</div>`;
    } else if (kind === "griff") {
      btns = `<div class="btns fing">${choices.map((c, i) => `<button data-choice="${c}" aria-label="Griff ${i + 1}">${fluteSvg(note(c).fingering, `Griff ${i + 1}`)}</button>`).join("")}</div>`;
    } else {
      const r = staffRange(choices);
      btns = `<div class="btns staffs">${choices
        .map((c, i) => `<button data-choice="${c}" aria-label="Note ${i + 1}">${staffSvg(c, { variant: "narrow", range: r, label: `Note ${i + 1}` })}</button>`)
        .join("")}</div>`;
    }
    // Rückmeldung ohne Verschieben: „Richtig“ ersetzt nur die Zeile „Weiß nicht“ (gleiche Höhe),
    // „Falsch“ legt sich als .slot über die Antworten.
    root.innerHTML = `
<main class="screen fit prac ask kind-${kind}" data-step="card" data-kind="${kind}" data-note="${id}">
  ${header(`${run.graded + 1} von ${SESSION_CARDS}`)}
  <div class="stage">${stage}<p class="q">${QUESTION[kind]}</p></div>
  <div class="answer">${btns}<div class="idkrow" aria-live="polite"><button class="textbtn" data-act="idk">Weiß nicht</button></div><div class="slot" aria-live="polite"></div></div>
</main>`;
    const main = root.querySelector("main")!;
    bindCommon(main);
    const pressedHere = pressGuard(main);
    const slot = main.querySelector(".slot")!;
    const idkRow = main.querySelector(".idkrow")!;
    let answered = false;

    const setPhase = (p: "ok" | "err") => {
      main.classList.remove("ask");
      main.classList.add(p);
    };
    const markButtons = (chosen: string | null) => {
      main.querySelectorAll<HTMLButtonElement>(".btns button").forEach((b) => {
        b.disabled = true;
        const c = b.dataset.choice;
        if (c === id) {
          b.classList.add("right");
          b.insertAdjacentHTML("beforeend", TICK);
        } else b.classList.add("dim");
        if (c === chosen && c !== id) b.classList.add("chosen");
      });
    };
    const grade = (right: boolean) => {
      answered = true;
      run.graded++;
      if (right) run.correct++;
      else run.difficult.add(id);
      if (recordAnswer(learnOf(ctx), id, right)) run.learned.push(id);
      lastCard = { id, kind };
      ctx.save();
    };
    const errPanel = (head: string) => {
      // Nur der richtige Name, mittig; wo die Antwort ein Bild ist, bleibt sie als Bild daneben
      const pic = kind === "griff" ? `<div class="fl">${flute(id)}</div>` : kind === "note" ? `<div class="fl st">${staffSvg(id, { variant: "narrow", label: `Note ${nameText(id)}` })}</div>` : "";
      return (
        `<div class="panel err center${pic ? "" : " solo"}" data-testid="panel">${pic}<div class="txt"><span class="head">${head}</span>` +
        `<span class="name">${nameHtml(id)}</span></div></div><button class="go" data-act="next">Weiter</button>`
      );
    };
    const showErr = (head: string) => {
      setPhase("err");
      slot.innerHTML = errPanel(head);
      const go = slot.querySelector<HTMLButtonElement>('[data-act="next"]')!;
      go.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!pressedHere(e, go)) return;
        advance();
      });
      go.focus({ preventScroll: true });
    };

    main.querySelectorAll<HTMLButtonElement>(".btns button").forEach((b) =>
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        if (answered || !pressedHere(e, b)) return;
        const c = b.dataset.choice!;
        const ok = c === id;
        grade(ok);
        markButtons(c);
        if (ok) {
          setPhase("ok");
          slot.innerHTML = "";
          idkRow.innerHTML = `<span class="okline" data-testid="panel">${ICON_CHECK}<span>Richtig</span><span class="name">${nameHtml(id)}</span></span>`;
          timer = window.setTimeout(advance, AUTO_NEXT_MS);
          advanceArmed = true;
        } else showErr("Nicht ganz");
      }),
    );
    const idkBtn = main.querySelector('[data-act="idk"]')!;
    idkBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (answered || !pressedHere(e, idkBtn)) return;
      grade(false);
      markButtons(null);
      showErr("Auflösung");
    });
  }

  // ------------------------------------------------------------ Auswertung (wie das frühere Sitzungsende)
  function renderDone() {
    const allRight = run.graded > 0 && run.correct === run.graded;
    const known = ctx.data.learn?.known.length ?? 0;
    const difficult = CHART.map((n) => n.id).filter((id) => run.difficult.has(id));
    root.innerHTML = `
<main class="screen summary" data-phase="done">
  <h1>${allRight ? "Wunderbar" : "Geschafft"}</h1>
  <section class="block"><span class="num" data-testid="score">${run.correct} von ${run.graded}</span><span class="lbl">richtig</span></section>
  <section class="block">${
    difficult.length
      ? `<span class="lbl">Schwierig waren</span><span class="v" data-testid="difficult">${joinNames(difficult)}</span>`
      : run.graded
        ? `<span class="v">Alles ohne Fehler.</span>`
        : ""
  }</section>
  ${run.learned.length ? `<div class="new" data-testid="learned"><span class="soft">Fünfmal hintereinander richtig</span><span class="v">Neu gelernt: ${joinNames(run.learned)}</span></div>` : ""}
  <p class="soft" data-testid="known-count">Du kannst ${known} von ${CHART.length} Tönen.${
    currentNew(ctx.data.learn?.known ?? []).length ? ` Als Nächstes: ${joinNames(currentNew(ctx.data.learn?.known ?? []))}.` : ""
  }</p>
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
      if (pressedHere(e, again)) startRun();
    });
    const choose = main.querySelector('[data-act="choose"]')!;
    choose.addEventListener("click", (e) => {
      if (!pressedHere(e, choose)) return;
      phase = "choose";
      render();
    });
  }

  function render() {
    if (phase === "choose") return renderChoose();
    if (phase === "done") return renderDone();
    const st = run.step;
    if (!st) return advance();
    if (st.type === "intro") renderIntro(st.id);
    else renderCard(st);
  }

  if (phase === "practice") startRun();
  else render();
  // Für automatische Tests und Bildschirmfotos: einen bestimmten Schritt zeigen
  (window as unknown as { __learnCard: unknown }).__learnCard = (kind: CardKind | "intro", id: string, choices?: string[]) => {
    clearTimer();
    phase = "practice";
    run.step = kind === "intro" ? { type: "intro", id } : { type: "card", kind, id, choices: choices ?? choicesFor(id, kind, Math.random, 4, pool()) };
    render();
  };
  return () => clearTimer();
};
