// Tonseite (#/ton/<Ton>, aus der Grifftabelle mit ?von=griffe): alles zu einem Ton – Note und großes Griffbild,
// Anhören, Griff-Tipp, Lage auf den Linien und in wie vielen Liedern er vorkommt. Unten blättert man zum
// tieferen oder höheren Ton (ersetzt den Verlaufseintrag, damit Zurück zur Grifftabelle führt).

import { songPlayer } from "../audio/song-player";
import { fluteSvg } from "../music/flute";
import { GRIP_TIPS, introSentence } from "../music/hints";
import { nameHtml, nameText } from "../music/names";
import { ALL_NOTES, NOTES, note } from "../music/notes";
import { staffSvg } from "../music/staff";
import { SONGS } from "../songs/library";
import { toneTimeline } from "../songs/timeline";
import { topbar, type View } from "./common";

/** Kennung und Herkunft aus der Adresse: #/ton/fis1?von=griffe */
function parseHash(): { id: string | null; from: string } {
  const [path, query = ""] = location.hash.replace(/^#\/?/, "").split("?");
  const id = path.split("/")[1] ?? null;
  const from = new URLSearchParams(query).get("von") ?? "";
  return { id: id && NOTES[id] ? id : null, from };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const toneView: View = (root) => {
  const { id, from } = parseHash();
  if (!id) {
    location.replace("#/griffe"); // unbekannter Ton: ohne Verlaufseintrag, sonst führte Zurück wieder hierher
    return;
  }
  const n = note(id);
  const back = from === "griffe" ? "#/griffe" : "#/";
  const suffix = from ? `?von=${from}` : "";
  const chartId = n.partner ?? id;
  const fing = note(chartId).fingering;
  const tip = GRIP_TIPS[chartId];
  const inSongs = SONGS.filter((s) => s.notes.some((m) => m.pitch.midi === n.midi)).length;
  const songLine = inSongs ? `Kommt in ${plural(inSongs, "Lied", "Liedern")} aus dem Liederbuch vor.` : "Kommt in keinem Lied aus dem Liederbuch vor.";
  // (Bei anderen Schreibweisen nennt introSentence den Partner schon.)
  const other = ALL_NOTES.find((m) => m.partner === id);
  const alt = other ? ` Sie wird manchmal auch als ${nameHtml(other.id)} geschrieben, mit demselben Griff.` : "";

  // Nachbarn nach Tonhöhe (in der Grifftabelle nur deren 26 Töne)
  const order = from === "griffe" ? ALL_NOTES.filter((m) => !m.partner) : ALL_NOTES;
  const k = order.findIndex((m) => m.id === (from === "griffe" ? chartId : id));
  const prev = order[k - 1]?.id;
  const next = order[k + 1]?.id;
  const navLink = (t: string | undefined, dir: "prev" | "next") =>
    t
      ? `<a href="#/ton/${t}${suffix}" data-nav="${dir}" aria-label="${dir === "prev" ? "tieferer Ton" : "höherer Ton"}: ${nameText(t)}">${dir === "prev" ? "‹&nbsp;" : ""}${nameHtml(t)}${dir === "next" ? "&nbsp;›" : ""}</a>`
      : "<span></span>";

  root.innerHTML = `
<main class="screen page tonepage" data-note="${id}">
  ${topbar(nameHtml(id), back)}
  <section class="thero">
    <div class="tstaff">${staffSvg(id, { label: `Note ${nameText(id)}` })}</div>
    <div class="tflute">${fluteSvg(fing, `Griffbild ${nameText(id)}`)}</div>
    <div class="tbtns">
      <button class="pill" data-act="hear"><svg viewBox="0 0 9 10" aria-hidden="true"><path d="M0 0 9 5 0 10Z"/></svg>Anhören</button>
    </div>
  </section>
  ${tip ? `<section class="tsec"><h2>Griff</h2><p data-testid="grip-tip">${tip}</p></section>` : ""}
  <section class="tsec"><h2>Note</h2><p>${introSentence(id)}${alt}</p><p class="extra">${songLine}</p></section>
  <div class="spacer"></div>
  <nav class="tnav" aria-label="Nachbartöne">${navLink(prev, "prev")}${navLink(next, "next")}</nav>
</main>`;

  root.querySelector('[data-act="hear"]')!.addEventListener("click", () => {
    songPlayer.play(toneTimeline([n.midi]), { secPerQuarter: 1.1, countIn: false, melody: true });
  });
  // Blättern ersetzt den Eintrag im Verlauf, damit Zurück nicht jeden Ton einzeln zurückgeht
  root.querySelectorAll<HTMLAnchorElement>("[data-nav]").forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      location.replace(a.getAttribute("href")!);
    }),
  );
  return () => {
    if (songPlayer.playing) songPlayer.stop();
    else if (songPlayer.context) songPlayer.idle();
  };
};
