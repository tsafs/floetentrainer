// Metronom: Taktarten, Betonungen und Tempo (reine Logik, ohne Klang und Oberfläche).
//
// Das Tempo zählt immer die Schläge der Taktart, also den Nenner: bei 3/4 Viertel, bei 6/8 Achtel, bei
// 2/2 Halbe. Jeder Schlag klickt. Die Eins ist stark betont; in zusammengesetzten Taktarten (6/8, 9/8,
// 12/8) und bei 5/4 und 7/8 bekommt der Beginn jeder weiteren Gruppe eine leichte Betonung.

export interface Meter {
  /** Kennung, auch im Speicher: "3/4" */
  id: string;
  beats: number;
  unit: number;
  /** Gruppen innerhalb des Takts (Summe = beats); jede Gruppe beginnt betont */
  groups: number[];
}

const meter = (beats: number, unit: number, groups: number[] = [beats]): Meter => ({ id: `${beats}/${unit}`, beats, unit, groups });

/** Auswahl auf der Seite, in dieser Reihenfolge */
export const METERS: Meter[] = [
  meter(2, 4),
  meter(3, 4),
  meter(4, 4),
  meter(5, 4, [3, 2]),
  meter(6, 4, [3, 3]),
  meter(2, 2),
  meter(3, 8),
  meter(6, 8, [3, 3]),
  meter(7, 8, [2, 2, 3]),
  meter(9, 8, [3, 3, 3]),
  meter(12, 8, [3, 3, 3, 3]),
  meter(3, 2),
];

export const DEFAULT_METER = "4/4";
export const METRO_BPM_MIN = 30;
export const METRO_BPM_MAX = 240;
export const DEFAULT_METRO_BPM = 80;

export function meterOf(id: string): Meter {
  return METERS.find((m) => m.id === id) ?? METERS.find((m) => m.id === DEFAULT_METER)!;
}

export const isMeterId = (id: unknown): id is string => typeof id === "string" && METERS.some((m) => m.id === id);

export function clampBpm(bpm: number): number {
  return Math.max(METRO_BPM_MIN, Math.min(METRO_BPM_MAX, Math.round(bpm)));
}

/** Betonung eines Schlags (0-basiert): 2 = Eins, 1 = Beginn einer weiteren Gruppe, 0 = unbetont */
export type Accent = 0 | 1 | 2;

export function accents(m: Meter): Accent[] {
  const out: Accent[] = Array(m.beats).fill(0);
  let at = 0;
  m.groups.forEach((g, k) => {
    out[at] = k === 0 ? 2 : 1;
    at += g;
  });
  return out;
}

/** Abstand zweier Schläge in Sekunden */
export const beatSeconds = (bpm: number): number => 60 / bpm;

/** Übliche Tempobezeichnung (grob, für die Anzeige) */
export function tempoName(bpm: number): string {
  if (bpm < 46) return "Grave";
  if (bpm < 60) return "Largo";
  if (bpm < 72) return "Adagio";
  if (bpm < 88) return "Andante";
  if (bpm < 108) return "Moderato";
  if (bpm < 132) return "Allegretto";
  if (bpm < 168) return "Allegro";
  if (bpm < 200) return "Vivace";
  return "Presto";
}

/**
 * Tempo aus getippten Zeitpunkten (ms, aufsteigend): Mittel der letzten Abstände. Eine Pause von mehr als
 * TAP_RESET ms beginnt neu. null, solange es weniger als zwei Tipps sind.
 */
export const TAP_RESET = 2000;
export function tapTempo(times: number[]): number | null {
  let from = times.length - 1;
  while (from > 0 && times[from] - times[from - 1] <= TAP_RESET && times.length - from < 8) from--;
  const used = times.slice(from);
  if (used.length < 2) return null;
  const avg = (used[used.length - 1] - used[0]) / (used.length - 1);
  return clampBpm(60000 / avg);
}
