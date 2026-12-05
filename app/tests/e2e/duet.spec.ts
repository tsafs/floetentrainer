// Duett aus der Notenerkennung (Andromr): zwei Stimmen, Fine und Da Capo selbst erkannt (Fermate am
// Abschnittsende), Liedseite mit einem Knopf für die Stimme (1. → 2. → beide) und „Fine“ / „D.C. al Fine“.
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { audioLog, FAKE_AUDIO } from "./fake-audio";
import { emptyData, seed, stored } from "./util";

const xmlPath = (name: string) => fileURLToPath(new URL(`../unit/xml/${name}`, import.meta.url));

test("Bourlesque: Fine/D.C. ohne Auswahl, Stimmen-Knopf 1. → 2. → beide", async ({ page }) => {
  await page.addInitScript(FAKE_AUDIO);
  await seed(page, emptyData());
  await page.goto("./#/lied-hinzufuegen");
  await page.getByTestId("abc-file").setInputFiles(xmlPath("bourlesque-andromr.musicxml"));

  await expect(page.getByTestId("voices-0")).toContainText("Zwei Stimmen: 1. Stimme, 2. Stimme");
  // keine Auswahl beim Einlesen: gespielt wird wie im Notenblatt
  await expect(page.getByTestId("fine-0")).toHaveCount(0);
  await expect(page.getByTestId("dc-0")).toHaveCount(0);
  await expect(page.getByTestId("jumps-0")).toContainText("Fine nach Takt 5");
  await expect(page.getByTestId("preview-0").locator("text.jmp")).toHaveText(["Fine", "D.C. al Fine"]);
  await page.getByTestId("title-0").fill("Bourlesque");
  await page.getByRole("button", { name: "Lied übernehmen" }).click();

  const own = (await stored(page)).ownSongs[0];
  expect(own).toMatchObject({ title: "Bourlesque", format: "musicxml" });
  expect(own.fine).toBeUndefined();

  await page.goto(`./#/lied/${own.id}`);
  await expect(page.locator(".songpage h1")).toHaveText("Bourlesque");
  await expect(page.locator(".scorebox text.jmp")).toHaveText(["Fine", "D.C. al Fine"]);
  const btn = page.getByTestId("voice-btn");
  await expect(btn).toHaveText("1. Stimme");
  const noteCount = async () => page.locator(".scorebox .score").evaluate((el) => el.querySelectorAll("[data-id]").length);
  const first = await noteCount();

  // Anhören läuft (die genaue Reihenfolge mit Da Capo prüft tests/unit/musicxml.test.ts)
  await page.getByRole("button", { name: "Abspielen" }).first().click();
  await expect.poll(async () => (await audioLog(page, "tone")).length, { timeout: 5000 }).toBeGreaterThan(3);
  await page.getByRole("button", { name: /Stopp|Anhalten|Abspielen/ }).first().click();

  await btn.click();
  await expect(btn).toHaveText("2. Stimme");
  await expect(page.locator(".scorebox text.jmp")).toHaveText(["Fine", "D.C. al Fine"]);
  expect((await stored(page)).songs[own.id].voice).toBe(1);
  const second = await noteCount();
  expect(second).not.toBe(first);

  // beide Stimmen untereinander, je Zeile ein Bild; Sprungzeichen nur einmal
  await btn.click();
  await expect(btn).toHaveText("Beide Stimmen");
  expect((await stored(page)).songs[own.id].voice).toBe(-1);
  await expect(page.locator(".scorebox .score.voices")).toHaveCount(1);
  await expect(page.locator(".scorebox g.voice2").first()).toBeVisible();
  expect(await noteCount()).toBe(first + second);
  await expect(page.locator(".scorebox text.jmp")).toHaveText(["Fine", "D.C. al Fine"]);
  await page.reload();
  await expect(btn).toHaveText("Beide Stimmen");

  // beide klingen: deutlich mehr Töne als die erste Stimme allein in derselben Zeit
  const t0 = (await audioLog(page, "tone")).length;
  await page.getByRole("button", { name: "Abspielen" }).first().click();
  await expect.poll(async () => (await audioLog(page, "tone")).length - t0, { timeout: 6000 }).toBeGreaterThan(6);
  await expect.poll(async () => page.locator(".scorebox g.voice2 .cur").count(), { timeout: 6000 }).toBeGreaterThan(0);
  await page.getByRole("button", { name: /Stopp|Anhalten|Abspielen/ }).first().click();

  // und wieder zur ersten
  await btn.click();
  await expect(btn).toHaveText("1. Stimme");
  await expect(page.locator(".scorebox .score.voices")).toHaveCount(0);
});
