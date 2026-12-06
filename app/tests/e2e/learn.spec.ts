// Töne lernen: bekannte Töne wählen, neue Töne vorgestellt, dann ein durchlaufendes Notenband zum schnellen
// Tippen, Auswertung.
import { expect, test, type Page } from "@playwright/test";
import { emptyData, menuTo, seed, stored } from "./util";

const band = (page: Page, ids: string[], buttons: string[]) =>
  page.evaluate(([i, b]) => (window as unknown as { __learnBand(i: string[], b: string[]): void }).__learnBand(i as string[], b as string[]), [ids, buttons] as const);
const curNote = (page: Page) => page.locator("main.learnband").getAttribute("data-note");

test("aus dem Menü: Töne wählen, neue Töne in der alten Reihenfolge vorstellen, dann das Band", async ({ page }) => {
  await seed(page, emptyData());
  await page.goto("./");
  await menuTo(page, "Töne lernen");
  await page.getByRole("button", { name: "Ich kann noch keinen" }).click();
  await expect(page.getByTestId("pool-info")).toContainText("Als Nächstes: h1, a1 und g1, danach c2 und d2");
  await page.getByRole("button", { name: "Alle ohne Vorzeichen" }).click();
  await expect(page.getByTestId("plain-notes").getByRole("button", { name: "c³" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("plain-notes").getByRole("button", { name: "d³" })).toHaveAttribute("aria-pressed", "false");
  await page.getByTestId("half-notes").getByRole("button", { name: "fis¹" }).click();
  await expect(page.getByTestId("pool-info")).toContainText("Als Nächstes: cis2, danach b1 und es1");
  await page.getByRole("button", { name: "Üben" }).click();
  // neuer Ton cis² wird vorgestellt
  await expect(page.locator("main.prac")).toHaveAttribute("data-note", "cis2");
  await page.getByRole("button", { name: "Verstanden" }).click();
  // Notenband mit cis² und bekannten Tönen; schnell hintereinander richtig tippen
  const main = page.locator("main.learnband");
  await expect(main).toBeVisible();
  const buttons = page.getByTestId("band-buttons").locator("button");
  expect(await buttons.count()).toBeLessThanOrEqual(7);
  await expect(page.getByTestId("band-buttons").locator('[data-choice="cis2"]')).toBeVisible();
  for (let i = 0; i < 10; i++) {
    const id = (await curNote(page))!;
    await page.getByTestId("band-buttons").locator(`[data-choice="${id}"]`).dispatchEvent("pointerdown");
  }
  await expect(page.getByTestId("count")).toHaveText("10 von 32");
  await expect(page.locator(".bandtrack .score .hit")).toHaveCount(10);
});

test("Band: falsch tippen färbt rot und wartet; richtig geht sofort weiter; am Ende die Auswertung", async ({ page }) => {
  await seed(page, { ...emptyData(), learn: { known: [], streak: { g1: 4, a1: 0, h1: 0 } } });
  await page.goto("./#/lernen");
  await band(page, ["g1", "a1", "h1", "a1"], ["g1", "a1", "h1", "c2"]);
  const tap = (id: string) => page.getByTestId("band-buttons").locator(`[data-choice="${id}"]`).dispatchEvent("pointerdown");
  await expect(page.getByTestId("count")).toHaveText("0 von 4");
  await tap("g1");
  await expect(page.getByTestId("count")).toHaveText("1 von 4");
  await tap("h1"); // falsch: a¹ ist dran
  await expect(page.getByTestId("band-q")).toContainText("Nicht ganz");
  await expect(page.getByTestId("count")).toHaveText("1 von 4");
  expect(await curNote(page)).toBe("a1");
  await tap("a1");
  await tap("h1");
  await tap("a1");
  await expect(page.getByRole("heading", { name: "Geschafft" })).toBeVisible();
  await expect(page.getByTestId("score")).toHaveText("3 von 4");
  await expect(page.getByTestId("difficult")).toContainText("a");
  await expect(page.getByTestId("learned")).toContainText("Neu gelernt: g");
  const d = await stored(page);
  expect(d.learn.known).toEqual(["g1"]);
});

test("Start: wer schon Töne gewählt hat, wählt vor dem Üben Namen, Griffe oder abwechselnd", async ({ page }) => {
  await seed(page, { ...emptyData(), learn: { known: ["h1", "a1", "g1"], streak: { c2: 0, d2: 0 } } });
  await page.goto("./#/lernen");
  await expect(page.locator('main[data-phase="start"]')).toBeVisible();
  await page.getByRole("button", { name: "Griffe" }).click();
  await page.getByRole("button", { name: "Üben", exact: true }).click();
  await expect(page.getByTestId("band-buttons").locator(".flute").first()).toBeVisible();
  await expect(page.getByTestId("band-q")).toContainText("Griff");
  expect((await stored(page)).learn.mode).toBe("griff");
  // ohne Antwort beenden: zurück zum Start
  await page.getByRole("button", { name: "Üben beenden" }).click();
  await page.getByRole("button", { name: "Abwechselnd" }).click();
  await page.getByRole("button", { name: "Üben", exact: true }).click();
  // abwechselnd: im Lauf des Bands kommen Namen und Griffe vor; die Knöpfe wechseln von Note zu Note
  const seen = new Set<string>();
  const sets = new Set<string>();
  for (let i = 0; i < 12; i++) {
    const box = page.getByTestId("band-buttons");
    seen.add((await box.getAttribute("class"))!.includes("fing") ? "griff" : "name");
    sets.add((await box.locator("button").evaluateAll((bs) => bs.map((b) => (b as HTMLElement).dataset.choice))).join(","));
    const id = (await curNote(page))!;
    await box.locator(`[data-choice="${id}"]`).dispatchEvent("pointerdown");
  }
  expect([...seen].sort()).toEqual(["griff", "name"]);
  expect(sets.size).toBeGreaterThan(6);
  await page.getByRole("button", { name: "Üben beenden" }).click();
  await page.getByRole("button", { name: "Töne auswählen" }).click();
  await expect(page.locator('main[data-phase="choose"]')).toBeVisible();
});

test("Band: die Rückmeldung am Knopf gilt nur für den zuletzt getippten Knopf", async ({ page }) => {
  await seed(page, { ...emptyData(), learn: { known: [], streak: { g1: 0, a1: 0, h1: 0 } } });
  await page.goto("./#/lernen");
  await band(page, ["g1", "a1", "h1", "a1", "g1"], ["g1", "a1", "h1", "c2"]);
  const btns = page.getByTestId("band-buttons");
  const tap = (id: string) => btns.locator(`[data-choice="${id}"]`).dispatchEvent("pointerdown");
  await tap("g1");
  await tap("a1");
  await tap("h1");
  await expect(btns.locator(".tap-ok, .tap-err")).toHaveCount(1);
  await expect(btns.locator('[data-choice="h1"]')).toHaveClass(/tap-ok/);
  await tap("c2"); // falsch
  await expect(btns.locator(".tap-ok, .tap-err")).toHaveCount(1);
  await expect(btns.locator('[data-choice="c2"]')).toHaveClass(/tap-err/);
  // nach dem Aufblinken ist auch diese Markierung weg
  await expect(btns.locator(".tap-ok, .tap-err")).toHaveCount(0);
});
