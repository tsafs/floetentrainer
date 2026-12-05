// Teilen aus einer anderen App (Android, Web Share Target): Chrome schickt die Datei per POST an ./teilen,
// der Service Worker legt sie ab und öffnet „Lied hinzufügen“, das sie gleich einliest.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { emptyData, seed } from "./util";

const XML = readFileSync(new URL("../unit/xml/test-lied.musicxml", import.meta.url), "utf8");

/** Wie Chrome beim Teilen: Formular per POST (multipart) an die share_target-Adresse */
async function share(page: Page, fields: { file?: { name: string; type: string; text: string }; text?: string }) {
  await page.evaluate(async (f) => {
    const form = document.createElement("form");
    form.method = "POST";
    form.action = "./teilen";
    form.enctype = "multipart/form-data";
    if (f.file) {
      const input = document.createElement("input");
      input.type = "file";
      input.name = "file";
      const dt = new DataTransfer();
      dt.items.add(new File([f.file.text], f.file.name, { type: f.file.type }));
      input.files = dt.files;
      form.append(input);
    }
    if (f.text !== undefined) {
      const t = document.createElement("textarea");
      t.name = "text";
      t.value = f.text;
      form.append(t);
    }
    document.body.append(form);
    form.submit();
  }, fields);
}

async function withServiceWorker(page: Page) {
  await seed(page, emptyData());
  await page.goto("./");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }));
  });
}

test("Geteilte MusicXML-Datei landet direkt in „Lied hinzufügen“", async ({ page }) => {
  await withServiceWorker(page);
  await share(page, { file: { name: "Aus Andromr.musicxml", type: "application/octet-stream", text: XML } });
  await expect(page).toHaveURL(/#\/lied-hinzufuegen$/);
  await expect(page.locator(".srcline")).toContainText("Aus Andromr.musicxml");
  await expect(page.getByRole("button", { name: "Lied übernehmen" })).toBeVisible();
  // Abgeholt: Neu laden zeigt wieder die leere Eingabe
  await page.goto("./#/lied-hinzufuegen?geteilt=1");
  await expect(page.getByTestId("msg")).toContainText("nicht angekommen");
});

test("Geteilter ABC-Text wird ebenso gelesen", async ({ page }) => {
  await withServiceWorker(page);
  await share(page, { text: "X:1\nT:Geteiltes Lied\nM:3/4\nL:1/4\nK:G\nG A B | c2 B | A3 |]" });
  await expect(page.locator(".srcline")).toContainText("Eingefügter Text");
  await expect(page.getByRole("button", { name: "Lied übernehmen" })).toBeVisible();
});

test("Das Manifest meldet die App als Ziel zum Teilen", async ({ request }) => {
  const m = await (await request.get("manifest.webmanifest")).json();
  expect(m.share_target).toMatchObject({ action: "/floetentrainer/teilen", method: "POST", enctype: "multipart/form-data" });
  expect(m.share_target.params.files[0].accept).toEqual(expect.arrayContaining(["application/vnd.recordare.musicxml+xml", ".mxl"]));
});
