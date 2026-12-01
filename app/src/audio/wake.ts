// Bildschirm anlassen, solange ein Lied läuft (Wake Lock; ohne Unterstützung still ohne Wirkung).

let wakeLock: WakeLockSentinel | null = null;
let wantWake = false;

async function requestWake(): Promise<void> {
  try {
    if (!wantWake || wakeLock || !("wakeLock" in navigator)) return;
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => {
      wakeLock = null;
    });
  } catch {
    /* nicht erlaubt oder nicht unterstützt */
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") requestWake();
});

export function keepAwake(on: boolean): void {
  wantWake = on;
  if (on) requestWake();
  else {
    wakeLock?.release().catch(() => {});
    wakeLock = null;
  }
}
