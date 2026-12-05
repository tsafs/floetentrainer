// Menü oben rechts: Öffnen, Schließen auf allen Wegen, Einträge, Markierung, wo es fehlt.
import { expect, test, type Page } from "@playwright/test";
import { emptyData, menuTo, seed } from "./util";

const sampleData = emptyData;

const menuBtn = (page: Page) => page.getByRole("button", { name: "Menü", exact: true });
const menu = (page: Page) => page.getByRole("dialog", { name: "Menü" });

async function openMenu(page: Page) {
  await menuBtn(page).click();
  await expect(menu(page)).toBeVisible();
  await expect(menuBtn(page)).toHaveAttribute("aria-expanded", "true");
  await expect(menu(page)).toHaveCSS("transform", "none"); // fertig eingeglitten
}

test("Einträge in der abgestimmten Reihenfolge, Fokus auf dem ersten, aktuelle Seite markiert", async ({ page }) => {
  await seed(page, sampleData());
  await page.goto("./");
  await expect(menu(page)).toBeHidden();
  await expect(menuBtn(page)).toHaveAttribute("aria-controls", "menu");
  await openMenu(page);
  const links = menu(page).getByRole("link");
  await expect(links).toHaveText(["Liederbuch", "Lied hinzufügen", "Übungen", "Tonleitern", "Töne lernen", "Grifftabelle", "Metronom", "Einstellungen"]);
  await expect(links.first()).toBeFocused();
  await expect(menu(page).locator('[aria-current="page"]')).toHaveText("Liederbuch");
  // Der Rest der Seite ist gesperrt
  await expect(page.locator("#app")).toHaveJSProperty("inert", true);

  await page.goto("./#/griffe");
  await openMenu(page);
  await expect(menu(page).locator('[aria-current="page"]')).toHaveText("Grifftabelle");
});

test("Schließen: ×, Abdunklung, Escape, Zurück – Fokus zurück auf den Knopf, Seite und Adresse bleiben", async ({ page }) => {
  await seed(page, sampleData());
  await page.goto("./#/einstellungen");
  const before = await page.evaluate(() => history.length);

  await openMenu(page);
  await menu(page).getByRole("button", { name: "Menü schließen" }).click();
  await expect(menu(page)).toBeHidden();
  await expect(menuBtn(page)).toBeFocused();
  await expect(menuBtn(page)).toHaveAttribute("aria-expanded", "false");

  await openMenu(page);
  await page.mouse.click(10, 300); // links neben der Leiste
  await expect(menu(page)).toBeHidden();

  await openMenu(page);
  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  await expect(menuBtn(page)).toBeFocused();

  // Zurück-Geste: schließt nur das Menü, die Seite bleibt
  await openMenu(page);
  await page.goBack();
  await expect(menu(page)).toBeHidden();
  await expect(page).toHaveURL(/#\/einstellungen$/);
  await expect(page.getByRole("heading", { name: "Einstellungen" })).toBeVisible();
  await expect(page.locator("#app")).toHaveJSProperty("inert", false);

  // Der Verlauf ist nicht gewachsen: jeder Weg hat seinen Eintrag wieder zurückgenommen
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => history.length)).toBe(before + 1);
  expect(await page.evaluate(() => history.state)).toBeNull();
});

test("Eintrag führt zur Seite; Zurück danach führt zur vorigen Seite; aktuelle Seite wählen schließt nur", async ({ page }) => {
  await seed(page, sampleData());
  await page.goto("./#/griffe");
  let renders = 0;
  await page.exposeFunction("__countRender", () => renders++);
  await page.evaluate(() => {
    const app = document.getElementById("app")!;
    new MutationObserver(() => (window as unknown as { __countRender(): void }).__countRender()).observe(app, { childList: true });
  });

  await menuTo(page, "Lied hinzufügen");
  await expect(page).toHaveURL(/#\/lied-hinzufuegen$/);
  await expect(page.getByRole("heading", { name: "Lied hinzufügen", exact: true })).toBeVisible();
  await page.waitForTimeout(150);
  expect(renders).toBe(1); // genau einmal gezeichnet

  await page.goBack();
  await expect(page).toHaveURL(/#\/griffe$/);
  await expect(page.getByRole("heading", { name: "Grifftabelle" })).toBeVisible();

  renders = 0;
  await menuTo(page, "Grifftabelle");
  await page.waitForTimeout(150);
  expect(renders).toBe(0);
  await expect(page).toHaveURL(/#\/griffe$/);

  await menuTo(page, "Liederbuch");
  await expect(page.getByRole("heading", { name: "Liederbuch" })).toBeVisible();
  await menuTo(page, "Einstellungen");
  await expect(page.getByRole("heading", { name: "Einstellungen" })).toBeVisible();
});

test("Tab läuft in der Leiste im Kreis", async ({ page }) => {
  await seed(page, sampleData());
  await page.goto("./");
  await openMenu(page);
  const links = menu(page).getByRole("link");
  await expect(links.first()).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(menu(page).getByRole("button", { name: "Menü schließen" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(links.last()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(menu(page).getByRole("button", { name: "Menü schließen" })).toBeFocused();
});

test("Menüknopf auf allen Seiten: Liederbuch, Liedseite, Lied hinzufügen, Einstellungen, Grifftabelle, Tonseite", async ({ page }) => {
  await seed(page, sampleData());
  for (const route of ["", "#/lied/haenschen-klein", "#/lied-hinzufuegen", "#/einstellungen", "#/griffe", "#/ton/fis1"]) {
    await page.goto("./" + route);
    await expect(menuBtn(page), route).toBeVisible();
    const box = (await menuBtn(page).boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});

test("kein Menü auf der Seite „Daten nicht lesbar“", async ({ page }) => {
  await seed(page, "{kaputt");
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Daten nicht lesbar" })).toBeVisible();
  await expect(menuBtn(page)).toHaveCount(0);
});

test("Querformat 740 × 360: alle Einträge ohne Scrollen sichtbar", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await seed(page, sampleData());
  await page.goto("./");
  await openMenu(page);
  const box = (await menu(page).boundingBox())!;
  expect(box.x + box.width).toBeCloseTo(740, 0); // rechts angedockt
  const links = menu(page).getByRole("link");
  for (let i = 0; i < 8; i++) {
    await expect(links.nth(i)).toBeInViewport({ ratio: 1 });
    expect((await links.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await links.nth(7).click();
  await expect(page.getByRole("heading", { name: "Einstellungen" })).toBeVisible();
});

for (const vp of [
  { width: 360, height: 740 },
  { width: 740, height: 360 },
]) {
  test(`Knopf immer an derselben Stelle oben rechts, das × genau darauf (${vp.width} × ${vp.height})`, async ({ page }) => {
    await page.setViewportSize(vp);
    await seed(page, sampleData());
    const spots: { x: number; y: number; width: number; height: number }[] = [];
    for (const route of ["", "#/einstellungen", "#/lied-hinzufuegen", "#/griffe"]) {
      await page.goto("./" + route);
      const b = (await menuBtn(page).boundingBox())!;
      spots.push(b);
      expect(b.x + b.width, route).toBeGreaterThan(vp.width - 24); // in der Ecke
      expect(b.y, route).toBeLessThan(24);
    }
    for (const b of spots) expect(b).toEqual(spots[0]);
    await openMenu(page);
    expect((await menu(page).getByRole("button", { name: "Menü schließen" }).boundingBox())!).toEqual(spots[0]);
  });
}

test("Titel stößt nicht an den Knopf: Kopfzeile hält Platz frei", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await seed(page, sampleData());
  await page.goto("./#/lied-hinzufuegen");
  const h = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
  const b = (await menuBtn(page).boundingBox())!;
  expect(h.x + h.width).toBeLessThanOrEqual(b.x + 12);
});

test("Neu geladen bei offenem Menü: kein überzähliger Verlaufseintrag", async ({ page }) => {
  await seed(page, sampleData());
  await page.goto("./#/griffe");
  await page.goto("./#/einstellungen");
  await openMenu(page);
  await page.reload();
  await expect(menu(page)).toBeHidden();
  await expect.poll(() => page.evaluate(() => history.state)).toBeNull();
  await page.goBack();
  await expect(page).toHaveURL(/#\/griffe$/);
});

test("Tastatur: der Menüknopf kommt beim Tabben vor dem Seiteninhalt", async ({ page }) => {
  await seed(page, sampleData());
  await page.goto("./#/griffe");
  await page.keyboard.press("Tab");
  await expect(menuBtn(page)).toBeFocused();
});

test("Seitenwechsel bei offenem Menü: ein Zurück je sichtbarer Seite", async ({ page }) => {
  await seed(page, sampleData());
  await page.goto("./#/lied-hinzufuegen");
  await page.evaluate(() => (location.hash = "#/griffe"));
  await expect(page).toHaveURL(/#\/griffe$/);
  await openMenu(page);
  // Die App wechselt selbst die Seite (z. B. nach dem Hinzufügen eines Lieds), während das Menü offen ist
  await page.evaluate(() => (location.hash = "#/einstellungen"));
  await expect(page).toHaveURL(/#\/einstellungen$/);
  await expect(menu(page)).toBeHidden();
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/#\/griffe$/);
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/#\/lied-hinzufuegen$/);
  await expect(page.getByRole("heading", { name: "Lied hinzufügen", exact: true })).toBeVisible();
});
