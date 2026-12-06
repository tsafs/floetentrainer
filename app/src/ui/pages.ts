// Grifftabelle.

import { fluteSvg } from "../music/flute";
import { nameText } from "../music/names";
import { CHART, NOTES, note } from "../music/notes";
import { topbar, type View } from "./common";
import { ladderHtml, ladderName, wireLadder, type LadderColumn, type LadderGeom, type LadderHandle } from "./ladder";

/** Grifftabelle: Scrollstand und zuletzt geöffneter Ton, damit die Tabelle nach der Tonseite dort steht, wo sie war */
let chartScroll: number | null = null;
let chartPick: string | null = null;

/**
 * Grifftabelle: eine Notenzeile von c¹ bis d³ (die 26 Töne der Tabelle), darunter die Griffbilder, die eins zu
 * eins mitlaufen; andere Schreibweisen klein unter dem Namen. Hochkant wischbar, quer passen alle auf einmal.
 * Tippen öffnet die Tonseite.
 */
export const chartView: View = (root, ctx) => {
  const alts: Record<string, string> = {};
  for (const n of Object.values(NOTES)) if (n.partner) alts[n.partner] = n.id;
  let lad: LadderHandle | null = null;
  let strip: HTMLElement | null = null;

  /** Maße hochkant bzw. quer (niedriger Bildschirm: Spaltenbreite so, dass alle 26 Töne nebeneinander passen) */
  const geom = (): ChartGeom => {
    const land = window.innerWidth > window.innerHeight && window.innerHeight <= 520;
    if (!land) return { land, space: 10, base: 82, col: 46, padLeft: 72, height: 82 + 50 + 200 + 10, clefTop: 10, clefHeight: 100, flH: 200, nameSize: 16, altSize: 10.5 };
    // Die Leiste reicht quer über die ganze Breite (der Seitenrand wird mit negativem Rand aufgehoben)
    const col = Math.max(25, Math.floor((Math.min(window.innerWidth, 980) - 72 - 8) / CHART.length));
    const flH = Math.max(80, Math.min(150, window.innerHeight - 205));
    return { land, space: 8, base: 66, col, padLeft: 72, padRight: 8, height: 66 + 42 + flH + 6, clefTop: 6, clefHeight: 80, flH, nameSize: 13.5, altSize: 9 };
  };
  const key = (g: ChartGeom) => `${g.land}|${g.col}|${g.flH}`;
  let drawn = "";

  const draw = (cg: ChartGeom) => {
    if (strip) chartScroll = strip.scrollLeft;
    const hadFocus = !!document.activeElement?.closest?.(".lc");
    lad?.destroy();
    drawn = key(cg);
    const land = cg.land;
    const below = (id: string) => (x: number) => {
      const alt = alts[id];
      const ny = cg.base + (land ? 24 : 30);
      const fy = cg.base + (land ? 40 : 50);
      const w = (cg.flH * 26.5) / 136;
      return (
        ladderName(id, x, ny, cg.nameSize) +
        (alt ? ladderName(alt, x, ny + cg.altSize + 3, cg.altSize, "alt", "auch ") : "") +
        fluteSvg(note(id).fingering, `Griffbild ${nameText(id)}`, `x="${x - (17.5 * cg.flH) / 136}" y="${fy}" width="${w}" height="${cg.flH}" style="width:${w}px;height:${cg.flH}px"`)
      );
    };
    const cols: LadderColumn[] = CHART.map((n) => ({
      id: n.id,
      state: "learned",
      below: below(n.id),
      label: alts[n.id] ? `auch ${nameText(alts[n.id])}` : undefined,
    }));
    root.innerHTML = `<main class="screen page chartpage${land ? " land" : ""}">${topbar("Grifftabelle")}<p class="help">Barocke Griffweise, Sopranflöte in C. Tippe auf einen Ton für Hinweise zum Griff.</p><div class="spacer"></div>${ladderHtml(cg, cols, { testid: "chart", label: "Grifftabelle, nach Tonhöhe" })}<div class="spacer"></div></main>`;
    strip = root.querySelector<HTMLElement>(".ladstrip");
    lad = wireLadder(root.querySelector<HTMLElement>(".ladder")!, cg, (id, _again, how) => {
      chartPick = id;
      if (how === "move") return; // Pfeiltasten wählen nur
      chartScroll = strip!.scrollLeft;
      ctx.go(`#/ton/${id}?von=griffe`);
    });
    if (chartPick) lad.select(chartPick, false);
    if (chartScroll !== null) strip!.scrollLeft = chartScroll;
    if (hadFocus) root.querySelector<SVGGElement>('.lc[tabindex="0"]')?.focus({ preventScroll: true });
  };
  draw(geom());
  let t = 0;
  // Neu zeichnen nur, wenn sich die Maße wirklich ändern (nicht bei jeder Adressleiste, die ein- und ausfährt)
  const onResize = () => {
    window.clearTimeout(t);
    t = window.setTimeout(() => {
      const g = geom();
      if (key(g) !== drawn) draw(g);
    }, 120);
  };
  window.addEventListener("resize", onResize);
  return () => {
    if (strip) chartScroll = strip.scrollLeft;
    window.removeEventListener("resize", onResize);
    window.clearTimeout(t);
    lad?.destroy();
  };
};

interface ChartGeom extends LadderGeom {
  land: boolean;
  flH: number;
  nameSize: number;
  altSize: number;
}
