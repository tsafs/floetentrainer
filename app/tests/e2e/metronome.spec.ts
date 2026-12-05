// Metronom: über das Menü erreichbar, Taktart und Tempo einstellen, Klicks mit betonter Eins, gemerkt.
import { expect, test } from "@playwright/test";
import { audioLog, FAKE_AUDIO } from "./fake-audio";
import { emptyData, main, menuTo, seed, stored } from "./util";

test("Taktart und Tempo wählen, Start klickt im Takt mit betonter Eins, Stopp hält an", async ({ page }) => {
  await page.addInitScript(FAKE_AUDIO);
  await seed(page, emptyData());
  await page.goto("./");
  await menuTo(page, "Metronom");
  await expect(page).toHaveURL(/#\/metronom$/);
  await expect(main(page).getByRole("heading", { name: "Metronom" })).toBeVisible();

  // Standard: 4/4, 80
  await expect(page.getByRole("button", { name: "4/4" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("bpm")).toHaveText("80");
  await expect(page.getByTestId("beats").locator(".mdot")).toHaveCount(4);

  await page.getByRole("button", { name: "3/4" }).click();
  await expect(page.getByRole("button", { name: "3/4" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("beats").locator(".mdot")).toHaveCount(3);
  await page.getByTestId("bpm-range").fill("120");
  await expect(page.getByTestId("bpm")).toHaveText("120");
  await page.getByRole("button", { name: "schneller" }).click();
  await page.getByRole("button", { name: "langsamer" }).click();
  await page.getByRole("button", { name: "langsamer" }).click();
  await expect(page.getByTestId("bpm")).toHaveText("119");
  await page.getByRole("button", { name: "schneller" }).click();
  await expect(page.getByTestId("tempo-name")).toHaveText("Allegretto");

  await page.getByTestId("toggle").click();
  await expect(page.getByTestId("toggle")).toHaveText("Stopp");
  await expect(page.getByTestId("beats").locator(".mdot.on")).toHaveCount(1);
  await expect.poll(async () => (await audioLog(page)).filter((e) => e.kind === "click").length, { timeout: 5000 }).toBeGreaterThanOrEqual(7);
  await page.getByTestId("toggle").click();
  await expect(page.getByTestId("toggle")).toHaveText("Start");

  const clicks = (await audioLog(page)).filter((e) => e.kind === "click");
  // Eins hoch, dann zwei tiefere; Abstand 0,5 s bei 120
  expect(clicks.slice(0, 7).map((c) => c.freq)).toEqual([1900, 1250, 1250, 1900, 1250, 1250, 1900]);
  expect(clicks[1].start - clicks[0].start).toBeCloseTo(0.5, 3);

  expect((await stored(page)).metronome).toEqual({ meter: "3/4", bpm: 120 });
  await page.reload();
  await expect(page.getByRole("button", { name: "3/4" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("bpm")).toHaveText("120");
});

test("Im Takt tippen stellt das Tempo ein", async ({ page }) => {
  await seed(page, emptyData());
  await page.goto("./#/metronom");
  await page.clock.install();
  const tap = page.getByRole("button", { name: "Im Takt tippen" });
  for (let i = 0; i < 4; i++) {
    await tap.dispatchEvent("pointerdown");
    await page.clock.runFor(600);
  }
  // 600 ms Abstand = 100 Schläge pro Minute (Zeitgeber im Browser leicht ungenau)
  await expect(page.getByTestId("bpm")).toHaveText(/^(99|100|101)$/);
});
