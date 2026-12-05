// Duett aus der Notenerkennung (Andromr): zwei Stimmen, Fine und Da Capo von Hand (Vorschlag aus der Fermate),
// Liedseite mit Umschalter für die Stimme und „Fine“ / „D.C. al Fine“ im Notenbild.
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { audioLog, FAKE_AUDIO } from "./fake-audio";
import { emptyData, seed, stored } from "./util";

const xmlPath = (name: string) => fileURLToPath(new URL(`../unit/xml/${name}`, import.meta.url));

test("Bourlesque: Vorschlag für Fine übernehmen, Liedseite mit Fine/D.C. und Umschalter für die Stimme", async ({ page }) => {
  await page.addInitScript(FAKE_AUDIO);
  await seed(page, emptyData());
  await page.goto("./#/lied-hinzufuegen");
  await page.getByTestId("abc-file").setInputFiles(xmlPath("bourlesque-andromr.musicxml"));

  await expect(page.getByTestId("voices-0")).toContainText("Zwei Stimmen: 1. Stimme, 2. Stimme");
  await expect(page.getByTestId("jumps-suggest-0")).toContainText("Takt 5");
  await page.getByRole("button", { name: "So einstellen" }).click();
  await expect(page.getByTestId("fine-0")).toHaveValue("4");
  await expect(page.getByTestId("dc-0")).toBeChecked();
  await expect(page.getByTestId("jumps-suggest-0")).toHaveCount(0);
  await expect(page.getByTestId("preview-0").locator("text.jmp")).toHaveText(["Fine", "D.C. al Fine"]);
  await page.getByTestId("title-0").fill("Bourlesque");
  await page.getByRole("button", { name: "Lied übernehmen" }).click();

  const own = (await stored(page)).ownSongs[0];
  expect(own).toMatchObject({ title: "Bourlesque", format: "musicxml", fine: 4, dc: true });

  await page.goto(`./#/lied/${own.id}`);
  await expect(page.locator(".songpage h1")).toHaveText("Bourlesque");
  await expect(page.locator(".scorebox text.jmp")).toHaveText(["Fine", "D.C. al Fine"]);
  const voice = (name: string) => page.locator(".voicerow").getByRole("button", { name });
  await expect(voice("1. Stimme")).toHaveAttribute("aria-pressed", "true");
  const firstPitches = async () => page.locator(".scorebox .score").evaluate((el) => el.querySelectorAll("[data-id]").length);
  const before = await firstPitches();

  // Anhören läuft (die genaue Reihenfolge mit Da Capo prüft tests/unit/musicxml.test.ts)
  await page.getByRole("button", { name: "Abspielen" }).first().click();
  await expect.poll(async () => (await audioLog(page, "tone")).length, { timeout: 5000 }).toBeGreaterThan(3);
  await page.getByRole("button", { name: /Stopp|Anhalten|Abspielen/ }).first().click();

  await voice("2. Stimme").click();
  await expect(voice("2. Stimme")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".scorebox text.jmp")).toHaveText(["Fine", "D.C. al Fine"]);
  expect((await stored(page)).songs[own.id].voice).toBe(1);
  expect(await firstPitches()).not.toBe(before);
  await page.reload();
  await expect(voice("2. Stimme")).toHaveAttribute("aria-pressed", "true");
});
