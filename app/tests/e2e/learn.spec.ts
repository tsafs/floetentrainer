// Töne lernen: bekannte Töne wählen, neue Töne vorgestellt, Karten wie in der früheren Übung, Auswertung.
import { expect, test, type Page } from "@playwright/test";
import { emptyData, menuTo, seed, stored } from "./util";

const card = (page: Page, kind: string, id: string, choices: string[] = []) =>
  page.evaluate(([k, i, c]) => (window as unknown as { __learnCard(k: string, i: string, c: string[]): void }).__learnCard(k as string, i as string, c as unknown as string[]), [kind, id, choices] as const);

test("aus dem Menü: erst Töne wählen; neue Töne werden vorgestellt, gefragt werden nur die unbekannten", async ({ page }) => {
  await seed(page, emptyData());
  await page.goto("./");
  await menuTo(page, "Töne lernen");
  await expect(page.getByRole("heading", { name: "Töne auswählen" })).toBeVisible();
  await page.getByRole("button", { name: "Alle ohne Vorzeichen" }).click();
  await expect(page.getByTestId("pool-info")).toHaveText("Geübt werden 10 Töne.");
  await page.getByTestId("half-notes").getByRole("button", { name: "fis¹" }).click();
  await expect(page.getByTestId("pool-info")).toHaveText("Geübt werden 9 Töne.");
  expect((await stored(page)).learn.known).toContain("fis1");
  await page.getByRole("button", { name: "Üben" }).click();
  const halftones = ["cis1", "es1", "gis1", "b1", "cis2", "es2", "fis2", "gis2", "b2"];
  // erster Schritt: Vorstellung eines neuen Tons (wie früher „Neuer Ton“)
  const main = page.locator("main.prac");
  await expect(main).toHaveAttribute("data-step", "intro");
  expect(halftones).toContain(await main.getAttribute("data-note"));
  await expect(page.getByTestId("panel")).toContainText("Neu");
  await page.getByRole("button", { name: "Verstanden" }).click();
  // weiter mit Vorstellungen und Karten, alle zu Halbtönen
  for (let i = 0; i < 12; i++) {
    const m = page.locator("main.prac");
    const step = await m.getAttribute("data-step");
    const id = (await m.getAttribute("data-note"))!;
    expect(halftones).toContain(id);
    if (step === "intro") await page.getByRole("button", { name: "Verstanden" }).click();
    else {
      await m.locator(`[data-choice="${id}"]`).click();
      await expect(page.getByTestId("panel")).toContainText("Richtig");
      await m.click(); // Tippen geht schneller weiter
    }
  }
  await expect(page.getByTestId("count")).toHaveText(/von 20|Neuer Ton/);
  expect(Number(await page.locator(".bar").getAttribute("aria-valuenow"))).toBeGreaterThan(0);
});

test("Karte falsch: „Nicht ganz“ mit der richtigen Lösung, „Weiter“; „Weiß nicht“; × zeigt die Auswertung; gelernt nach 5 richtigen", async ({ page }) => {
  await seed(page, { ...emptyData(), learn: { known: [], streak: { c1: 4, d1: 0, e1: 0 } } });
  await page.goto("./#/lernen");
  await card(page, "name", "d1", ["c1", "d1", "e1", "f1"]);
  await expect(page.locator("main.prac")).toHaveAttribute("data-kind", "name");
  await page.locator('[data-choice="e1"]').click();
  await expect(page.getByTestId("panel")).toContainText("Nicht ganz");
  await expect(page.locator('[data-choice="d1"]')).toHaveClass(/right/);
  await page.getByRole("button", { name: "Weiter" }).click();
  await card(page, "griff", "e1", ["d1", "e1", "f1", "fis1"]);
  await page.getByRole("button", { name: "Weiß nicht" }).click();
  await expect(page.getByTestId("panel")).toContainText("Auflösung");
  await page.getByRole("button", { name: "Weiter" }).click();
  await card(page, "note", "c1", ["c1", "d1", "cis1", "e1"]);
  await expect(page.locator(".flbig .flute")).toBeVisible();
  await page.locator('[data-choice="c1"]').click();
  await expect(page.getByTestId("panel")).toContainText("Richtig");
  await page.getByRole("button", { name: "Üben beenden" }).click();
  await expect(page.getByRole("heading", { name: "Geschafft" })).toBeVisible();
  await expect(page.getByTestId("score")).toHaveText("1 von 3");
  await expect(page.getByTestId("difficult")).toContainText("d");
  await expect(page.getByTestId("learned")).toContainText("Neu gelernt: c");
  const d = await stored(page);
  expect(d.learn.known).toEqual(["c1"]);
  expect(d.learn.streak.d1).toBe(0);
  await page.getByRole("button", { name: "Töne auswählen" }).click();
  await expect(page.getByTestId("plain-notes").getByRole("button", { name: "c¹" })).toHaveAttribute("aria-pressed", "true");
});
