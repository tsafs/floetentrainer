// Töne lernen: bekannte Töne wählen, Karten beantworten, gelernte Töne kommen dazu.
import { expect, test } from "@playwright/test";
import { emptyData, menuTo, seed, stored } from "./util";

test("aus dem Menü: erst Töne wählen, dann üben; nur unbekannte Töne werden gefragt", async ({ page }) => {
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
  await expect(page.getByRole("heading", { name: "Töne lernen" })).toBeVisible();
  const halftones = ["cis1", "es1", "gis1", "b1", "cis2", "es2", "fis2", "gis2", "b2"];
  for (let i = 0; i < 5; i++) {
    const c = page.getByTestId("learn-choices");
    const id = (await c.getAttribute("data-note"))!;
    expect(halftones).toContain(id);
    await expect(page.getByTestId("learn-progress")).toHaveText(`${i + 1} / 20`);
    await c.locator(`[data-choice="${id}"]`).click();
    await expect(c.locator(`[data-choice="${id}"]`)).toHaveClass(/right/);
    await expect(page.getByTestId("learn-progress")).toHaveText(`${i + 2} / 20`);
  }
});

test("falsche Antwort: richtige Lösung wird gezeigt, „Weiter“; Auswertung nach „Fertig“; ein Ton wird nach 5 richtigen gelernt", async ({ page }) => {
  await seed(page, { ...emptyData(), learn: { known: [], streak: { c1: 4 } } });
  await page.goto("./#/lernen");
  const card = (kind: string, id: string, choices: string[]) =>
    page.evaluate(([k, i, c]) => (window as unknown as { __learnCard(k: string, i: string, c: string[]): void }).__learnCard(k as string, i as string, c as unknown as string[]), [kind, id, choices] as const);
  await card("name", "d1", ["c1", "d1", "e1", "f1"]);
  await page.locator('[data-choice="e1"]').click();
  await expect(page.locator('[data-choice="e1"]')).toHaveClass(/wrong/);
  await expect(page.locator('[data-choice="d1"]')).toHaveClass(/right/);
  await expect(page.getByTestId("learn-feedback")).toContainText("richtig ist");
  await page.getByRole("button", { name: "Weiter" }).click();
  await card("gripname", "c1", ["c1", "d1", "cis1", "e1"]);
  await page.locator('[data-choice="c1"]').click();
  await page.getByRole("button", { name: "Fertig" }).click();
  await expect(page.getByTestId("learn-score")).toContainText("1 von 2 richtig");
  await expect(page.getByTestId("learn-learned")).toContainText("Neu gelernt: c");
  await expect(page.getByTestId("learn-hard")).toContainText("d");
  const d = await stored(page);
  expect(d.learn.known).toEqual(["c1"]);
  expect(d.learn.streak.d1).toBe(0);
  await page.getByRole("button", { name: "Töne auswählen" }).click();
  await expect(page.getByTestId("plain-notes").getByRole("button", { name: "c¹" })).toHaveAttribute("aria-pressed", "true");
});
