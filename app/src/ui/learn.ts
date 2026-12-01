// Töne lernen (#/lernen, Menüpunkt): erst wählen, welche Töne sie schon kann, dann Karten zu den übrigen –
// Note → Name, Note → Griff, Griff → Name, Name → Note. Ohne Mikrofon, ohne Vorspielen, ohne Stufen.
// Nach SESSION_CARDS Karten kommt eine kurze Auswertung. Ein Ton, der LEARNED_STREAK-mal hintereinander
// richtig war, kommt zu den Tönen, die sie kann (docs/app-liederbuch.md).

import { fluteSvg } from "../music/flute";
import { CARD_LABEL, choicesFor, nextCard, practicePool, recordAnswer, SESSION_CARDS, type Card } from "../music/learn";
import { joinNames, nameHtml, nameText } from "../music/names";
import { CHART, note } from "../music/notes";
import { staffSvg } from "../music/staff";
import type { Learn } from "../store/data";
import { esc, topbar, type Ctx, type View } from "./common";

/** Zeit (ms), bis nach einer richtigen Antwort die nächste Karte kommt */
const NEXT_MS = 650;

type Phase = "choose" | "card" | "done";

interface Run {
  card: Card | null;
  n: number;
  right: number;
  answered: string | null;
  wrongNotes: Set<string>;
  learned: string[];
}

function learnOf(ctx: Ctx): Learn {
  return (ctx.data.learn ??= { known: [], streak: {} });
}

export const learnView: View = (root, ctx) => {
  let phase: Phase = ctx.data.learn ? "card" : "choose";
  let run: Run = newRun();
  let timer = 0;

  function newRun(): Run {
    return { card: null, n: 0, right: 0, answered: null, wrongNotes: new Set(), learned: [] };
  }

  const pool = () => practicePool(learnOf(ctx).known);

  // ------------------------------------------------------------ Töne wählen
  const chooseHtml = () => {
    const known = new Set(ctx.data.learn?.known ?? []);
    const chip = (id: string) => `<button class="chip notechip" data-note="${id}" aria-pressed="${known.has(id)}" aria-label="${nameText(id)}">${nameHtml(id)}</button>`;
    const plain = CHART.filter((n) => n.alter === 0);
    const half = CHART.filter((n) => n.alter !== 0);
    return `
  <p class="help">Tippe die Töne an, die du schon sicher kannst – Note, Name und Griff. Geübt werden dann die übrigen.</p>
  <div class="btnrow quick">
    <button class="pilltog" data-act="none">Ich kann noch keinen</button>
    <button class="pilltog" data-act="plain">Alle ohne Vorzeichen</button>
  </div>
  <p class="flab">Ohne Vorzeichen</p>
  <div class="chips notechips" data-testid="plain-notes">${plain.map((n) => chip(n.id)).join("")}</div>
  <p class="flab">Halbtöne (mit ♯ oder ♭)</p>
  <div class="chips notechips" data-testid="half-notes">${half.map((n) => chip(n.id)).join("")}</div>
  <p class="help" data-testid="pool-info"></p>
  <button class="big" data-act="start">Üben</button>`;
  };

  const poolInfo = () => {
    const known = ctx.data.learn?.known ?? [];
    const rest = CHART.length - known.length;
    return rest === 0 ? "Du kannst alle Töne – geübt werden dann alle zur Wiederholung." : `Geübt werden ${rest} Töne.`;
  };

  // ------------------------------------------------------------ Karte
  const questionHtml = (c: Card) => {
    const n = note(c.id);
    if (c.kind === "name" || c.kind === "grip") return `<div class="lq staffq">${staffSvg(c.id, { label: `Note ${nameText(c.id)}` })}</div>`;
    if (c.kind === "gripname") return `<div class="lq flq">${fluteSvg(n.fingering, "Griffbild")}</div>`;
    return `<div class="lq nameq">${nameHtml(c.id)}</div>`;
  };

  const choiceHtml = (c: Card, id: string) => {
    const state = run.answered === null ? "" : id === c.id ? " right" : id === run.answered ? " wrong" : " dim";
    const inner =
      c.kind === "grip"
        ? fluteSvg(note(id).fingering, `Griffbild ${nameText(id)}`)
        : c.kind === "note"
          ? staffSvg(id, { variant: "narrow", label: `Note ${nameText(id)}` })
          : nameHtml(id);
    const label = c.kind === "grip" ? `Griff ${run.answered !== null ? nameText(id) : ""}` : c.kind === "note" ? "Note" : nameText(id);
    return `<button class="lch ${c.kind}${state}" data-choice="${id}" aria-label="${esc(label)}"${run.answered !== null ? " disabled" : ""}>${inner}</button>`;
  };

  const cardHtml = () => {
    const c = run.card!;
    const wrong = run.answered !== null && run.answered !== c.id;
    return `
  <div class="lhead"><span class="lprog" data-testid="learn-progress">${run.n + 1} / ${SESSION_CARDS}</span><button class="textbtn" data-act="finish">Fertig</button></div>
  <p class="lask" data-testid="learn-ask">${CARD_LABEL[c.kind]}</p>
  ${questionHtml(c)}
  <div class="lchoices ${c.kind}" data-testid="learn-choices" data-kind="${c.kind}" data-note="${c.id}">${c.choices.map((id) => choiceHtml(c, id)).join("")}</div>
  ${
    wrong
      ? `<div class="lfb"><p class="msg err" data-testid="learn-feedback">Das war ${nameHtml(run.answered!)} – richtig ist ${nameHtml(c.id)}.</p>${
          c.kind !== "grip" && c.kind !== "gripname" ? `<div class="lgrip">${fluteSvg(note(c.id).fingering, `Griffbild ${nameText(c.id)}`)}</div>` : ""
        }<button class="big" data-act="next">Weiter</button></div>`
      : ""
  }`;
  };

  // ------------------------------------------------------------ Auswertung
  const doneHtml = () => {
    const known = ctx.data.learn?.known ?? [];
    return `
  <section class="ldone">
    <p class="lscore" data-testid="learn-score"><b>${run.right}</b> von ${run.n} richtig</p>
    ${run.learned.length ? `<p class="msg ok" data-testid="learn-learned">Neu gelernt: ${joinNames(run.learned)}</p>` : ""}
    ${run.wrongNotes.size ? `<p data-testid="learn-hard">Noch üben: ${joinNames(CHART.map((n) => n.id).filter((id) => run.wrongNotes.has(id)))}</p>` : run.n ? `<p>Alles richtig.</p>` : ""}
    <p class="help">Du kannst ${known.length} von ${CHART.length} Tönen.</p>
  </section>
  <button class="big" data-act="again">Weiter üben</button>
  <button class="big alt" data-act="choose">Töne auswählen</button>`;
  };

  // ------------------------------------------------------------ Zeichnen
  function render() {
    window.clearTimeout(timer);
    if (phase === "card" && !run.card) run.card = nextCard(pool(), learnOf(ctx).streak, null, Math.random);
    const body = phase === "choose" ? chooseHtml() : phase === "card" ? cardHtml() : doneHtml();
    const title = phase === "choose" ? "Töne auswählen" : "Töne lernen";
    root.innerHTML = `<main class="screen page learn" data-phase="${phase}">${topbar(title)}${body}</main>`;
    if (phase === "choose") root.querySelector<HTMLElement>('[data-testid="pool-info"]')!.textContent = poolInfo();
    bind();
  }

  function bind() {
    const on = (act: string, fn: () => void) => root.querySelector(`[data-act="${act}"]`)?.addEventListener("click", fn);
    if (phase === "choose") {
      const l = learnOf(ctx);
      root.querySelectorAll<HTMLButtonElement>("[data-note]").forEach((b) =>
        b.addEventListener("click", () => {
          const id = b.dataset.note!;
          const set = new Set(l.known);
          if (set.has(id)) set.delete(id);
          else set.add(id);
          l.known = CHART.map((n) => n.id).filter((x) => set.has(x));
          b.setAttribute("aria-pressed", String(set.has(id)));
          root.querySelector<HTMLElement>('[data-testid="pool-info"]')!.textContent = poolInfo();
          ctx.save();
        }),
      );
      on("none", () => {
        l.known = [];
        ctx.save();
        render();
      });
      on("plain", () => {
        l.known = CHART.filter((n) => n.alter === 0).map((n) => n.id);
        ctx.save();
        render();
      });
      on("start", () => {
        ctx.save();
        phase = "card";
        run = newRun();
        render();
      });
    } else if (phase === "card") {
      root.querySelectorAll<HTMLButtonElement>("[data-choice]").forEach((b) => b.addEventListener("click", () => answer(b.dataset.choice!)));
      on("next", () => advance());
      on("finish", () => {
        window.clearTimeout(timer);
        if (run.answered !== null) run.n++; // beantwortete Karte zählt mit
        phase = "done";
        render();
      });
    } else {
      on("again", () => {
        phase = "card";
        run = newRun();
        render();
      });
      on("choose", () => {
        phase = "choose";
        render();
      });
    }
  }

  function answer(id: string) {
    const c = run.card;
    if (!c || run.answered !== null) return;
    run.answered = id;
    const right = id === c.id;
    if (right) run.right++;
    else run.wrongNotes.add(c.id);
    if (recordAnswer(learnOf(ctx), c.id, right)) run.learned.push(c.id);
    ctx.save();
    render();
    if (right) timer = window.setTimeout(advance, NEXT_MS);
  }

  function advance() {
    window.clearTimeout(timer);
    run.n++;
    if (run.n >= SESSION_CARDS) {
      phase = "done";
      render();
      return;
    }
    run.card = nextCard(pool(), learnOf(ctx).streak, run.card, Math.random);
    run.answered = null;
    render();
  }

  render();
  // Für automatische Tests und Bildschirmfotos: eine bestimmte Karte zeigen
  (window as unknown as { __learnCard: unknown }).__learnCard = (kind: Card["kind"], id: string, choices?: string[]) => {
    phase = "card";
    run.card = { kind, id, choices: choices ?? choicesFor(id, kind, Math.random) };
    run.answered = null;
    render();
  };
  return () => window.clearTimeout(timer);
};
