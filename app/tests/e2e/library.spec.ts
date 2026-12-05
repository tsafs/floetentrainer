// Liederbuch (Startseite): Favoriten, zuletzt gespielt, Suche, Filter, Sortierung, Stand beim Zurückkommen.
import { expect, test, type Page } from "@playwright/test";
import { emptyData, menuAction, openMenu, seed, stored } from "./util";

const list = (page: Page) => page.getByTestId("songlist");
const rowTitles = (page: Page) => list(page).locator("li .st").evaluateAll((els) => els.map((e) => e.firstChild!.textContent!.trim()));

test("leeres Liederbuch: Hinweis bei den Favoriten, alle Heft-Lieder alphabetisch, ohne „zuletzt gespielt“", async ({ page }) => {
  await seed(page, emptyData());
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Liederbuch" })).toBeVisible();
  await expect(page.getByTestId("favs")).toContainText("Tippe bei einem Lied auf den Stern");
  await expect(page.getByTestId("recent")).toHaveCount(0);
  const t = await rowTitles(page);
  expect(t.length).toBe(33);
  expect(t[0]).toBe("ABC, die Katze lief im Schnee");
  await expect(page.getByTestId("count")).toHaveText("33");
  // jede Zeile zeigt Komponist und Tonumfang
  const jb = list(page).locator('li[data-song="jingle-bells"]');
  await expect(jb).toContainText("James Lord Pierpont");
  await expect(jb.locator(".rng")).toHaveText("d1–e2");
});

test("Stern in der Liste: Favorit erscheint oben als Kachel, wieder abwählbar; Scrollstand bleibt", async ({ page }) => {
  await seed(page, emptyData());
  await page.goto("./");
  const star = list(page).locator('li[data-song="tourdion"] .favbtn');
  await star.scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => window.scrollY);
  await star.click();
  await expect(page.getByTestId("favs").locator(".tile")).toHaveText([/Tourdion/]);
  expect(await page.evaluate(() => window.scrollY)).toBe(y);
  await expect(list(page).locator('li[data-song="tourdion"] .favbtn')).toHaveAttribute("aria-pressed", "true");
  expect((await stored(page)).songs.tourdion.fav).toBe(true);
  await page.getByTestId("favs").getByRole("link", { name: /Tourdion/ }).click();
  await expect(page.locator(".songhead h1")).toHaveText("Tourdion");
  await page.goBack();
  await list(page).locator('li[data-song="tourdion"] .favbtn').click();
  await expect(page.getByTestId("favs").locator(".tile")).toHaveCount(0);
});

test("Suche filtert sofort nach Titel und Komponist; nichts gefunden ergibt einen Hinweis", async ({ page }) => {
  await seed(page, emptyData());
  await page.goto("./");
  await page.getByTestId("search").fill("eyck");
  expect(await rowTitles(page)).toEqual(["Doen Daphne d’over schoone Maeght", "Engels Nachtegaeltje", "Malle Symen", "Onder de Linde groene"]);
  await expect(page.getByTestId("count")).toHaveText("4 von 33");
  await page.getByTestId("search").fill("noel");
  expect(await rowTitles(page)).toEqual(["Noël nouvelet"]);
  await page.getByTestId("search").fill("xyzzy");
  await expect(page.getByTestId("no-songs")).toContainText("Kein Lied passt zu „xyzzy“");
});

test("Filter: Rubrik und Stimmung kombiniert; Anzahl am Knopf; bleiben nach Neuladen; zurücksetzen", async ({ page }) => {
  await seed(page, emptyData());
  await page.goto("./");
  const filters = page.locator(".filters");
  await expect(filters).toBeHidden();
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  await expect(filters).toBeVisible();
  await filters.getByRole("button", { name: "Weihnachten" }).click();
  await filters.getByRole("button", { name: "fröhlich" }).click();
  await expect(page.getByTestId("filter-count")).toHaveText("2");
  const t = await rowTitles(page);
  expect(t).toContain("Jingle Bells");
  expect(t).not.toContain("Stille Nacht, heilige Nacht");
  expect(t).not.toContain("Hänschen klein");
  await filters.getByRole("button", { name: "schnell" }).click();
  expect(await rowTitles(page)).toEqual(["Jingle Bells"]);
  await page.reload();
  expect(await rowTitles(page)).toEqual(["Jingle Bells"]);
  await expect(page.getByTestId("filter-count")).toHaveText("3");
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  await page.getByRole("button", { name: "Filter zurücksetzen" }).click();
  await expect(page.getByTestId("filter-count")).toHaveText("");
  expect((await rowTitles(page)).length).toBe(33);
});

test("Sortieren: eigenes Feld neben Suche und Filter; Komponist und Rubrik gruppieren; die Wahl bleibt", async ({ page }) => {
  await seed(page, emptyData());
  await page.goto("./");
  // Suche, Filter und Sortieren in einer Zeile
  const y = async (l: import("@playwright/test").Locator) => Math.round((await l.boundingBox())!.y);
  const sortBtn = page.getByRole("button", { name: "Sortieren" });
  expect(await y(sortBtn)).toBe(await y(page.getByRole("button", { name: "Filter", exact: true })));
  expect(Math.abs((await y(sortBtn)) - (await y(page.getByTestId("search"))))).toBeLessThan(10);
  const radios = page.getByTestId("sort").getByRole("radio");
  await expect(radios.first()).toBeHidden();
  await sortBtn.click();
  await expect(radios).toHaveText(["Name", "Komponist", "Rubrik", "Tonumfang"]);
  await page.getByTestId("sort").getByRole("radio", { name: "Komponist" }).click();
  await expect(radios.first()).toBeHidden(); // Feld schließt nach der Wahl
  await expect(list(page).locator(".grouph").first()).toContainText("Thoinot Arbeau");
  // in der Komponisten-Ansicht steht der Name nicht noch einmal in jeder Zeile
  await expect(list(page).locator("li .cmp").first()).toBeHidden();
  await sortBtn.click();
  await page.getByTestId("sort").getByRole("radio", { name: "Rubrik" }).click();
  await expect(list(page).locator(".grouph").first()).toContainText("Weihnachten");
  await page.reload();
  await sortBtn.click();
  await expect(page.getByTestId("sort").getByRole("radio", { name: "Rubrik" })).toHaveAttribute("aria-checked", "true");
  // Filter und Sortieren sind nie gleichzeitig offen
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  await expect(radios.first()).toBeHidden();
  await expect(page.locator(".filters")).toBeVisible();
});

test("Zurück von einem Lied: an derselben Stelle der Liste", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await seed(page, emptyData());
  await page.goto("./");
  const link = list(page).locator('li[data-song="the-water-is-wide"] a');
  await link.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 120));
  const y = await page.evaluate(() => window.scrollY);
  expect(y).toBeGreaterThan(1000);
  await link.click();
  await expect(page.locator(".songhead h1")).toHaveText("The Water Is Wide");
  await page.getByRole("link", { name: "Zurück" }).click();
  await expect(page.getByRole("heading", { name: "Liederbuch" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
  // mit der Zurück-Geste des Browsers ebenso
  await link.click();
  await expect(page.locator(".songhead h1")).toHaveText("The Water Is Wide");
  await page.goBack();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
});

test("zuletzt gespielt: die letzten drei, neueste zuerst, ohne Favoriten", async ({ page }) => {
  await seed(page, { ...emptyData(), recent: ["tourdion", "greensleeves", "musette", "o-tannenbaum", "musette"], songs: { greensleeves: { fav: true } } });
  await page.goto("./");
  await expect(page.getByTestId("recent").locator("li .st")).toHaveText(["Tourdion", "Musette", "O Tannenbaum"]);
});

test("Querformat: das Liederbuch läuft über die volle Breite in einer Spalte", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await seed(page, emptyData());
  await page.goto("./");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(740);
  const a = (await list(page).locator("li").nth(0).boundingBox())!;
  const b = (await list(page).locator("li").nth(1).boundingBox())!;
  expect(b.x).toBe(a.x);
  expect(b.y).toBeGreaterThan(a.y);
});

test("„kann ich“: Doppelhäkchen in der Liste und auf der Liedseite; Filter nach Stand", async ({ page }) => {
  await seed(page, emptyData());
  await page.goto("./");
  const row = list(page).locator('li[data-song="tourdion"]');
  const ck = row.locator(".knownbtn");
  await expect(ck).toHaveAttribute("aria-pressed", "false");
  // links neben dem Stern
  expect((await ck.boundingBox())!.x).toBeLessThan((await row.locator(".favbtn").boundingBox())!.x);
  await ck.click();
  await expect(ck).toHaveAttribute("aria-pressed", "true");
  expect((await stored(page)).songs.tourdion.known).toBe(true);
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  await page.locator(".filters").getByRole("button", { name: "kann ich" }).click();
  expect(await rowTitles(page)).toEqual(["Tourdion"]);
  await page.locator(".filters").getByRole("button", { name: "kann ich" }).click();
  await page.locator(".filters").getByRole("button", { name: "noch nicht" }).click();
  expect(await rowTitles(page)).not.toContain("Tourdion");
  // auf der Liedseite
  await page.goto("./#/lied/greensleeves");
  // im Menü links neben dem ×, vor dem Stern
  await openMenu(page);
  const head = menuAction(page, "known");
  await expect(head).toHaveAttribute("aria-pressed", "false");
  expect((await head.boundingBox())!.x).toBeLessThan((await menuAction(page, "fav").boundingBox())!.x);
  await head.click();
  await expect(head).toHaveAttribute("aria-pressed", "true");
  expect((await stored(page)).songs.greensleeves.known).toBe(true);
});
