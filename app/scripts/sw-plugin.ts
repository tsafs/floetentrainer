// Kleiner eigener Service Worker: legt beim Bauen sw.js mit der Liste aller Dateien an.
// Die App funktioniert dadurch offline. Neue Versionen werden im Hintergrund geladen und erst
// übernommen, wenn die App sie freigibt (auf der Startseite, nie mitten in einer Sitzung).

import { createHash } from "node:crypto";
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import type { Plugin } from "vite";

function listFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listFiles(p));
    else out.push(p);
  }
  return out;
}

const SW = (cache: string, assets: string[]) => `// Automatisch erzeugt (scripts/sw-plugin.ts)
const CACHE = ${JSON.stringify(cache)};
const ASSETS = ${JSON.stringify(assets)};
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("floetentrainer-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("message", (e) => {
  if (e.data === "skipWaiting") self.skipWaiting();
});
// Geteilte Datei (Web Share Target, src/store/shared.ts): im Cache "ft-share" ablegen, dann zur Seite
// „Lied hinzufügen“, die sie dort abholt
async function receiveShare(req) {
  try {
    const form = await req.formData();
    const file = form.getAll("file").find((f) => f && typeof f === "object" && f.size > 0);
    const text = [form.get("text"), form.get("title")].find((t) => typeof t === "string" && t.trim());
    const cache = await caches.open("ft-share");
    if (file) {
      await cache.put("./geteilt", new Response(file, { headers: { "x-kind": "file", "x-name": encodeURIComponent(file.name || "") } }));
    } else if (text) {
      await cache.put("./geteilt", new Response(text, { headers: { "x-kind": "text" } }));
    }
  } catch {
    /* dann zeigt die Seite einen Hinweis */
  }
  return Response.redirect("./#/lied-hinzufuegen?geteilt=1", 303);
}
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method === "POST" && new URL(req.url).pathname.endsWith("/teilen")) {
    e.respondWith(receiveShare(req));
    return;
  }
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    e.respondWith(caches.match("./index.html", { ignoreSearch: true, ignoreVary: true }).then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((r) => r || fetch(req)));
});
`;

export function serviceWorker(): Plugin {
  let publicDir = "";
  return {
    name: "floetentrainer-sw",
    apply: "build",
    configResolved(cfg) {
      publicDir = cfg.publicDir;
    },
    generateBundle(_opts, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith(".map"));
      const pub = listFiles(publicDir).map((p) => relative(publicDir, p).split("\\").join("/"));
      const assets = ["./", ...new Set(["index.html", ...files, ...pub])].filter((f) => f !== "sw.js").map((f) => (f === "./" ? f : "./" + f));
      const hash = createHash("sha256").update(assets.join("\n")).digest("hex").slice(0, 12);
      this.emitFile({ type: "asset", fileName: "sw.js", source: SW(`floetentrainer-${hash}`, assets) });
    },
  };
}
