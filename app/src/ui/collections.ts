// Menüpunkte „Übungen“ (#/uebungen) und „Tonleitern“ (#/tonleitern), aufgebaut wie das Liederbuch:
// oben die Favoriten als Kacheln, darunter alle Einträge mit Suche und Filter-Chips (hinter dem
// Filter-Knopf). Jede Zeile hat „kann ich“ und einen Stern. Einträge öffnen sich wie Lieder
// (#/lied/<Kennung>, mit Vorspielen, Tempo, Tonart, Wiederholen, Griff). „Zuletzt gespielt“ gibt es hier
// bewusst nicht: Was man gerade übt, markiert man als Favorit. Suche, Filter und Scrollstand bleiben
// während der Sitzung erhalten.

import { midiNameHtml } from "../music/names";
import { fold } from "../songs/catalog";
import { allExercises, EXERCISE_CATEGORIES, EXERCISE_LEVELS, exerciseSongById } from "../songs/exercises";
import { allScales, SCALE_KEYS, scaleSongById, type ScaleEntry } from "../songs/scales";
import type { Song } from "../songs/model";
import { isFav, isKnown, toggleFav, toggleKnown } from "../store/data";
import { esc, ICON_KNOWN, topbar, type Ctx, type View } from "./common";
import { ICON_FILTER, ICON_SEARCH, ICON_STAR } from "./home";

function rangeOf(song: Song | null): string {
  return song ? `<span class="rng">${midiNameHtml(song.range.low.midi)}–${midiNameHtml(song.range.high.midi)}</span>` : "";
}

function chip(group: string, value: string, label: string, on: boolean): string {
  return `<button class="chip" data-chip="${group}" data-v="${esc(value)}" aria-pressed="${on}">${esc(label)}</button>`;
}

/** Ein Eintrag der Liste (Übung oder Tonleiter) */
interface Item {
  id: string;
  /** voller Titel (Kacheln, Beschriftung der Knöpfe) */
  title: string;
  /** Titel in der Zeile (bei Tonleitern ohne die Tonart, die steht in der Überschrift) */
  label: string;
  /** Text unter dem Titel (schon HTML) */
  sub: string;
  /** Gruppe (Überschrift) */
  group: string;
  /** zusätzlich durchsuchte Wörter */
  words: string;
  /** Merkmale für die Filter: Gruppe der Chips → Wert */
  tags: Record<string, string>;
}

interface FilterGroup {
  key: string;
  /** Beschriftung über den Chips (leer: ohne) */
  label: string;
  /** Name der Gruppe für Screenreader, wenn label leer ist */
  aria?: string;
  chips: [string, string][];
}

interface CollectionDef {
  /** Schlüssel (Scrollstand, Zustand) und Seiten-Kennung */
  key: string;
  testid: string;
  title: string;
  /** „Alle Übungen“ */
  allTitle: string;
  intro: string;
  placeholder: string;
  favHelp: string;
  empty: string;
  items: () => Item[];
  /** Gruppen in fester Reihenfolge: Kennung → Überschrift (HTML) */
  groups: () => { id: string; html: string }[];
  /** Anzahl hinter der Gruppenüberschrift zeigen */
  groupCount: boolean;
  filters: FilterGroup[];
}

interface PageState {
  query: string;
  sel: Record<string, string[]>;
  panel: boolean;
  scroll: number;
}
const states: Record<string, PageState> = {};

function knownBtn(ctx: Ctx, it: Item): string {
  const on = isKnown(ctx.data, it.id);
  return `<button class="knownbtn" data-known="${esc(it.id)}" aria-pressed="${on}" aria-label="${on ? "Kann ich – zurücknehmen" : "Als „kann ich“ markieren"}: ${esc(it.title)}" title="Kann ich">${ICON_KNOWN}</button>`;
}

function starBtn(ctx: Ctx, it: Item): string {
  const on = isFav(ctx.data, it.id);
  return `<button class="favbtn" data-fav="${esc(it.id)}" aria-pressed="${on}" aria-label="${on ? "Aus den Favoriten nehmen" : "Zu den Favoriten"}: ${esc(it.title)}">${ICON_STAR}</button>`;
}

function collectionView(def: CollectionDef): View {
  const view: View = (root, ctx) => {
    const st = (states[def.key] ??= { query: "", sel: Object.fromEntries(def.filters.map((f) => [f.key, []])), panel: false, scroll: 0 });
    const all = def.items();
    const favs = all.filter((it) => isFav(ctx.data, it.id));
    root.innerHTML = `
<main class="screen page library collection" data-testid="${def.testid}s">
  ${topbar(def.title)}
  <p class="help">${def.intro}</p>
  <section class="favs" data-testid="favs" aria-labelledby="h-favs">
    <h2 id="h-favs">Favoriten</h2>
    ${
      favs.length
        ? `<ul class="tiles">${favs.map((it) => `<li class="tile" data-song="${esc(it.id)}"><a href="#/lied/${encodeURIComponent(it.id)}"><span class="tt">${esc(it.title)}</span></a></li>`).join("")}</ul>`
        : `<p class="help">${def.favHelp}</p>`
    }
  </section>
  <section class="all" aria-labelledby="h-all">
    <h2 id="h-all">${def.allTitle} <span class="cnt" data-testid="count"></span></h2>
    <div class="tools">
      <label class="search">${ICON_SEARCH}<input type="search" placeholder="${esc(def.placeholder)}" aria-label="${esc(def.title)} suchen" data-testid="search" value="${esc(st.query)}" autocomplete="off" spellcheck="false"></label>
      <button class="toolbtn" data-act="filters" aria-expanded="${st.panel}" aria-controls="filters" aria-label="Filter" title="Filter">${ICON_FILTER}<b class="fcount" data-testid="filter-count"></b></button>
    </div>
    <div class="fpanel filters" id="filters"${st.panel ? "" : " hidden"}>
      ${def.filters
        .map(
          (f) =>
            (f.label ? `<p class="flab">${esc(f.label)}</p>` : "") +
            `<div class="chips" role="group" aria-label="${esc(f.label || f.aria || "")}">${f.chips.map(([v, l]) => chip(f.key, v, l, st.sel[f.key].includes(v))).join("")}</div>`,
        )
        .join("")}
      <button class="textbtn" data-act="reset-filters">Filter zurücksetzen</button>
    </div>
    <div class="listbox" data-testid="${def.testid}-list"></div>
  </section>
</main>`;
    const main = root.querySelector("main") as HTMLElement;
    const box = main.querySelector(".listbox") as HTMLElement;
    const cnt = main.querySelector(".cnt") as HTMLElement;
    const fcount = main.querySelector(".fcount") as HTMLElement;
    const filterBtn = main.querySelector('[data-act="filters"]') as HTMLButtonElement;
    const panel = main.querySelector(".filters") as HTMLElement;
    const hay = new Map(all.map((it) => [it.id, fold(`${it.title} ${it.group} ${it.words}`)]));

    const row = (it: Item) =>
      `<li class="songrow" data-song="${esc(it.id)}"><a href="#/lied/${encodeURIComponent(it.id)}"><span class="st">${esc(it.label)}</span>` +
      `<span class="sm">${it.sub}</span></a>${knownBtn(ctx, it)}${starBtn(ctx, it)}</li>`;

    const draw = () => {
      const q = fold(st.query.trim());
      const words = q ? q.split(/\s+/) : [];
      const shown = all.filter(
        (it) => def.filters.every((f) => !st.sel[f.key].length || st.sel[f.key].includes(it.tags[f.key])) && words.every((w) => hay.get(it.id)!.includes(w)),
      );
      const active = def.filters.reduce((n, f) => n + st.sel[f.key].length, 0);
      fcount.textContent = active ? String(active) : "";
      filterBtn.classList.toggle("active", active > 0);
      cnt.textContent = shown.length === all.length ? String(all.length) : `${shown.length} von ${all.length}`;
      const groups = def
        .groups()
        .map((g) => ({ g, its: shown.filter((it) => it.group === g.id) }))
        .filter((x) => x.its.length);
      box.innerHTML = groups.length
        ? groups.map((x) => `<h3 class="grouph">${x.g.html}${def.groupCount ? ` <span class="soft">${x.its.length}</span>` : ""}</h3><ul class="songs">${x.its.map(row).join("")}</ul>`).join("")
        : `<p class="help empty">${def.empty}${q ? ` zu „${esc(st.query.trim())}“` : ""}.${active ? " Vielleicht einen Filter abwählen?" : ""}</p>`;
    };
    draw();

    // Suche: sofort filtern, ohne die Seite neu zu zeichnen (Tastatur bleibt offen)
    const search = main.querySelector<HTMLInputElement>('input[type="search"]')!;
    search.addEventListener("input", () => {
      st.query = search.value;
      draw();
    });
    search.addEventListener("keydown", (e) => {
      if (e.key === "Enter") search.blur();
    });
    filterBtn.addEventListener("click", () => {
      st.panel = !st.panel;
      panel.hidden = !st.panel;
      filterBtn.setAttribute("aria-expanded", String(st.panel));
    });

    main.addEventListener("click", (e) => {
      const t = e.target as Element;
      const c = t.closest?.("button.chip[data-chip]") as HTMLButtonElement | null;
      if (c) {
        const f = def.filters.find((x) => x.key === c.dataset.chip)!;
        const set = new Set(st.sel[f.key]);
        const v = c.dataset.v!;
        if (set.has(v)) set.delete(v);
        else set.add(v);
        st.sel[f.key] = f.chips.map(([x]) => x).filter((x) => set.has(x));
        c.setAttribute("aria-pressed", String(set.has(v)));
        draw();
        return;
      }
      if (t.closest?.('[data-act="reset-filters"]')) {
        for (const f of def.filters) st.sel[f.key] = [];
        panel.querySelectorAll("button.chip").forEach((b) => b.setAttribute("aria-pressed", "false"));
        draw();
        return;
      }
      const kb = t.closest?.("button.knownbtn") as HTMLButtonElement | null;
      if (kb) {
        const on = toggleKnown(ctx.data, kb.dataset.known!);
        ctx.save();
        kb.setAttribute("aria-pressed", String(on));
        return;
      }
      const fb = t.closest?.("button.favbtn") as HTMLButtonElement | null;
      if (fb) {
        toggleFav(ctx.data, fb.dataset.fav!);
        ctx.save();
        // ganze Seite neu (Kacheln oben ändern sich), Scrollstand halten
        const y = window.scrollY;
        view(root, ctx);
        window.scrollTo(0, y);
      }
    });

    if (st.scroll) {
      const y = st.scroll;
      requestAnimationFrame(() => window.scrollTo(0, y));
      window.scrollTo(0, y);
    }
    return () => {
      st.scroll = window.scrollY;
    };
  };
  return view;
}

// ---------------------------------------------------------------- Übungen

export const exercisesView: View = collectionView({
  key: "uebungen",
  testid: "exercise",
  title: "Übungen",
  allTitle: "Alle Übungen",
  intro:
    "Längere Übungen nach gängiger Praxis: lange Töne, Bindungen, Sprünge, Zunge, Rhythmus von langsam bis schnell, Gabelgriffe, hohe Töne, Dreiklänge und melodische Übungen. Öffnen wie ein Lied – mit Vorspielen, Tempo, Wiederholen und Griff.",
  placeholder: "Titel oder Bereich",
  favHelp: "Tippe bei einer Übung auf den Stern, dann steht sie hier zum schnellen Öffnen.",
  empty: "Keine Übung passt",
  items: () =>
    allExercises().map((e) => {
      const song = exerciseSongById(e.id);
      return {
        id: e.id,
        title: e.title,
        label: e.title,
        sub: `<span class="cmp">${esc(e.level)}</span>${song ? `<span>${esc(song.keyName)}</span>` : ""}${rangeOf(song)}`,
        group: e.category,
        words: e.level,
        tags: { categories: e.category, levels: e.level },
      };
    }),
  groups: () => EXERCISE_CATEGORIES.map((c) => ({ id: c, html: esc(c) })),
  groupCount: true,
  filters: [
    { key: "categories", label: "Bereich", chips: EXERCISE_CATEGORIES.map((c) => [c, c]) },
    { key: "levels", label: "Schwierigkeit", chips: EXERCISE_LEVELS.map((l) => [l, l]) },
  ],
});

// ---------------------------------------------------------------- Tonleitern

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

const keyName = (k: ScaleEntry["key"]) => `${k.name}-${k.mode === "dur" ? "Dur" : "Moll"}`;

export const scalesView: View = collectionView({
  key: "tonleitern",
  testid: "scale",
  title: "Tonleitern",
  allTitle: "Alle Tonleitern",
  intro:
    "Dur- und Molltonleitern, die auf der Sopranflöte liegen, dazu Dreiklänge und Terzen – im Quintenzirkel geordnet. Jede erst langsam in Vierteln, dann schneller in Achteln.",
  placeholder: "Tonart oder Art, z. B. „g-Moll“",
  favHelp: "Tippe bei einer Tonleiter auf den Stern, dann steht sie hier zum schnellen Öffnen.",
  empty: "Nichts passt",
  items: () =>
    allScales().map((e) => {
      const song = scaleSongById(e.id);
      const two = e.octaves === 2 && (e.kind === "tonleiter" || e.kind === "harmonisch" || e.kind === "melodisch");
      return {
        id: e.id,
        title: e.title,
        label: e.title.replace(/^[^:]+:\s*/, ""),
        sub: `${rangeOf(song)}${two ? "<span>zwei Oktaven</span>" : ""}`,
        group: keyName(e.key),
        words: `${SC_KIND_CHIPS.find(([v]) => v === e.kind)?.[1] ?? ""} ${e.key.mode}`,
        tags: { modes: e.key.mode, kinds: e.kind },
      };
    }),
  groups: () => SCALE_KEYS.map((k) => ({ id: keyName(k), html: `${esc(keyName(k))} <span class="soft">${sigText(k.fifths)}</span>` })),
  groupCount: false,
  filters: [
    { key: "modes", label: "", aria: "Tongeschlecht", chips: [["dur", "Dur"], ["moll", "Moll"]] },
    { key: "kinds", label: "", aria: "Art", chips: SC_KIND_CHIPS },
  ],
});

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
