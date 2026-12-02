// Bildschirmfotos für die Durchsicht (nur mit SHOTS=1): SHOTS=1 npx playwright test shots
// Optional SCHEME=dark. Die Bilder landen in app/shots/ (Name: Größe-Kürzel-Farbschema.png).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test, type Page } from "@playwright/test";
import { FAKE_AUDIO } from "./fake-audio";

test.skip(!process.env.SHOTS, "nur auf Wunsch");

const SIZES = [
  { name: "360x740", width: 360, height: 740 },
  { name: "740x360", width: 740, height: 360 },
  { name: "412x915", width: 412, height: 915 },
  { name: "915x412", width: 915, height: 412 },
  { name: "desktop", width: 1280, height: 800 },
];
const OUT = "shots";
const scheme = (process.env.SCHEME as "light" | "dark") ?? "light";

const xml = readFileSync(fileURLToPath(new URL("../unit/xml/test-lied.musicxml", import.meta.url)), "utf8");
const DATA = {
  version: 3,
  app: "floetentrainer",
  songs: { "jingle-bells": { fav: true, known: true }, greensleeves: { fav: true }, "o-tannenbaum": { fav: true, known: true }, tourdion: { fav: true }, "alle-meine-entchen": { known: true }, "malle-symen": { known: true } },
  recent: ["malle-symen", "o-tannenbaum", "the-water-is-wide"],
  ownSongs: [{ id: "xml-test-lied", title: "Test & Lied", format: "musicxml", source: xml, number: null, index: 0, shift: 0, added: Date.UTC(2026, 11, 1), composer: "", genres: ["kinder"], moods: ["froehlich"] }],
};

async function open(page: Page, hash: string) {
  await page.addInitScript(FAKE_AUDIO);
  await page.clock.install();
  await page.addInitScript((d) => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("floetentrainer", JSON.stringify(d));
      sessionStorage.setItem("seeded", "1");
    }
  }, DATA);
  await page.goto("./" + hash);
  await page.evaluate(() => document.fonts.ready);
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height }, colorScheme: scheme });
    const shot = (page: Page, key: string, fullPage = false) => page.screenshot({ path: `${OUT}/${size.name}-${key}-${scheme}.png`, fullPage });

    test("Liederbuch", async ({ page }) => {
      await open(page, "");
      await shot(page, "b1-liederbuch");
      await page.getByRole("button", { name: "Filter", exact: true }).click();
      await page.locator(".filters").getByRole("button", { name: "fröhlich" }).click();
      await page.locator(".filters").getByRole("button", { name: "schnell" }).click();
      await page.locator(".filters").scrollIntoViewIfNeeded();
      await shot(page, "b2-filter");
      await page.getByRole("button", { name: "Sortieren" }).click();
      await shot(page, "b4-sortieren");
      await page.getByTestId("sort").getByRole("radio", { name: "Komponist" }).click();
      await page.getByTestId("songlist").scrollIntoViewIfNeeded();
      await shot(page, "b3-komponist");
    });

    test("Liedseite", async ({ page }) => {
      await open(page, "#/lied/o-tannenbaum");
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 100);
      await shot(page, "s1-lied");
      await page.locator(".playbtn:visible").first().click();
      await page.clock.runFor(9000);
      await shot(page, "s2-mitlauf");
      await page.evaluate(() => document.querySelector<HTMLButtonElement>(".floatctl .playbtn.on, .player .playbtn.on")?.click());
      const head = page.locator(".score g[data-id] path.h").nth(6);
      const b = (await head.boundingBox())!;
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await page.clock.runFor(400); // Einblenden abwarten
      await shot(page, "s3-griff");
    });

    test("Stelle wiederholen", async ({ page }) => {
      test.skip(size.width > size.height && size.height <= 520, "im Lesemodus keine Leiste");
      await open(page, "#/lied/jingle-bells");
      await page.getByRole("button", { name: "Wiederholen", exact: true }).click();
      for (const i of [4, 7]) {
        const r = page.locator(`rect.takt[data-bar="${i}"]`);
        const bb = (await r.boundingBox())!;
        await r.click({ position: { x: 5, y: bb.height - 3 } });
      }
      await page.getByRole("button", { name: "Bei jedem Durchgang schneller werden" }).click();
      await shot(page, "w1-wiederholen");
    });

    test("Lied hinzufügen und eigenes Lied", async ({ page }) => {
      await open(page, "#/lied-hinzufuegen");
      await shot(page, "e1-hinzufuegen");
      await page.getByTestId("abc-text").fill(xml);
      await page.getByRole("button", { name: "Noten lesen" }).click();
      await page.getByTestId("meta").getByRole("button", { name: "Kinderlieder" }).click();
      await shot(page, "e2-einordnen", true);
      await page.goto("./#/lied/xml-test-lied");
      await page.getByRole("button", { name: "Lied bearbeiten" }).click();
      await shot(page, "e3-aendern", true);
    });

    test("Tonart, Vorschau, Bearbeiten", async ({ page }) => {
      await open(page, "#/lied-hinzufuegen");
      await page.getByTestId("abc-text").fill(readFileSync(fileURLToPath(new URL("../unit/abc/waltzing-matilda.abc", import.meta.url)), "utf8"));
      await page.getByRole("button", { name: "Noten lesen" }).click();
      await page.getByTestId("tune-0").locator("label").click();
      await page.getByTestId("tune-0").scrollIntoViewIfNeeded();
      await shot(page, "e4-vorschau");
      await page.goto("./#/lied/jingle-bells");
      await page.getByTestId("key-btn").click();
      await page.getByRole("button", { name: "Einen Halbton höher" }).click();
      await page.getByRole("button", { name: "Einen Halbton höher" }).click();
      await shot(page, "k1-tonart");
      await page.goto("./#/lied/xml-test-lied");
      await page.getByRole("button", { name: "Lied bearbeiten" }).click();
      await page.waitForTimeout(400);
      await shot(page, "e5-bearbeiten", true);
    });

    test("Töne lernen", async ({ page }) => {
      await open(page, "#/lernen");
      await page.getByRole("button", { name: "Alle ohne Vorzeichen" }).click();
      await shot(page, "n1-auswahl", true);
      await page.getByRole("button", { name: "Üben" }).click();
      const card = (kind: string, id: string, choices: string[]) =>
        page.evaluate(([k, i, c]) => (window as unknown as { __learnCard(k: string, i: string, c: string[]): void }).__learnCard(k as string, i as string, c as unknown as string[]), [kind, id, choices] as const);
      await card("intro", "fis1", []);
      await shot(page, "n2-neu");
      await card("name", "fis1", ["f1", "fis1", "g1", "e1"]);
      await shot(page, "n3-name");
      await card("griff", "b1", ["a1", "h1", "b1", "gis1"]);
      await page.locator('[data-choice="b1"]').click();
      await page.clock.runFor(400); // Einblenden der Rückmeldung
      await shot(page, "n4-griff-richtig");
      await card("note", "es1", ["e1", "d1", "es1", "f1"]);
      await page.locator('[data-choice="e1"]').click();
      await page.clock.runFor(400);
      await shot(page, "n5-note-falsch");
    });

    test("Übungen und Tonleitern", async ({ page }) => {
      await open(page, "#/uebungen");
      await shot(page, "u1-uebungen");
      await page.goto("./#/lied/ub-diminution-halbe-bis-sechzehntel");
      await shot(page, "u2-uebung");
      await page.goto("./#/tonleitern");
      await shot(page, "t1-tonleitern");
      await page.goto("./#/lied/tl-d-dur-tonleiter");
      await shot(page, "t2-tonleiter");
    });

    test("Grifftabelle, Tonseite, Einstellungen, Menü", async ({ page }) => {
      await open(page, "#/griffe");
      await shot(page, "g1-griffe");
      await page.goto("./#/ton/fis1?von=griffe");
      await shot(page, "g2-ton");
      await page.goto("./#/einstellungen");
      await shot(page, "g3-einstellungen");
      await page.getByRole("button", { name: "Menü", exact: true }).click();
      await page.waitForTimeout(400);
      await shot(page, "m1-menue");
    });
  });
}
