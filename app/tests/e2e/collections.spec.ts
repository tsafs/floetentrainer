// Übungen und Tonleitern: eigene Menüpunkte, Filter, Einträge öffnen sich wie Lieder.
import { expect, test } from "@playwright/test";
import { emptyData, menuAction, menuDo, menuTo, openMenu, seed, stored } from "./util";

test("Übungen: nach Bereich und Schwierigkeit filtern, öffnen wie ein Lied, zurück zur Liste", async ({ page }) => {
  await seed(page, emptyData());
  await page.goto("./");
  await menuTo(page, "Übungen");
  await expect(page.getByRole("heading", { name: "Übungen", exact: true })).toBeVisible();
  const list = page.getByTestId("exercise-list");
  const total = await list.locator("li").count();
  expect(total).toBeGreaterThanOrEqual(24);
  await page.getByRole("button", { name: "Filter" }).click();
  await page.getByRole("button", { name: "Bindungen (legato)" }).click();
  await expect(list.locator(".grouph")).toHaveText([/Bindungen/]);
  await page.getByRole("button", { name: "Anspruchsvoll" }).click();
  await expect(list.locator("li")).toHaveCount(1);
  await list.locator("li a").first().click();
  await expect(page.locator(".songhead h1")).toHaveText("Legato-Bögen mit weiten Sprüngen");
  await expect(page.getByTestId("exercise-note")).toContainText("Bruch");
  await expect(page.locator(".score svg.sys").first()).toBeVisible();
  // „kann ich“ auf der Liedseite gilt auch für Übungen
  await menuDo(page, "known");
  await expect(menuAction(page, "known")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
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
  await page.getByRole("button", { name: "Filter" }).click();
  await page.getByRole("button", { name: "Moll", exact: true }).click();
  await expect(list.locator(".grouph").first()).toContainText("a-Moll");
  await page.getByRole("button", { name: "Moll harmonisch" }).click();
  await expect(list.locator("li")).toHaveCount(10);
  await list.locator('li[data-song="tl-a-moll-harmonisch"] a').click();
  await expect(page.locator(".songhead h1")).toHaveText("a-Moll: Tonleiter (harmonisch)");
  await expect(page.getByTestId("exercise-note")).toContainText("Leitton");
  await expect(page.getByTestId("key-btn")).toContainText("a-Moll");
  await page.getByRole("link", { name: "Zurück" }).click();
  await expect(page.getByRole("heading", { name: "Tonleitern", exact: true })).toBeVisible();
});

test("Übungen und Tonleitern wie das Liederbuch: Favoriten als Kacheln oben, Suche, Stern in jeder Zeile", async ({ page }) => {
  await seed(page, emptyData());
  await page.goto("./#/tonleitern");
  const list = page.getByTestId("scale-list");
  const favs = page.getByTestId("favs");
  await expect(favs.locator(".tile")).toHaveCount(0);
  await expect(favs).toContainText("Stern");
  // Suche: Tonart und Art, jedes Wort für sich
  await page.getByTestId("search").fill("g-moll harmonisch");
  await expect(list.locator("li")).toHaveCount(1);
  await expect(page.getByTestId("count")).toContainText("1 von");
  await list.locator("li .favbtn").click();
  await expect(favs.locator(".tile")).toHaveText(["g-Moll: Tonleiter (harmonisch)"]);
  // Suche bleibt nach dem Neuzeichnen stehen
  await expect(page.getByTestId("search")).toHaveValue("g-moll harmonisch");
  await page.getByTestId("search").fill("");
  await expect(list.locator('li[data-song="tl-g-moll-harmonisch"] .favbtn')).toHaveAttribute("aria-pressed", "true");
  // Kachel öffnet die Tonleiter, der Stern dort ist an und schaltet zurück
  await favs.locator(".tile a").click();
  await expect(page.locator(".songhead h1")).toHaveText("g-Moll: Tonleiter (harmonisch)");
  await openMenu(page);
  const star = menuAction(page, "fav");
  await expect(star).toHaveAttribute("aria-pressed", "true");
  await star.click();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Zurück" }).click();
  await expect(favs.locator(".tile")).toHaveCount(0);

  // Übungen: Favorit auf der Liedseite setzen, erscheint oben; nicht im Liederbuch
  await page.goto("./#/uebungen");
  await page.getByTestId("search").fill("legato bögen");
  const ex = page.getByTestId("exercise-list");
  await expect(ex.locator("li")).toHaveCount(1);
  await ex.locator("li a").click();
  await menuDo(page, "fav");
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Zurück" }).click();
  await expect(page.getByTestId("favs").locator(".tile")).toHaveText(["Legato-Bögen mit weiten Sprüngen"]);
  expect((await stored(page)).songs["ub-legato-boegen-mit-weiten-spruengen"]?.fav).toBe(true);
  await page.goto("./");
  await expect(page.getByTestId("favs").locator(".tile")).toHaveCount(0);
});
