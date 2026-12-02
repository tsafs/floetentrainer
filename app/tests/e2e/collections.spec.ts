// Übungen und Tonleitern: eigene Menüpunkte, Filter, Einträge öffnen sich wie Lieder.
import { expect, test } from "@playwright/test";
import { emptyData, menuTo, seed, stored } from "./util";

test("Übungen: nach Bereich und Schwierigkeit filtern, öffnen wie ein Lied, zurück zur Liste", async ({ page }) => {
  await seed(page, emptyData());
  await page.goto("./");
  await menuTo(page, "Übungen");
  await expect(page.getByRole("heading", { name: "Übungen", exact: true })).toBeVisible();
  const list = page.getByTestId("exercise-list");
  const total = await list.locator("li").count();
  expect(total).toBeGreaterThanOrEqual(24);
  await page.getByRole("button", { name: "Bindungen (legato)" }).click();
  await expect(list.locator(".grouph")).toHaveText([/Bindungen/]);
  await page.getByRole("button", { name: "Anspruchsvoll" }).click();
  await expect(list.locator("li")).toHaveCount(1);
  await list.locator("li a").first().click();
  await expect(page.locator(".songhead h1")).toHaveText("Legato-Bögen mit weiten Sprüngen");
  await expect(page.getByTestId("exercise-note")).toContainText("Bruch");
  await expect(page.locator(".score svg.sys").first()).toBeVisible();
  await expect(page.locator(".songhead .favbtn")).toBeHidden();
  // „kann ich“ auf der Liedseite gilt auch für Übungen
  await page.locator(".songhead .knownbtn").click();
  await page.getByRole("link", { name: "Zurück" }).click();
  await expect(page.getByRole("heading", { name: "Übungen", exact: true })).toBeVisible();
  await expect(list.locator("li .knownbtn").first()).toHaveAttribute("aria-pressed", "true");
  // Übungen stehen nicht im Liederbuch und nicht unter „zuletzt gespielt“
  expect((await stored(page)).recent).toEqual([]);
});

test("Tonleitern: im Quintenzirkel, nach Dur/Moll und Art filtern; Tonleiter öffnet sich mit Tempo und Tonart", async ({ page }) => {
  await seed(page, emptyData());
  await page.goto("./");
  await menuTo(page, "Tonleitern");
  const list = page.getByTestId("scale-list");
  await expect(list.locator(".grouph").first()).toContainText("C-Dur");
  await page.getByRole("button", { name: "Moll", exact: true }).click();
  await expect(list.locator(".grouph").first()).toContainText("a-Moll");
  await page.getByRole("button", { name: "Moll harmonisch" }).click();
  await expect(list.locator("li")).toHaveCount(10);
  await list.locator('li[data-song="tl-a-moll-harmonisch"] a').click();
  await expect(page.locator(".songhead h1")).toHaveText("a-Moll: Tonleiter (harmonisch)");
  await expect(page.getByTestId("exercise-note")).toContainText("Leitton");
  await expect(page.getByTestId("key-btn")).toContainText("a-Moll");
  await page.getByRole("link", { name: "Zurück" }).click();
  await expect(page.getByRole("heading", { name: "Tonleitern" })).toBeVisible();
});
