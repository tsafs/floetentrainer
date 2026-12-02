// Gefälschter AudioContext und gefälschte Zeitgeber für die Tests des Abspielers.
// Der Kontext merkt sich jeden Knoten und jede Automatisierung; die Uhr läuft nur, wenn der Test sie
// mit `advance` weiterstellt. Dabei laufen auch die Vorausschau-Schleife und die Bild-Rückrufe.

import type { PlayerTimers } from "../../src/audio/song-player";

export interface ParamEvent {
  type: "set" | "linear" | "exp" | "target";
  value: number;
  time: number;
}

export class FakeParam {
  events: ParamEvent[] = [];
  constructor(public value = 0) {}
  setValueAtTime(value: number, time: number) {
    this.events.push({ type: "set", value, time });
    return this;
  }
  linearRampToValueAtTime(value: number, time: number) {
    this.events.push({ type: "linear", value, time });
    return this;
  }
  exponentialRampToValueAtTime(value: number, time: number) {
    if (value <= 0) throw new RangeError("exponentialRamp braucht einen Wert > 0");
    this.events.push({ type: "exp", value, time });
    return this;
  }
  setTargetAtTime(value: number, time: number, _tau: number) {
    this.events.push({ type: "target", value, time });
    return this;
  }
  cancelScheduledValues(time: number) {
    this.events = this.events.filter((e) => e.time < time);
    return this;
  }
}

export class FakeNode {
  outs: FakeNode[] = [];
  disconnected = false;
  constructor(public ctx: FakeAudioContext) {}
  connect<T>(n: T): T {
    this.outs.push(n as unknown as FakeNode);
    return n;
  }
  disconnect() {
    this.disconnected = true;
    this.outs = [];
  }
}

export class FakeGain extends FakeNode {
  gain = new FakeParam(1);
}

export class FakeFilter extends FakeNode {
  type = "lowpass";
  frequency = new FakeParam(350);
  Q = new FakeParam(1);
}

/** Begrenzer am Ausgang (DynamicsCompressorNode) */
export class FakeCompressor extends FakeNode {
  threshold = new FakeParam(-24);
  knee = new FakeParam(30);
  ratio = new FakeParam(12);
  attack = new FakeParam(0.003);
  release = new FakeParam(0.25);
}

class FakeSource extends FakeNode {
  startAt: number | null = null;
  stopAt: number | null = null;
  start(t = 0) {
    if (this.startAt !== null) throw new Error("start zweimal");
    if (t < 0) throw new RangeError("negative Zeit");
    this.startAt = t;
  }
  stop(t = 0) {
    if (this.startAt === null) throw new Error("stop vor start");
    this.stopAt = t;
  }
}

export class FakeOsc extends FakeSource {
  type = "sine";
  frequency = new FakeParam(440);
  detune = new FakeParam(0);
  setPeriodicWave() {
    this.type = "custom";
  }
}

export class FakeBufferSource extends FakeSource {
  buffer: unknown = null;
  loop = false;
  playbackRate = new FakeParam(1);
}

export class FakeAudioContext {
  currentTime = 0;
  state: "running" | "suspended" | "closed" = "suspended";
  sampleRate = 8000;
  destination = new FakeNode(this);
  oscs: FakeOsc[] = [];
  gains: FakeGain[] = [];
  compressors: FakeCompressor[] = [];
  /** gemeldete Verzögerungen (s); getOutputTimestamp rechnet sie ein wie ein echter Browser */
  outputLatency = 0;
  baseLatency = 0;
  /** Uhr der Bildschirmzeit (ms) für getOutputTimestamp; null = ohne getOutputTimestamp (älterer Browser) */
  perfAt: ((ctxTime: number) => number) | null = perfOf;
  resumes = 0;
  suspends = 0;

  resume() {
    this.resumes++;
    this.state = "running";
    return Promise.resolve();
  }
  suspend() {
    this.suspends++;
    this.state = "suspended";
    return Promise.resolve();
  }
  createGain() {
    const g = new FakeGain(this);
    this.gains.push(g);
    return g;
  }
  createOscillator() {
    const o = new FakeOsc(this);
    this.oscs.push(o);
    return o;
  }
  createDynamicsCompressor() {
    const c = new FakeCompressor(this);
    this.compressors.push(c);
    return c;
  }
  get getOutputTimestamp() {
    const at = this.perfAt;
    if (!at) return undefined;
    return () => ({ contextTime: Math.max(0, this.currentTime - this.outputLatency - this.baseLatency), performanceTime: at(this.currentTime) });
  }
  createBiquadFilter() {
    return new FakeFilter(this);
  }
  createBufferSource() {
    return new FakeBufferSource(this);
  }
  createBuffer(_ch: number, len: number) {
    const data = new Float32Array(len);
    return { getChannelData: () => data };
  }
  createPeriodicWave() {
    return {};
  }

  /**
   * Flötentöne (eigene Wellenform) mit Beginn, Ende (Beginn des Ausklingens: setValueAtTime, dann
   * linearRamp auf 0 an der Hüllkurve) und Frequenz.
   * Ein gebundener Tonwechsel (setValueAtTime + exponentialRamp auf der Frequenz, siehe Voice.glide)
   * zählt als eigener Ton mit `legato: true`; der Ton davor endet dort, wo das Gleiten beginnt.
   * `osc` ist der Index des Oszillators in `oscs` (gebundene Töne teilen sich einen).
   */
  tones() {
    const out: { freq: number; start: number; end: number | null; stop: number | null; legato: boolean; osc: number }[] = [];
    this.oscs.forEach((o, osc) => {
      if (o.type !== "custom") return;
      const env = o.outs[0] as FakeGain;
      const ge = env.gain.events;
      const ri = ge.findIndex((e, i) => i > 0 && e.type === "linear" && e.value === 0 && ge[i - 1].type === "set");
      const rel = ri > 0 ? ge[ri - 1] : undefined;
      const fe = o.frequency.events;
      const segs = [{ freq: o.frequency.value, start: o.startAt!, legato: false }];
      for (let i = 0; i + 1 < fe.length; i++) {
        // Wechsel, die erst nach dem harten Ende (Stopp) kämen, erklingen nicht
        const cutBefore = o.stopAt !== null && fe[i].time >= o.stopAt;
        if (fe[i].type === "set" && fe[i + 1].type === "exp" && !cutBefore) segs.push({ freq: fe[i + 1].value, start: fe[i].time, legato: true });
      }
      segs.forEach((sg, k) => {
        const last = k === segs.length - 1;
        out.push({ ...sg, end: last ? (rel ? rel.time : null) : segs[k + 1].start, stop: last ? o.stopAt : segs[k + 1].start, osc });
      });
    });
    return out;
  }

  /** Klicks (Sinus) mit Beginn und Frequenz */
  clicks() {
    return this.oscs.filter((o) => o.type === "sine").map((o) => ({ freq: o.frequency.value, start: o.startAt!, stop: o.stopAt! }));
  }
}

/** Bildschirm-Uhr der Attrappe: fest an die Audio-Uhr gekoppelt (ms) */
export function perfOf(ctxTime: number): number {
  return 1000 + ctxTime * 1000;
}

/** Zeitgeber, die nur auf Befehl laufen. */
export class FakeTimers implements PlayerTimers {
  private intervals = new Map<number, { fn: () => void; ms: number }>();
  private frames = new Map<number, () => void>();
  private nextId = 1;

  every(ms: number, fn: () => void) {
    const id = this.nextId++;
    this.intervals.set(id, { fn, ms });
    return () => this.intervals.delete(id);
  }
  frame(fn: () => void) {
    const id = this.nextId++;
    this.frames.set(id, fn);
    return () => this.frames.delete(id);
  }
  get active() {
    return this.intervals.size;
  }
  runInterval() {
    for (const { fn } of [...this.intervals.values()]) fn();
  }
  runFrames() {
    const fs = [...this.frames.values()];
    this.frames.clear();
    for (const f of fs) f();
  }
}

/** Kontext und Zeitgeber zusammen: `advance` stellt die Audio-Uhr in 25-ms-Schritten weiter. */
export class Harness {
  ctx = new FakeAudioContext();
  timers = Object.assign(new FakeTimers(), { now: () => perfOf(this.ctx.currentTime) });
  created = 0;
  env = {
    createContext: () => {
      this.created++;
      return this.ctx as unknown as AudioContext;
    },
    timers: this.timers,
  };
  advance(sec: number, stepMs = 25) {
    const end = this.ctx.currentTime + sec;
    while (this.ctx.currentTime < end - 1e-9) {
      this.ctx.currentTime = Math.min(end, this.ctx.currentTime + stepMs / 1000);
      this.timers.runInterval();
      this.timers.runFrames();
    }
  }
}
