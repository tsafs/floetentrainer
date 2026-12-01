// Menüpunkte „Übungen“ (#/uebungen) und „Tonleitern“ (#/tonleitern): Listen, deren Einträge sich wie Lieder
// öffnen (#/lied/<Kennung>, mit Vorspielen, Tempo, Tonart, Wiederholen, Griff). Filter als Chips; was gewählt
// ist, bleibt während der Sitzung erhalten. Das Doppelhäkchen „kann ich“ gilt wie bei Liedern.

import { midiNameHtml } from "../music/names";
import { allExercises, EXERCISE_CATEGORIES, EXERCISE_LEVELS, exerciseSongById, type ExerciseEntry } from "../songs/exercises";
import { allScales, SCALE_KEYS, scaleSongById, type ScaleEntry } from "../songs/scales";
import type { Song } from "../songs/model";
import { isKnown, toggleKnown } from "../store/data";
import { esc, ICON_KNOWN, topbar, type Ctx, type View } from "./common";

function rangeOf(song: Song | null): string {
  return song ? `<span class="rng">${midiNameHtml(song.range.low.midi)}–${midiNameHtml(song.range.high.midi)}</span>` : "";
}

function knownBtn(ctx: Ctx, id: string, title: string): string {
  const on = isKnown(ctx.data, id);
  return `<button class="knownbtn" data-known="${esc(id)}" aria-pressed="${on}" aria-label="${on ? "Kann ich – zurücknehmen" : "Als „kann ich“ markieren"}: ${esc(title)}" title="Kann ich">${ICON_KNOWN}</button>`;
}

function chip(group: string, value: string, label: string, on: boolean): string {
  return `<button class="chip" data-chip="${group}" data-v="${esc(value)}" aria-pressed="${on}">${esc(label)}</button>`;
}

/** Klicks auf „kann ich“ in einer Liste */
function bindKnown(main: HTMLElement, ctx: Ctx) {
  main.addEventListener("click", (e) => {
    const b = (e.target as Element).closest?.("button.knownbtn") as HTMLButtonElement | null;
    if (!b) return;
    const on = toggleKnown(ctx.data, b.dataset.known!);
    ctx.save();
    b.setAttribute("aria-pressed", String(on));
  });
}

/** Zurück von einer Übung oder Tonleiter: an derselben Stelle der Liste */
const scrolls: Record<string, number> = {};

// ---------------------------------------------------------------- Übungen

const exFilter = { categories: [] as string[], levels: [] as string[] };

export const exercisesView: View = (root, ctx) => {
  const all = allExercises();
  root.innerHTML = `
<main class="screen page library collection" data-testid="exercises">
  ${topbar("Übungen")}
  <p class="help">Längere Übungen nach gängiger Praxis: lange Töne, Bindungen, Sprünge, Zunge, Rhythmus von langsam bis schnell, Gabelgriffe, hohe Töne, Dreiklänge und melodische Übungen. Öffnen wie ein Lied – mit Vorspielen, Tempo, Wiederholen und Griff.</p>
  <div class="fpanel filters">
    <p class="flab">Bereich</p>
    <div class="chips" role="group" aria-label="Bereich">${EXERCISE_CATEGORIES.map((c) => chip("categories", c, c, exFilter.categories.includes(c))).join("")}</div>
    <p class="flab">Schwierigkeit</p>
    <div class="chips" role="group" aria-label="Schwierigkeit">${EXERCISE_LEVELS.map((l) => chip("levels", l, l, exFilter.levels.includes(l))).join("")}</div>
  </div>
  <div class="listbox" data-testid="exercise-list"></div>
</main>`;
  const main = root.querySelector("main") as HTMLElement;
  const box = main.querySelector(".listbox") as HTMLElement;
  const row = (e: ExerciseEntry) => {
    const song = exerciseSongById(e.id);
    return (
      `<li class="songrow" data-song="${esc(e.id)}"><a href="#/lied/${encodeURIComponent(e.id)}"><span class="st">${esc(e.title)}</span>` +
      `<span class="sm"><span class="cmp">${esc(e.level)}</span>${song ? `<span>${esc(song.keyName)}</span>` : ""}${rangeOf(song)}</span></a>${knownBtn(ctx, e.id, e.title)}</li>`
    );
  };
  const draw = () => {
    const shown = all.filter((e) => (!exFilter.categories.length || exFilter.categories.includes(e.category)) && (!exFilter.levels.length || exFilter.levels.includes(e.level)));
    const groups = EXERCISE_CATEGORIES.map((c) => ({ c, es: shown.filter((e) => e.category === c) })).filter((g) => g.es.length);
    box.innerHTML = groups.length
      ? groups.map((g) => `<h3 class="grouph">${esc(g.c)} <span class="soft">${g.es.length}</span></h3><ul class="songs">${g.es.map(row).join("")}</ul>`).join("")
      : `<p class="help">Keine Übung passt zu den Filtern.</p>`;
  };
  draw();
  main.querySelectorAll<HTMLButtonElement>("button.chip").forEach((b) =>
    b.addEventListener("click", () => {
      const list = exFilter[b.dataset.chip as "categories" | "levels"];
      const v = b.dataset.v!;
      const i = list.indexOf(v);
      if (i >= 0) list.splice(i, 1);
      else list.push(v);
      b.setAttribute("aria-pressed", String(i < 0));
      draw();
    }),
  );
  bindKnown(main, ctx);
  if (scrolls.uebungen) window.scrollTo(0, scrolls.uebungen);
  return () => {
    scrolls.uebungen = window.scrollY;
  };
};

// ---------------------------------------------------------------- Tonleitern

const scFilter = { modes: [] as string[], kinds: [] as string[] };
const SC_KIND_CHIPS: [string, string][] = [
  ["tonleiter", "Tonleiter"],
  ["harmonisch", "Moll harmonisch"],
  ["melodisch", "Moll melodisch"],
  ["dreiklaenge", "Dreiklänge"],
  ["terzen", "Terzen"],
];

/** „2 ♯“ / „3 ♭“ / „ohne Vorzeichen“ */
function sigText(fifths: number): string {
  if (!fifths) return "ohne Vorzeichen";
  return `${Math.abs(fifths)} ${fifths > 0 ? "♯" : "♭"}`;
}

export const scalesView: View = (root, ctx) => {
  const all = allScales();
  root.innerHTML = `
<main class="screen page library collection" data-testid="scales">
  ${topbar("Tonleitern")}
  <p class="help">Dur- und Molltonleitern, die auf der Sopranflöte liegen, dazu Dreiklänge und Terzen – im Quintenzirkel geordnet. Jede erst langsam in Vierteln, dann schneller in Achteln.</p>
  <div class="fpanel filters">
    <div class="chips" role="group" aria-label="Tongeschlecht">${chip("modes", "dur", "Dur", scFilter.modes.includes("dur"))}${chip("modes", "moll", "Moll", scFilter.modes.includes("moll"))}</div>
    <div class="chips" role="group" aria-label="Art">${SC_KIND_CHIPS.map(([v, l]) => chip("kinds", v, l, scFilter.kinds.includes(v))).join("")}</div>
  </div>
  <div class="listbox" data-testid="scale-list"></div>
</main>`;
  const main = root.querySelector("main") as HTMLElement;
  const box = main.querySelector(".listbox") as HTMLElement;
  const label = (e: ScaleEntry) => e.title.replace(/^[^:]+:\s*/, "");
  const row = (e: ScaleEntry) => {
    const song = scaleSongById(e.id);
    return (
      `<li class="songrow" data-song="${esc(e.id)}"><a href="#/lied/${encodeURIComponent(e.id)}"><span class="st">${esc(label(e))}</span>` +
      `<span class="sm">${rangeOf(song)}${e.octaves === 2 && (e.kind === "tonleiter" || e.kind === "harmonisch" || e.kind === "melodisch") ? "<span>zwei Oktaven</span>" : ""}</span></a>${knownBtn(ctx, e.id, e.title)}</li>`
    );
  };
  const draw = () => {
    const shown = all.filter((e) => (!scFilter.modes.length || scFilter.modes.includes(e.key.mode)) && (!scFilter.kinds.length || scFilter.kinds.includes(e.kind)));
    const groups = SCALE_KEYS.map((k) => ({ k, es: shown.filter((e) => e.key === k) })).filter((g) => g.es.length);
    box.innerHTML = groups.length
      ? groups
          .map((g) => `<h3 class="grouph">${esc(g.k.name)}-${g.k.mode === "dur" ? "Dur" : "Moll"} <span class="soft">${sigText(g.k.fifths)}</span></h3><ul class="songs">${g.es.map(row).join("")}</ul>`)
          .join("")
      : `<p class="help">Nichts passt zu den Filtern.</p>`;
  };
  draw();
  main.querySelectorAll<HTMLButtonElement>("button.chip").forEach((b) =>
    b.addEventListener("click", () => {
      const list = scFilter[b.dataset.chip as "modes" | "kinds"];
      const v = b.dataset.v!;
      const i = list.indexOf(v);
      if (i >= 0) list.splice(i, 1);
      else list.push(v);
      b.setAttribute("aria-pressed", String(i < 0));
      draw();
    }),
  );
  bindKnown(main, ctx);
  if (scrolls.tonleitern) window.scrollTo(0, scrolls.tonleitern);
  return () => {
    scrolls.tonleitern = window.scrollY;
  };
};

/** Übung oder Tonleiter zu einer Kennung (für die Liedseite) */
export function extraSongById(id: string): { song: Song; back: string; note: string } | null {
  if (id.startsWith("tl-")) {
    const song = scaleSongById(id);
    const e = allScales().find((x) => x.id === id);
    return song && e ? { song, back: "#/tonleitern", note: /^N:\s*(.+)$/m.exec(e.abc)?.[1] ?? "" } : null;
  }
  if (id.startsWith("ub-")) {
    const song = exerciseSongById(id);
    const e = allExercises().find((x) => x.id === id);
    return song && e ? { song, back: "#/uebungen", note: e.note } : null;
  }
  return null;
}
