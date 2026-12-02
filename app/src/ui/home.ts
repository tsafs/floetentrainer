// Startseite = Liederbuch (docs/app-liederbuch.md): oben Favoriten als Kacheln und die zuletzt gespielten
// Lieder, darunter alle Lieder mit Suche, Filter-Chips (Rubrik, Stimmung, Tempo) und Sortierung (Name,
// Komponist, Rubrik, Umfang, Schwierigkeit). Jede Zeile hat einen Stern für die Favoriten.
//
// Suche, Filter, Sortierung und Scrollstand bleiben erhalten, wenn sie ein Lied öffnet und zurückkommt
// (im Speicher der Seite; Filter und Sortierung zusätzlich als Bequemlichkeit im localStorage des Geräts –
// eigener Schlüssel, nicht in den Daten und nicht in der Sicherung).

import { midiNameHtml } from "../music/names";
import {
  arrange,
  catalog,
  emptyFilter,
  GENRE_LABEL,
  KNOWN_STATUSES,
  STATUS_LABEL,
  matches,
  MOOD_LABEL,
  SORT_LABEL,
  TEMPO_CLASSES,
  type CatalogEntry,
  type ListFilter,
  type SortKey,
  type TempoClass,
} from "../songs/catalog";
import { GENRES, MOODS, toggleFav, toggleKnown, type Genre, type Mood } from "../store/data";
import { esc, ICON_KNOWN, menuSlot, type View } from "./common";
import { takeListNote } from "./own-songs";

/** Schlüssel für Filter und Sortierung (Bequemlichkeit je Gerät) */
export const LIST_VIEW_KEY = "floetentrainer-liederbuch";

const SORTS: SortKey[] = ["name", "composer", "genre", "range"];

interface ListState {
  filter: ListFilter;
  sort: SortKey;
  /** offenes Feld unter der Suchzeile */
  panel: "filters" | "sort" | null;
}

/** Zustand der Liste während der Sitzung (Suche bleibt nur hier, nicht im localStorage) */
let state: ListState | null = null;
/** Scrollstand beim Verlassen der Seite */
let savedScroll = 0;

function loadState(): ListState {
  const s: ListState = { filter: emptyFilter(), sort: "name", panel: null };
  try {
    const v: unknown = JSON.parse(localStorage.getItem(LIST_VIEW_KEY) ?? "{}");
    if (typeof v === "object" && v !== null) {
      const o = v as Record<string, unknown>;
      if (typeof o.sort === "string" && (SORTS as string[]).includes(o.sort)) s.sort = o.sort as SortKey;
      const arr = <T extends string>(x: unknown, all: readonly T[]): T[] => (Array.isArray(x) ? all.filter((a) => x.includes(a)) : []);
      s.filter.genres = arr(o.genres, GENRES);
      s.filter.moods = arr(o.moods, MOODS);
      s.filter.tempos = arr(o.tempos, TEMPO_CLASSES);
      s.filter.favs = o.favs === true;
      s.filter.status = arr(o.status, KNOWN_STATUSES);
    }
  } catch {
    /* ohne Speicher: Standard */
  }
  return s;
}

function saveState(s: ListState): void {
  try {
    const f = s.filter;
    localStorage.setItem(LIST_VIEW_KEY, JSON.stringify({ sort: s.sort, genres: f.genres, moods: f.moods, tempos: f.tempos, favs: f.favs, status: f.status }));
  } catch {
    /* nicht schlimm */
  }
}

export const ICON_STAR = `<svg class="star" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 2.6l2.55 5.36 5.86.74-4.3 4.05 1.1 5.8L11 15.73l-5.2 2.82 1.1-5.8-4.3-4.05 5.86-.74z" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
export const ICON_SEARCH = `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.6" cy="7.6" r="5" fill="none" stroke-width="1.5"/><path d="M11.4 11.4l4.4 4.4" fill="none" stroke-width="1.5" stroke-linecap="round"/></svg>`;
const ICON_SORT = `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M5.5 3v12M2.8 12.3 5.5 15l2.7-2.7M12.5 15V3M9.8 5.7 12.5 3l2.7 2.7" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const ICON_FILTER = `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2.5 4.5h13M5 9h8M7.5 13.5h3" fill="none" stroke-width="1.5" stroke-linecap="round"/></svg>`;
const ICON_PLUS = `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3.5v13M3.5 10h13" fill="none" stroke-width="1.6" stroke-linecap="round"/></svg>`;

/** „d¹–e²“ */
export function rangeHtml(e: Pick<CatalogEntry, "low" | "high">): string {
  if (!e.low || !e.high) return "";
  return `<span class="rng">${midiNameHtml(e.low.midi)}–${midiNameHtml(e.high.midi)}</span>`;
}

function knownBtn(e: CatalogEntry): string {
  return `<button class="knownbtn" data-known="${esc(e.id)}" aria-pressed="${e.known}" aria-label="${e.known ? "Kann ich – zurücknehmen" : "Als „kann ich“ markieren"}: ${esc(e.title)}" title="Kann ich">${ICON_KNOWN}</button>`;
}

function starBtn(e: CatalogEntry): string {
  return `<button class="favbtn" data-fav="${esc(e.id)}" aria-pressed="${e.fav}" aria-label="${e.fav ? "Aus den Favoriten nehmen" : "Zu den Favoriten"}: ${esc(e.title)}">${ICON_STAR}</button>`;
}

function rowHtml(e: CatalogEntry): string {
  const sub = [e.composer ? `<span class="cmp">${esc(e.composer)}</span>` : "", rangeHtml(e)].filter(Boolean).join("");
  return (
    `<li class="songrow${e.song ? "" : " broken"}" data-song="${esc(e.id)}">` +
    `<a href="#/lied/${encodeURIComponent(e.id)}"><span class="st">${esc(e.title)}${e.own ? `<span class="own">eigen</span>` : ""}</span>` +
    (e.song ? `<span class="sm">${sub}</span>` : `<span class="sm warn" data-testid="unreadable">Lässt sich zurzeit nicht lesen</span>`) +
    `</a>${knownBtn(e)}${starBtn(e)}</li>`
  );
}

function tileHtml(e: CatalogEntry): string {
  return (
    `<li class="tile" data-song="${esc(e.id)}"><a href="#/lied/${encodeURIComponent(e.id)}">` +
    `<span class="tt">${esc(e.title)}</span>` +
    `</a></li>`
  );
}

function chip(group: string, value: string, label: string, on: boolean): string {
  return `<button class="chip" data-chip="${group}" data-v="${value}" aria-pressed="${on}">${esc(label)}</button>`;
}

export const libraryView: View = (root, ctx) => {
  state ??= loadState();
  const st = state;
  const all = catalog(ctx.data);
  const byId = new Map(all.map((e) => [e.id, e]));
  const note = takeListNote();

  const favs = all.filter((e) => e.fav).sort((a, b) => a.title.localeCompare(b.title, "de"));
  const recent = ctx.data.recent
    .map((id) => byId.get(id))
    .filter((e): e is CatalogEntry => !!e && !e.fav) // Favoriten stehen schon oben
    .slice(0, 3);

  root.innerHTML = `
<main class="screen page library">
  <header class="libhead"><h1>Liederbuch</h1>${menuSlot()}</header>
  ${ctx.saveFailed ? `<p class="banner">Speichern ist gerade nicht möglich. Bitte in den Einstellungen eine Sicherung herunterladen.</p>` : ""}
  ${note ? `<p class="msg ok" data-testid="msg" role="status">${esc(note)}</p>` : ""}
  <section class="favs" data-testid="favs" aria-labelledby="h-favs">
    <h2 id="h-favs">Favoriten</h2>
    ${
      favs.length
        ? `<ul class="tiles">${favs.map(tileHtml).join("")}</ul>`
        : `<p class="help">Tippe bei einem Lied auf den Stern, dann steht es hier zum schnellen Öffnen.</p>`
    }
  </section>
  ${
    recent.length
      ? `<section class="recent" data-testid="recent" aria-labelledby="h-recent"><h2 id="h-recent">Zuletzt gespielt</h2><ul class="songs">${recent.map(rowHtml).join("")}</ul></section>`
      : ""
  }
  <section class="all" aria-labelledby="h-all">
    <h2 id="h-all">Alle Lieder <span class="cnt" data-testid="count"></span></h2>
    <div class="tools">
      <label class="search">${ICON_SEARCH}<input type="search" placeholder="Titel oder Komponist" aria-label="Lieder suchen" data-testid="search" value="${esc(st.filter.query)}" autocomplete="off" spellcheck="false"></label>
      <button class="toolbtn" data-act="filters" aria-expanded="${st.panel === "filters"}" aria-controls="filters" aria-label="Filter" title="Filter">${ICON_FILTER}<b class="fcount" data-testid="filter-count"></b></button>
      <button class="toolbtn" data-act="sort" aria-expanded="${st.panel === "sort"}" aria-controls="sortpanel" aria-label="Sortieren" title="Sortieren">${ICON_SORT}</button>
    </div>
    <div class="fpanel sortpanel" id="sortpanel"${st.panel === "sort" ? "" : " hidden"}>
      <p class="flab">Sortieren nach</p>
      <div class="chips" role="radiogroup" aria-label="Sortieren nach" data-testid="sort">${SORTS.map((k) => `<button class="chip" role="radio" data-sort="${k}" aria-checked="${k === st.sort}">${SORT_LABEL[k]}</button>`).join("")}</div>
    </div>
    <div class="fpanel filters" id="filters"${st.panel === "filters" ? "" : " hidden"}>
      <div class="chips" role="group" aria-label="Favoriten und Stand">${chip("favs", "1", "nur Favoriten", st.filter.favs)}${KNOWN_STATUSES.map((k) => chip("status", k, STATUS_LABEL[k], st.filter.status.includes(k))).join("")}</div>
      <p class="flab">Rubrik</p>
      <div class="chips" role="group" aria-label="Rubrik">${GENRES.map((g) => chip("genres", g, GENRE_LABEL[g], st.filter.genres.includes(g))).join("")}</div>
      <p class="flab">Stimmung</p>
      <div class="chips" role="group" aria-label="Stimmung">${MOODS.map((m) => chip("moods", m, MOOD_LABEL[m], st.filter.moods.includes(m))).join("")}</div>
      <p class="flab">Tempo</p>
      <div class="chips" role="group" aria-label="Tempo">${TEMPO_CLASSES.map((t) => chip("tempos", t, t, st.filter.tempos.includes(t))).join("")}</div>
      <button class="textbtn" data-act="reset-filters">Filter zurücksetzen</button>
    </div>
    <div class="listbox" data-testid="songlist"></div>
    <a class="addrow" href="#/lied-hinzufuegen" data-testid="add-song">${ICON_PLUS}<span>Lied hinzufügen</span></a>
    <p class="help addhelp">Aus einer ABC- oder MusicXML-Datei. Noten auf Papier kannst du mit einer Notenerkennungs-App (z. B. Andromr) fotografieren und als MusicXML hierher übernehmen.</p>
  </section>
</main>`;

  const main = root.querySelector("main") as HTMLElement;
  const listBox = main.querySelector(".listbox") as HTMLElement;
  const cnt = main.querySelector(".cnt") as HTMLElement;
  const fcount = main.querySelector(".fcount") as HTMLElement;
  const filtersEl = main.querySelector(".filters") as HTMLElement;
  const filterBtn = main.querySelector('[data-act="filters"]') as HTMLButtonElement;

  const drawList = () => {
    const shown = all.filter((e) => matches(e, st.filter));
    const groups = arrange(shown, st.sort);
    cnt.textContent = shown.length === all.length ? String(all.length) : `${shown.length} von ${all.length}`;
    const f = st.filter;
    const active = f.genres.length + f.moods.length + f.tempos.length + f.status.length + (f.favs ? 1 : 0);
    fcount.textContent = active ? String(active) : "";
    filterBtn.classList.toggle("active", active > 0);
    listBox.classList.toggle("by-composer", st.sort === "composer");
    listBox.innerHTML = shown.length
      ? groups.map((g) => (g.label ? `<h3 class="grouph">${esc(g.label)} <span class="soft">${g.entries.length}</span></h3>` : "") + `<ul class="songs">${g.entries.map(rowHtml).join("")}</ul>`).join("")
      : `<p class="help empty" data-testid="no-songs">Kein Lied passt${f.query.trim() ? ` zu „${esc(f.query.trim())}“` : ""}. ${active ? "Vielleicht einen Filter abwählen?" : ""}</p>`;
  };
  drawList();

  // Suche: sofort filtern, ohne die Seite neu zu zeichnen (Tastatur bleibt offen)
  const search = main.querySelector<HTMLInputElement>('input[type="search"]')!;
  search.addEventListener("input", () => {
    st.filter.query = search.value;
    drawList();
  });
  search.addEventListener("keydown", (e) => {
    if (e.key === "Enter") search.blur();
  });

  const sortBtn = main.querySelector('[data-act="sort"]') as HTMLButtonElement;
  const sortEl = main.querySelector(".sortpanel") as HTMLElement;
  /** Filter- und Sortierfeld: höchstens eins offen */
  const showPanel = (p: ListState["panel"]) => {
    st.panel = p;
    filtersEl.hidden = p !== "filters";
    sortEl.hidden = p !== "sort";
    filterBtn.setAttribute("aria-expanded", String(p === "filters"));
    sortBtn.setAttribute("aria-expanded", String(p === "sort"));
  };
  filterBtn.addEventListener("click", () => showPanel(st.panel === "filters" ? null : "filters"));
  sortBtn.addEventListener("click", () => showPanel(st.panel === "sort" ? null : "sort"));
  sortEl.querySelectorAll<HTMLButtonElement>("[data-sort]").forEach((b) =>
    b.addEventListener("click", () => {
      st.sort = b.dataset.sort as SortKey;
      saveState(st);
      sortEl.querySelectorAll("[data-sort]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      sortBtn.classList.toggle("active", st.sort !== "name");
      drawList();
      showPanel(null);
    }),
  );
  sortBtn.classList.toggle("active", st.sort !== "name");

  main.addEventListener("click", (e) => {
    const t = e.target as Element;
    const chipEl = t.closest?.("button.chip[data-chip]") as HTMLButtonElement | null;
    if (chipEl) {
      const g = chipEl.dataset.chip!;
      const v = chipEl.dataset.v!;
      const f = st.filter;
      if (g === "favs") f.favs = !f.favs;
      else if (g === "status") {
        const set = new Set<string>(f.status);
        if (set.has(v)) set.delete(v);
        else set.add(v);
        f.status = KNOWN_STATUSES.filter((x) => set.has(x));
      } else {
        const list = (g === "genres" ? f.genres : g === "moods" ? f.moods : f.tempos) as string[];
        const i = list.indexOf(v);
        if (i >= 0) list.splice(i, 1);
        else list.push(v);
        // feste Reihenfolge
        if (g === "genres") f.genres = GENRES.filter((x) => (list as Genre[]).includes(x));
        if (g === "moods") f.moods = MOODS.filter((x) => (list as Mood[]).includes(x));
        if (g === "tempos") f.tempos = TEMPO_CLASSES.filter((x) => (list as TempoClass[]).includes(x));
      }
      chipEl.setAttribute("aria-pressed", String(chipEl.getAttribute("aria-pressed") !== "true"));
      saveState(st);
      drawList();
      return;
    }
    if (t.closest?.('[data-act="reset-filters"]')) {
      st.filter = { ...emptyFilter(), query: st.filter.query };
      saveState(st);
      main.querySelectorAll<HTMLButtonElement>("button.chip").forEach((b) => b.setAttribute("aria-pressed", "false"));
      drawList();
      return;
    }
    const kb = t.closest?.("button.knownbtn") as HTMLButtonElement | null;
    if (kb) {
      const id = kb.dataset.known!;
      const on = toggleKnown(ctx.data, id);
      ctx.save();
      // in allen Zeilen dieses Lieds (zuletzt gespielt und Liste)
      main.querySelectorAll<HTMLButtonElement>(`button.knownbtn[data-known="${CSS.escape(id)}"]`).forEach((b) => b.setAttribute("aria-pressed", String(on)));
      const e = all.find((x) => x.id === id);
      if (e) e.known = on;
      if (st.filter.status.length) drawList();
      return;
    }
    const fav = t.closest?.("button.favbtn") as HTMLButtonElement | null;
    if (fav) {
      const id = fav.dataset.fav!;
      toggleFav(ctx.data, id);
      ctx.save();
      // ganze Seite neu (Favoriten-Kacheln oben ändern sich), Scrollstand halten
      const y = window.scrollY;
      libraryView(root, ctx);
      window.scrollTo(0, y);
      return;
    }
  });

  // Zurück von einem Lied: an derselben Stelle weiter
  if (savedScroll > 0) {
    const y = savedScroll;
    requestAnimationFrame(() => window.scrollTo(0, y));
    window.scrollTo(0, y);
  }

  return () => {
    savedScroll = window.scrollY;
  };
};

/** Für Tests: gemerkten Zustand vergessen */
export function resetLibraryState(): void {
  state = null;
  savedScroll = 0;
}

