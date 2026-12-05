// Metronom-Klang: Klicks im Web-Audio-Takt, mit Vorausschau eingeplant wie beim Vorspielen
// (song-player.ts): Eine Schleife prüft alle TICK_MS und plant jeden Schlag, der in den nächsten
// LOOKAHEAD Sekunden fällt, auf die Audiouhr. Tempo und Taktart dürfen sich im Lauf ändern; sie gelten
// ab dem nächsten noch nicht eingeplanten Schlag (eine neue Taktart beginnt dort mit der Eins).
//
// Klicks sind kurze Sinus-Pieks (die Attrappen in den Tests erkennen Klicks am Typ "sine"): die Eins hoch
// und laut, Gruppenanfänge etwas höher als die übrigen Schläge.

import { accents, beatSeconds, meterOf, type Accent } from "../music/metronome";

const TICK_MS = 25;
const LOOKAHEAD = 0.12;
/** im Hintergrund (gedrosselte Zeitgeber) weiter voraus */
const LOOKAHEAD_HIDDEN = 1.2;
const START_DELAY = 0.08;
const CLICK_LEN = 0.04;
const FREQ: Record<Accent, number> = { 2: 1900, 1: 1500, 0: 1250 };
const GAIN: Record<Accent, number> = { 2: 0.5, 1: 0.32, 0: 0.24 };

export interface Beat {
  /** Audiozeit des Schlags */
  at: number;
  /** Schlag im Takt (0 = Eins) */
  index: number;
}

export class Metronome {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private timer: number | null = null;
  private next = 0;
  private index = 0;
  private restartBar = false;
  /** eingeplante, noch nicht vergangene Schläge (für die Anzeige) */
  private beats: Beat[] = [];
  private nodes: OscillatorNode[] = [];
  bpm: number;
  meterId: string;

  constructor(meterId: string, bpm: number) {
    this.meterId = meterId;
    this.bpm = bpm;
  }

  get running(): boolean {
    return this.timer !== null;
  }

  /** Direkt aus einem Tippen heraus aufrufen (sonst lässt der Browser keinen Klang zu). */
  start(): void {
    if (this.running) return;
    if (!this.ctx) {
      const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
      const Ctx = w.AudioContext ?? w.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx({ latencyHint: "interactive" });
      this.out = this.ctx.createGain();
      this.out.gain.value = 0.9;
      this.out.connect(this.ctx.destination);
    }
    void this.ctx.resume();
    this.index = 0;
    this.restartBar = false;
    this.next = this.ctx.currentTime + START_DELAY;
    this.beats = [];
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), TICK_MS);
  }

  stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    const now = this.ctx?.currentTime ?? 0;
    for (const o of this.nodes) {
      try {
        o.stop(now);
      } catch {
        /* schon beendet */
      }
    }
    this.nodes = [];
    this.beats = [];
    void this.ctx?.suspend();
  }

  /** Neue Taktart: beginnt mit dem nächsten Schlag auf der Eins */
  setMeter(id: string): void {
    if (id === this.meterId) return;
    this.meterId = id;
    this.restartBar = true;
  }

  setBpm(bpm: number): void {
    this.bpm = bpm;
  }

  /** Der zuletzt hörbar gewordene Schlag (für die Anzeige); null, wenn noch keiner erklang */
  current(): Beat | null {
    if (!this.ctx || !this.running) return null;
    const heard = this.ctx.currentTime - (this.ctx.outputLatency || 0) - (this.ctx.baseLatency || 0);
    let cur: Beat | null = null;
    for (const b of this.beats) if (b.at <= heard) cur = b;
    if (cur) this.beats = this.beats.filter((b) => b.at >= cur!.at);
    return cur;
  }

  close(): void {
    this.stop();
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.out = null;
  }

  private schedule(): void {
    const ctx = this.ctx!;
    const ahead = document.visibilityState === "hidden" ? LOOKAHEAD_HIDDEN : LOOKAHEAD;
    // Nach langem Stillstand (z. B. Tab im Hintergrund) nicht alles nachholen
    if (this.next < ctx.currentTime - 0.2) this.next = ctx.currentTime + 0.02;
    while (this.next < ctx.currentTime + ahead) {
      const m = meterOf(this.meterId);
      if (this.restartBar || this.index >= m.beats) {
        this.index = 0;
        this.restartBar = false;
      }
      const acc = accents(m)[this.index];
      this.click(this.next, acc);
      this.beats.push({ at: this.next, index: this.index });
      this.index++;
      this.next += beatSeconds(this.bpm);
    }
  }

  private click(at: number, acc: Accent): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = FREQ[acc];
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(GAIN[acc], at + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0005, at + CLICK_LEN);
    g.gain.linearRampToValueAtTime(0, at + CLICK_LEN + 0.004);
    osc.connect(g).connect(this.out!);
    osc.start(at);
    osc.stop(at + CLICK_LEN + 0.01);
    this.nodes.push(osc);
    osc.onended = () => {
      this.nodes = this.nodes.filter((o) => o !== osc);
    };
  }
}
