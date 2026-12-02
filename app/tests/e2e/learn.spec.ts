// Töne lernen: bekannte Töne wählen, neue Töne vorgestellt, Karten wie in der früheren Übung, Auswertung.
import { expect, test, type Page } from "@playwright/test";
import { emptyData, menuTo, seed, stored } from "./util";

const card = (page: Page, kind: string, id: string, choices: string[] = []) =>
  page.evaluate(([k, i, c]) => (window as unknown as { __learnCard(k: string, i: string, c: string[]): void }).__learnCard(k as string, i as string, c as unknown as string[]), [kind, id, choices] as const);

test("aus dem Menü: erst Töne wählen; neue Töne kommen in der alten Reihenfolge, nicht alle auf einmal", async ({ page }) => {
  await seed(page, emptyData());
  await page.goto("./");
  await menuTo(page, "Töne lernen");
  await expect(page.getByRole("heading", { name: "Töne auswählen" })).toBeVisible();
  await page.getByRole("button", { name: "Ich kann noch keinen" }).click();
  await expect(page.getByTestId("pool-info")).toContainText("Als Nächstes: h1, a1 und g1, danach c2 und d2");
  await page.getByRole("button", { name: "Alle ohne Vorzeichen" }).click();
  await page.getByTestId("half-notes").getByRole("button", { name: "fis¹" }).click();
  // Stammtöne und fis¹ bekannt: als Nächstes cis², danach b¹ und es¹
  await expect(page.getByTestId("pool-info")).toContainText("Als Nächstes: cis2, danach b1 und es1");
  expect((await stored(page)).learn.known).toContain("fis1");
  await page.getByRole("button", { name: "Üben" }).click();
  // erster Schritt: Vorstellung des neuen Tons cis² (wie früher „Neuer Ton“)
  const main = page.locator("main.prac");
  await expect(main).toHaveAttribute("data-step", "intro");
  await expect(main).toHaveAttribute("data-note", "cis2");
  await expect(page.getByTestId("panel")).toContainText("Neu");
  await page.getByRole("button", { name: "Verstanden" }).click();
  // danach nur cis² und Wiederholung bekannter Töne – keine anderen Halbtöne
  const allowed = new Set(["cis2", "fis1", "c1", "d1", "e1", "f1", "g1", "a1", "h1", "c2", "d2", "e2", "f2", "g2", "a2", "h2", "c3"]);
  for (let i = 0; i < 10; i++) {
    const m = page.locator("main.prac");
    await expect(m).toHaveAttribute("data-step", "card");
    const id = (await m.getAttribute("data-note"))!;
    expect(allowed.has(id)).toBe(true);
    await m.locator(`[data-choice="${id}"]`).click();
    await expect(page.getByTestId("panel")).toContainText("Richtig");
    await m.click(); // Tippen geht schneller weiter
  }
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
