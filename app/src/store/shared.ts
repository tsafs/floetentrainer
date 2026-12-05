// Mit Android geteilte Dateien (Web Share Target, siehe manifest.webmanifest „share_target“).
//
// Teilt man aus einer anderen App (z. B. Andromr) eine Datei mit dem installierten Flötentrainer, schickt
// Chrome sie per POST an ./teilen. Der Service Worker (scripts/sw-plugin.ts) legt sie in den Cache
// SHARE_CACHE und leitet auf #/lied-hinzufuegen?geteilt=1 weiter; dort holt takeShared() sie ab und löscht
// sie. Der Cache-Name beginnt bewusst nicht mit „floetentrainer-“, sonst räumte ein Update ihn weg.

export const SHARE_CACHE = "ft-share";
export const SHARE_KEY = "./geteilt";

export type Shared = { kind: "file"; name: string; bytes: Uint8Array } | { kind: "text"; text: string };

export function sharedRequested(hash = location.hash): boolean {
  return new URLSearchParams(hash.split("?")[1] ?? "").get("geteilt") === "1";
}

/** Geteilte Datei bzw. geteilten Text abholen (einmalig); null, wenn nichts da ist. */
export async function takeShared(): Promise<Shared | null> {
  if (!("caches" in self)) return null;
  try {
    const cache = await caches.open(SHARE_CACHE);
    const res = await cache.match(SHARE_KEY);
    if (!res) return null;
    await cache.delete(SHARE_KEY);
    const kind = res.headers.get("x-kind");
    if (kind === "text") return { kind: "text", text: await res.text() };
    const name = decodeURIComponent(res.headers.get("x-name") ?? "") || "geteilte Datei";
    return { kind: "file", name, bytes: new Uint8Array(await res.arrayBuffer()) };
  } catch {
    return null;
  }
}
