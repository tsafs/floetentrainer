// Einstellungen: Darstellung, Sicherung, Zurücksetzen.

import { defaultData, type AppData, type Theme } from "../store/data";
import { applyTheme } from "./theme";
import { backupFileName, backupJson, parseBackup } from "../store/storage";
import { esc, topbar, type Ctx, type View } from "./common";

const THEME_OPTIONS: [Theme, string][] = [
  ["auto", "Wie das Handy"],
  ["light", "Hell"],
  ["dark", "Dunkel"],
];

/** Bestätigung vor dem Einlesen; nennt die eigenen Lieder, weil sie mit ersetzt werden */
function importText(inBackup: number, now: number): string {
  const has = inBackup ? ` und enthält ${inBackup === 1 ? "ein eigenes Lied" : `${inBackup} eigene Lieder`}` : "";
  const lost = now ? (now === 1 ? ", auch dein eigenes Lied" : `, auch deine ${now} eigenen Lieder`) : "";
  return `Die Sicherung ist in Ordnung${has}. Sie ersetzt alle jetzigen Daten${lost}.`;
}

export const settingsView: View = (root, ctx) => {
  let confirmReset = false;
  let pendingImport: AppData | null = null;
  let message: { ok: boolean; text: string } | null = null;

  function render() {
    const d = ctx.data;
    const s = d.settings;
    root.innerHTML = `
<main class="screen page settings">
  ${topbar("Einstellungen")}
  <section><h2>Darstellung</h2>
    <div class="seg" role="group" aria-label="Darstellung">${THEME_OPTIONS.map(
      ([v, label]) => `<button data-theme-opt="${v}" aria-pressed="${s.theme === v}">${label}</button>`,
    ).join("")}</div>
  </section>
  <section><h2>Sicherung</h2>
    <p class="help">Alle Daten liegen nur in diesem Browser: Favoriten, Tempo je Lied und deine eigenen Lieder. Eine Sicherung ist eine kleine Datei, die du aufheben und später wieder einlesen kannst.</p>
    <div class="btnrow">
      <button class="big alt" data-act="export">Sicherung herunterladen</button>
      <button class="big alt" data-act="import">Sicherung einlesen</button>
      <input type="file" accept=".json,application/json" hidden data-testid="import-file">
    </div>
    ${
      pendingImport
        ? `<div class="confirm"><p data-testid="import-info">${importText(pendingImport.ownSongs.length, d.ownSongs.length)}</p><div class="btnrow"><button class="big" data-act="import-yes">Sicherung übernehmen</button><button class="big alt" data-act="import-no">Abbrechen</button></div></div>`
        : ""
    }
    ${message ? `<p class="msg ${message.ok ? "ok" : "err"}" data-testid="msg">${esc(message.text)}</p>` : ""}
  </section>
  <section><h2>Zurücksetzen</h2>
    ${
      confirmReset
        ? `<div class="confirm"><p>Wirklich alles löschen? Favoriten, Einstellungen${d.ownSongs.length ? " und eigene Lieder" : ""} gehen verloren.</p><div class="btnrow"><button class="big danger" data-act="reset-yes">Ja, alles löschen</button><button class="big alt" data-act="reset-no">Abbrechen</button></div></div>`
        : `<button class="big alt" data-act="reset">Alles zurücksetzen</button>`
    }
  </section>
</main>`;
    bind();
  }

  function bind() {
    const d = ctx.data;
    root.querySelectorAll<HTMLButtonElement>("[data-theme-opt]").forEach((b) =>
      b.addEventListener("click", () => {
        d.settings.theme = b.dataset.themeOpt as Theme;
        applyTheme(d.settings.theme);
        ctx.save();
        render();
      }),
    );
    const on = (act: string, fn: () => void) => root.querySelector(`[data-act="${act}"]`)?.addEventListener("click", fn);
    on("export", () => {
      const blob = new Blob([backupJson(ctx.data)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = backupFileName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      message = { ok: true, text: "Sicherung wurde heruntergeladen." };
      render();
    });
    const file = root.querySelector('input[type="file"]') as HTMLInputElement;
    on("import", () => file.click());
    file.addEventListener("change", async () => {
      const f = file.files?.[0];
      if (!f) return;
      try {
        pendingImport = parseBackup(await f.text());
        message = null;
      } catch (e) {
        pendingImport = null;
        message = { ok: false, text: (e as Error).message };
      }
      render();
    });
    on("import-yes", () => {
      if (pendingImport) replaceData(ctx, pendingImport);
      pendingImport = null;
      message = { ok: true, text: "Sicherung eingelesen." };
      render();
    });
    on("import-no", () => {
      pendingImport = null;
      render();
    });
    on("reset", () => {
      confirmReset = true;
      render();
    });
    on("reset-no", () => {
      confirmReset = false;
      render();
    });
    on("reset-yes", () => {
      confirmReset = false;
      replaceData(ctx, defaultData());
      message = { ok: true, text: "Alles wurde zurückgesetzt." };
      render();
    });
  }

  render();
};

export function replaceData(ctx: Ctx, data: AppData): void {
  // Inhalt ersetzen, damit alle Verweise auf ctx.data gültig bleiben
  for (const k of Object.keys(ctx.data) as (keyof AppData)[]) delete (ctx.data as unknown as Record<string, unknown>)[k];
  Object.assign(ctx.data, data);
  applyTheme(ctx.data.settings.theme);
  ctx.save();
}
