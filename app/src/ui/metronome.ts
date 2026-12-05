// Metronom (#/metronom): Taktart wählen (2/4, 3/4, 4/4 …), Tempo einstellen (Knöpfe, Schieber oder im
// Takt tippen), Start/Stopp. Die Punkte oben zeigen die Schläge des Takts, der gerade gehörte leuchtet.
// Taktart und Tempo werden gemerkt (AppData.metronome). Solange es läuft, bleibt der Bildschirm an.

import { Metronome } from "../audio/metronome";
import { keepAwake } from "../audio/wake";
import {
  accents,
  clampBpm,
  DEFAULT_METER,
  DEFAULT_METRO_BPM,
  meterOf,
  METERS,
  METRO_BPM_MAX,
  METRO_BPM_MIN,
  tapTempo,
  tempoName,
} from "../music/metronome";
import { topbar, type View } from "./common";

const PLAY = `<svg viewBox="0 0 9 10" aria-hidden="true"><path d="M0 0 9 5 0 10Z"/></svg>`;
const STOP = `<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M0 0h10v10H0Z"/></svg>`;

export const metronomeView: View = (root, ctx) => {
  const prefs = (ctx.data.metronome ??= { meter: DEFAULT_METER, bpm: DEFAULT_METRO_BPM });
  const metro = new Metronome(prefs.meter, prefs.bpm);
  let taps: number[] = [];
  let frame = 0;
  let shown = -1;

  root.innerHTML = `
<main class="screen page metropage">
  ${topbar("Metronom")}
  <div class="mbeats" data-testid="beats" aria-hidden="true"></div>
  <section class="mtempo">
    <p class="mbpm"><output data-testid="bpm">${prefs.bpm}</output><small>Schläge pro Minute · <i data-testid="tempo-name">${tempoName(prefs.bpm)}</i></small></p>
    <div class="mtrow">
      <div class="stepper">
        <button data-act="slower" aria-label="langsamer">−</button>
        <input type="range" min="${METRO_BPM_MIN}" max="${METRO_BPM_MAX}" step="1" value="${prefs.bpm}" aria-label="Tempo" data-testid="bpm-range">
        <button data-act="faster" aria-label="schneller">+</button>
      </div>
    </div>
    <button class="pill mtap" data-act="tap">Im Takt tippen</button>
  </section>
  <section class="mmeter"><h2>Taktart</h2>
    <div class="mgrid" role="group" aria-label="Taktart">${METERS.map(
      (m) => `<button data-meter="${m.id}" aria-pressed="${m.id === prefs.meter}"><sup>${m.beats}</sup><sub>${m.unit}</sub><span class="sr">${m.beats}/${m.unit}</span></button>`,
    ).join("")}</div>
  </section>
  <div class="spacer"></div>
  <button class="big mstart" data-act="toggle" data-testid="toggle"></button>
</main>`;

  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const beatsEl = $<HTMLElement>(".mbeats");
  const bpmOut = $<HTMLOutputElement>('[data-testid="bpm"]');
  const nameEl = $<HTMLElement>('[data-testid="tempo-name"]');
  const range = $<HTMLInputElement>('[data-testid="bpm-range"]');
  const toggle = $<HTMLButtonElement>('[data-act="toggle"]');

  function drawBeats() {
    const m = meterOf(prefs.meter);
    beatsEl.dataset.meter = m.id;
    beatsEl.innerHTML = accents(m)
      .map((a, i) => `<span class="mdot${a === 2 ? " one" : a === 1 ? " grp" : ""}" data-beat="${i}"></span>`)
      .join("");
    shown = -1;
  }

  function drawTempo() {
    bpmOut.value = String(prefs.bpm);
    nameEl.textContent = tempoName(prefs.bpm);
    if (range.valueAsNumber !== prefs.bpm) range.value = String(prefs.bpm);
    $<HTMLButtonElement>('[data-act="slower"]').disabled = prefs.bpm <= METRO_BPM_MIN;
    $<HTMLButtonElement>('[data-act="faster"]').disabled = prefs.bpm >= METRO_BPM_MAX;
  }

  function drawToggle() {
    toggle.innerHTML = metro.running ? `${STOP}Stopp` : `${PLAY}Start`;
    toggle.setAttribute("aria-pressed", String(metro.running));
    root.querySelector("main")!.classList.toggle("running", metro.running);
  }

  function light(index: number) {
    if (index === shown) return;
    shown = index;
    beatsEl.querySelectorAll<HTMLElement>(".mdot").forEach((d, i) => d.classList.toggle("on", i === index));
  }

  function loop() {
    const b = metro.current();
    if (b && b.index < meterOf(prefs.meter).beats) light(b.index);
    frame = requestAnimationFrame(loop);
  }

  function setBpm(bpm: number) {
    prefs.bpm = clampBpm(bpm);
    metro.setBpm(prefs.bpm);
    drawTempo();
    ctx.save();
  }

  function start() {
    metro.start();
    keepAwake(true);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(loop);
    drawToggle();
  }

  function stop() {
    metro.stop();
    keepAwake(false);
    cancelAnimationFrame(frame);
    light(-1);
    drawToggle();
  }

  toggle.addEventListener("click", () => (metro.running ? stop() : start()));
  $('[data-act="slower"]').addEventListener("click", () => setBpm(prefs.bpm - 1));
  $('[data-act="faster"]').addEventListener("click", () => setBpm(prefs.bpm + 1));
  range.addEventListener("input", () => setBpm(range.valueAsNumber));
  // Tippen: auf pointerdown, damit der Zeitpunkt genau der Fingerdruck ist (Tastatur über click)
  const tapBtn = $<HTMLButtonElement>('[data-act="tap"]');
  const tap = () => {
    const now = performance.now();
    taps = [...taps.filter((t) => now - t < 10000), now];
    const bpm = tapTempo(taps);
    if (bpm !== null) setBpm(bpm);
  };
  tapBtn.addEventListener("pointerdown", tap);
  tapBtn.addEventListener("click", (e) => {
    if ((e as MouseEvent).detail === 0) tap();
  });
  root.querySelectorAll<HTMLButtonElement>("[data-meter]").forEach((b) =>
    b.addEventListener("click", () => {
      prefs.meter = b.dataset.meter!;
      metro.setMeter(prefs.meter);
      root.querySelectorAll<HTMLButtonElement>("[data-meter]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      drawBeats();
      ctx.save();
    }),
  );

  drawBeats();
  drawTempo();
  drawToggle();

  return () => {
    cancelAnimationFrame(frame);
    if (metro.running) keepAwake(false);
    metro.close();
  };
};
