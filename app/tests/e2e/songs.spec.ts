// Liedseite: Vorspielen mit Markierung und mitlaufendem Balken, Tempo, Klang (Melodie · Metronom · still),
// ab angetipptem Takt (immer mit Einzählen), Stelle wiederholen und schneller werden, Griff antippen,
// Mitlauf (vergangene Zeilen blass), Lesemodus im Querformat, Drehen, Verlassen.
// Audio-Uhr, Timer und requestAnimationFrame laufen über page.clock: Die Tests warten nie in Echtzeit.
import { expect, test, type Page } from "@playwright/test";
import { chartNoteByMidi } from "../../src/music/notes";
import { audioLog, FAKE_AUDIO } from "./fake-audio";
import { menuAction, menuTo, openMenu, seed } from "./util";

interface Tl {
  tones: { start: number; dur: number; midi: number; ids: number[]; bar: number }[];
  bars: { index: number; start: number; dur: number }[];
  countIn: number[];
  total: number;
}

/** Seite mit vorgetäuschter Audio-Uhr öffnen; die Uhr steht danach still, bis der Test sie weiterstellt. */
async function open(page: Page, hash: string, data: unknown = { version: 3, app: "floetentrainer" }) {
  await page.addInitScript(FAKE_AUDIO);
  await page.clock.install();
  await seed(page, data);
  await page.goto("./" + hash);
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 100);
}

type Lied = { player: { playing: boolean; context: AudioContext | null }; timeline(): Tl | null };
const lied = (page: Page) => page.evaluate(() => (window as unknown as { __lied: Lied }).__lied.timeline());
const playing = (page: Page) => page.evaluate(() => (window as unknown as { __lied: Lied }).__lied.player.playing);
const audioNow = (page: Page) => page.evaluate(() => (window as unknown as { __lied: Lied }).__lied.player.context?.currentTime ?? 0);
/** Uhr bis zur Audiozeit t (s) weiterstellen */
async function runTo(page: Page, t: number) {
  const now = await audioNow(page);
  if (t > now) await page.clock.runFor(Math.ceil((t - now) * 1000));
}
const curIds = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll<SVGGElement>(".score .cur")].map((e) => Number(e.dataset.id)).sort((a, b) => a - b));
const freqOf = (midi: number, a4 = 440) => a4 * 2 ** ((midi + 12 - 69) / 12);
const tones = (page: Page) => audioLog(page, "tone");
const clicks = (page: Page) => audioLog(page, "click");

/** Tempo über die Knöpfe − und + auf pct % bringen (Schritte zu 5 %) */
async function setTempo(page: Page, pct: number) {
  const cur = async () => Number((await page.getByTestId("tempo").locator("small").textContent())!.match(/(\d+)\s*%/)![1]);
  for (let v = await cur(); v !== pct; v = await cur()) await page.getByRole("button", { name: v > pct ? "Langsamer" : "Schneller", exact: true }).click();
}

/** Takt antippen, abseits der Notenköpfe (unten links im Takt, wo Liedtext oder nichts steht) */
async function tapBar(page: Page, i: number) {
  const r = page.locator(`rect.takt[data-bar="${i}"]`);
  const b = (await r.boundingBox())!;
  await r.click({ position: { x: Math.min(6, b.width / 4), y: b.height - 3 } });
}
/** Name der angezeigten Note als Text, z. B. „d2“ */
const noteName = (page: Page) => page.getByTestId("note-name");


test("Abspielen: Einzählen, dann läuft die Markierung zur richtigen Zeit mit, Name der Note wechselt, kein Griffbild", async ({ page }) => {
  await open(page, "#/lied/haenschen-klein");
  await expect(page.locator(".score svg.sys").first()).toBeVisible();
  // vor dem Start: Name der ersten Note (d²); ein Griffbild zeigt die Liedseite nicht
  await expect(noteName(page)).toHaveText(chartNoteByMidi(74)!.id);
  await expect(page.locator(".songpage .flute")).toHaveCount(0);
  await page.getByRole("button", { name: "Abspielen" }).click();
  await page.clock.runFor(150);
  await expect(page.getByTestId("count")).toBeVisible();
  await expect(page.locator('[data-testid="count"] i.on')).toHaveText("1");
  expect(await curIds(page)).toEqual([]);
  const tl = (await lied(page))!;
  expect(tl.countIn).toHaveLength(4);
  for (let k = 0; k < 7; k++) {
    let log = await tones(page);
    while (log.length <= k) {
      await page.clock.runFor(50);
      log = await tones(page);
    }
    const t = log[k];
    await runTo(page, t.start + 0.03);
    expect(t.freq).toBeCloseTo(freqOf(tl.tones[k].midi), 1);
    expect(await curIds(page)).toEqual(tl.tones[k].ids);
    await expect(noteName(page)).toHaveText(chartNoteByMidi(tl.tones[k].midi)!.id);
    await expect(page.getByTestId("count")).toBeHidden();
  }
  // eingezählt wurde genau ein Takt, betont auf der Eins, vor dem ersten Ton
  const log = await tones(page);
  const cl = await clicks(page);
  expect(cl.length).toBe(4);
  for (const c of cl) expect(c.start).toBeLessThan(log[0].start);
  // Abstände: Viertel bei 96 Schlägen pro Minute
  expect(log[1].start - log[0].start).toBeCloseTo(60 / 96, 2);
  await expect(page.getByRole("button", { name: "Stopp" })).toBeVisible();
  await expect(page.locator(".songpage .flute")).toHaveCount(0);
});

/** mitlaufender Balken: Mitte, oberer und unterer Rand (Fensterkoordinaten), Zeile; null, wenn nicht zu sehen */
const playheadAt = (page: Page) =>
  page.evaluate(() => {
    const el = document.querySelector<HTMLElement>(".playhead");
    if (!el?.classList.contains("on")) return null;
    const r = el.getBoundingClientRect();
    // x: rechte Kante (sie berührt beim Einsatz den Notenkopf)
    return { x: r.right, top: r.top, bottom: r.bottom, sys: Number(el.dataset.sys), width: r.width };
  });
/** linke Kante des Notenkopfs einer Note und Lage ihrer Zeile (Notensystem und erste Liedsilbe) */
const headAt = (page: Page, id: number) =>
  page.evaluate((i) => {
    const h = document.querySelector(`.score g[data-id="${i}"] path.h`)!;
    const svg = h.closest("svg")!;
    const r = h.getBoundingClientRect();
    const lines = [...svg.querySelectorAll(".sl")].map((l) => l.getBoundingClientRect());
    const syl = svg.querySelector(".syl")?.getBoundingClientRect() ?? null;
    return {
      x: r.left,
      sys: [...document.querySelectorAll(".score svg.sys")].indexOf(svg),
      staffTop: Math.min(...lines.map((l) => l.top)),
      staffBottom: Math.max(...lines.map((l) => l.bottom)),
      sylTop: syl ? syl.top : null,
    };
  }, id);

test("Mitlaufender Balken: steht beim Einzählen an der ersten Note, läuft gleichmäßig mit, springt in die nächste Zeile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "#/lied/haenschen-klein");
  await expect(page.locator(".score svg.sys").first()).toBeVisible();
  expect(await playheadAt(page)).toBeNull(); // vor dem Start nicht zu sehen
  await page.getByRole("button", { name: "Abspielen" }).click();
  await page.clock.runFor(150);
  const tl = (await lied(page))!;
  // Einzählen: an der ersten Note, über die Höhe des Notensystems, nicht über den Liedtext
  const first = await headAt(page, tl.tones[0].ids[0]);
  let ph = (await playheadAt(page))!;
  expect(ph).not.toBeNull();
  expect(Math.abs(ph.x - first.x)).toBeLessThan(1);
  expect(ph.sys).toBe(0);
  expect(ph.width).toBeGreaterThanOrEqual(2);
  expect(ph.width).toBeLessThanOrEqual(3);
  expect(ph.top).toBeLessThan(first.staffTop);
  expect(ph.bottom).toBeGreaterThan(first.staffBottom);
  expect(ph.top).toBeGreaterThan(first.staffTop - 14);
  if (first.sylTop != null) expect(ph.bottom).toBeLessThan(first.sylTop + 4);
  await page.clock.runFor(1000);
  expect(Math.abs((await playheadAt(page))!.x - first.x)).toBeLessThan(1); // steht still
  // Töne: am Einsatz am Notenkopf, dazwischen gleichmäßig zwischen den Köpfen; stetig nach rechts
  let log = await tones(page);
  while (!log.length) {
    await page.clock.runFor(50);
    log = await tones(page);
  }
  const startOf = (k: number) => log[0].start + (tl.tones[k].start - tl.tones[0].start) * 0.625; // Viertel bei 96
  let prevX = -Infinity;
  let sawNext = false;
  for (let k = 0; k + 1 < tl.tones.length && k < 12; k++) {
    const a = await headAt(page, tl.tones[k].ids[0]);
    const b = await headAt(page, tl.tones[k + 1].ids[0]);
    await runTo(page, startOf(k));
    ph = (await playheadAt(page))!;
    expect(ph.sys).toBe(a.sys);
    expect(Math.abs(ph.x - a.x)).toBeLessThan(1.5);
    if (b.sys !== a.sys) {
      // Zeilenwechsel: mit dem nächsten Ton in der nächsten Zeile
      await runTo(page, startOf(k + 1) + 0.02);
      const n = (await playheadAt(page))!;
      expect(n.sys).toBe(b.sys);
      expect(n.top).toBeGreaterThan(ph.bottom);
      expect(Math.abs(n.x - b.x)).toBeLessThan(1.5);
      sawNext = true;
      break;
    }
    const xs: number[] = [];
    for (const f of [0.25, 0.5, 0.75]) {
      await runTo(page, startOf(k) + f * (startOf(k + 1) - startOf(k)));
      xs.push((await playheadAt(page))!.x);
    }
    expect(xs[0]).toBeGreaterThan(Math.max(prevX, a.x - 4));
    expect(xs[1]).toBeGreaterThan(xs[0]);
    expect(xs[2]).toBeGreaterThan(xs[1]);
    expect(xs[2]).toBeLessThan(b.x);
    // gleichmäßig: gleiche Zeitabstände, gleiche Wege (± 1,5 px, ein Bild Raster)
    expect(Math.abs(xs[1] - xs[0] - (xs[2] - xs[1]))).toBeLessThan(1.5);
    prevX = xs[2];
  }
  expect(sawNext).toBe(true);
  // Stopp: weg
  await page.getByRole("button", { name: "Stopp" }).click();
  expect(await playheadAt(page)).toBeNull();
});

test("Markierung der klingenden Note: deutlich (Farbe und Hinterlegung des Kopfs), ohne Übergang", async ({ page }) => {
  await open(page, "#/lied/haenschen-klein");
  await page.getByRole("button", { name: "Abspielen" }).click();
  await page.clock.runFor(4 * 625 + 200);
  const st = await page.evaluate(() => {
    const g = document.querySelector<SVGGElement>(".score g.cur")!;
    const h = g.querySelector("path.h")!;
    const cs = getComputedStyle(g);
    const hs = getComputedStyle(h);
    return { fill: hs.fill, stroke: hs.stroke, sw: hs.strokeWidth, tr: cs.transitionDuration + "|" + hs.transitionDuration };
  });
  expect(st.stroke).not.toBe("none");
  expect(parseFloat(st.sw)).toBeGreaterThan(0.3);
  expect(st.tr).toBe("0s|0s");
});

test("Bindebogen (Stille Nacht): gebundene Töne stehen einzeln im Protokoll, Markierung läuft mit", async ({ page }) => {
  await open(page, "#/lied/stille-nacht-heilige-nacht");
  await expect(page.locator(".score svg.sys").first()).toBeVisible();
  await page.getByRole("button", { name: "Abspielen" }).click();
  const tl = (await lied(page))!;
  // erst g'4. a'8 unter einem Bogen, dann g'4 neu angesetzt; die Markierung folgt jedem Ton
  let log = await tones(page);
  for (let k = 0; k < 4; k++) {
    while (log.length <= k) {
      await page.clock.runFor(50);
      log = await tones(page);
    }
    await runTo(page, log[k].start + 0.03);
    expect(await curIds(page)).toEqual(tl.tones[k].ids);
    log = await tones(page);
  }
  const cl = await clicks(page);
  const spq = (cl[1].start - cl[0].start) / 1.5; // 6/8: Einzählen auf punktierten Vierteln
  for (let k = 0; k < 4; k++) {
    expect(log[k].freq).toBeCloseTo(freqOf(tl.tones[k].midi), 1);
    expect(log[k].start - log[0].start).toBeCloseTo((tl.tones[k].start - tl.tones[0].start) * spq, 3);
  }
  expect(log.slice(0, 3).map((t) => !!t.legato)).toEqual([false, true, false]);
  // der gebundene Ton endet, wo der nächste gleitet: kein neuer Einsatz dazwischen
  expect(log[0].stop).toBeCloseTo(log[1].start, 6);
});

test("Tempo ändert die Abstände, wirkt sofort und wird je Lied gemerkt", async ({ page }) => {
  await open(page, "#/lied/haenschen-klein");
  await page.getByRole("button", { name: "Abspielen" }).click();
  await page.clock.runFor(4200);
  const a = await tones(page);
  const d100 = a[1].start - a[0].start;
  expect(d100).toBeCloseTo(0.625, 2);
  // während des Spielens auf 50 %: spätere Töne mit doppeltem Abstand
  await setTempo(page, 50);
  await expect(page.getByTestId("tempo")).toContainText("50 %");
  await expect(page.getByTestId("tempo")).toContainText(/=\s*48/);
  const n = (await tones(page)).length;
  await page.clock.runFor(10000);
  const b = await tones(page);
  expect(b.length).toBeGreaterThan(n + 3);
  const gaps = b.slice(n, n + 3).map((t, i) => b[n + i + 1].start - t.start);
  // Hänschen klein T.2–3: Viertel und Halbe – jede Lücke ist ein Vielfaches von 1,25 s (Viertel bei 50 %)
  for (const g of gaps) expect((g / 1.25) % 1 < 0.02 || (g / 1.25) % 1 > 0.98).toBe(true);
  await page.getByRole("button", { name: "Stopp" }).click();
  expect(await playing(page)).toBe(false);
  // neu starten bei 50 %
  const before = (await tones(page)).length;
  await page.getByRole("button", { name: "Abspielen" }).click();
  await page.clock.runFor(7600);
  const c = (await tones(page)).slice(before);
  expect(c[1].start - c[0].start).toBeCloseTo(1.25, 2);
  // gemerkt (im Datenspeicher, je Lied)
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("floetentrainer")!).songs);
  expect(stored["haenschen-klein"].tempo).toBe(50);
  await page.reload();
  await expect(page.getByTestId("tempo")).toContainText("50 %");
  // anderes Lied: unverändert 100 %
  await page.goto("./#/lied/alle-meine-entchen");
  await expect(page.getByTestId("tempo")).toContainText("100 %");
});

test("Metronom: Klicks während des ganzen Lieds im Takt", async ({ page }) => {
  await open(page, "#/lied/haenschen-klein");
  await page.getByRole("button", { name: "Metronom", exact: true }).click();
  await page.getByRole("button", { name: "Abspielen" }).click();
  await page.clock.runFor(7000);
  const cl = await clicks(page);
  expect(cl.length).toBeGreaterThanOrEqual(10);
  // im Takt: Abstand eine Viertel (96 Schläge pro Minute)
  expect(cl[5].start - cl[4].start).toBeCloseTo(0.625, 2);
});

test("Takt antippen spielt ab diesem Takt (mit Einzählen), bis zum Ende, ohne Schleife", async ({ page }) => {
  await open(page, "#/lied/haenschen-klein");
  // kein Hinweistext auf der Seite
  await expect(page.getByTestId("hint")).toHaveCount(0);
  await tapBar(page, 4);
  expect(await playing(page)).toBe(true);
  await expect(page.locator('rect.takt[data-bar="4"]')).toHaveClass(/from/);
  await expect(page.locator("rect.takt.picked")).toHaveCount(0);
  const tl = (await lied(page))!;
  const full = await page.evaluate(() => (window as unknown as { __lied: { full: Tl } }).__lied.full);
  expect(tl.bars[0].index).toBe(4);
  // bis zum Liedende: alle Takte ab Takt 5 in Spielreihenfolge
  expect(tl.bars.map((b) => b.index)).toEqual(full.bars.slice(full.bars.findIndex((b) => b.index === 4)).map((b) => b.index));
  // erster eingeplanter Ton ist der erste Ton dieses Takts, nach einem Takt Einzählen
  let log = await tones(page);
  while (!log.length) {
    await page.clock.runFor(50);
    log = await tones(page);
  }
  const first = full.tones.find((t) => t.bar === 4)!;
  expect(log[0].freq).toBeCloseTo(freqOf(first.midi), 1);
  const cl = await clicks(page);
  expect(cl.length).toBe(4);
  for (const c of cl) expect(c.start).toBeLessThan(log[0].start);
  await runTo(page, log[0].start + 0.03);
  expect(await curIds(page)).toEqual(first.ids);
  await expect(page.getByTestId("status")).toHaveText("Takt 5");
  // keine Schleife: nach dem Ende ist Schluss, genau so viele Töne wie der Zeitplan hat
  await page.clock.runFor(Math.ceil(tl.total * 625) + 1500);
  expect(await playing(page)).toBe(false);
  expect((await tones(page)).length).toBe(tl.tones.length);
  await expect(page.locator("rect.takt.from")).toHaveCount(0);
  // „Abspielen“ beginnt wieder am Anfang
  await page.getByRole("button", { name: "Abspielen" }).click();
  expect((await lied(page))!.bars[0].index).toBe(0);
});

test("Wischen tippt keinen Takt an", async ({ page }) => {
  await open(page, "#/lied/haenschen-klein");
  const rect = page.locator('rect.takt[data-bar="5"]');
  const box = (await rect.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 40, { steps: 4 });
  await page.mouse.up();
  expect(await playing(page)).toBe(false);
  await page.getByRole("button", { name: "Wiederholen", exact: true }).click();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator("rect.takt.picked")).toHaveCount(0);
});

test("Drehen bricht neu um, Markierung und Auswahl bleiben", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "#/lied/jingle-bells");
  const sys = page.locator("main.songpage");
  const portrait = Number(await sys.getAttribute("data-systems"));
  await tapBar(page, 2); // ab Takt 3
  await page.clock.runFor(4500);
  const ids = await curIds(page);
  expect(ids.length).toBeGreaterThan(0);
  const w0 = await page.locator(".score svg.sys").first().getAttribute("width");
  await page.setViewportSize({ width: 740, height: 360 });
  await expect.poll(() => page.locator(".score svg.sys").first().getAttribute("width")).not.toBe(w0);
  expect(Number(await sys.getAttribute("data-systems"))).not.toBe(portrait);
  expect(await curIds(page)).toEqual(ids);
  await expect(page.locator('rect.takt[data-bar="2"]')).toHaveClass(/from/);
  expect(await playing(page)).toBe(true);
  // Querformat = Lesemodus: keine Bedienleiste, die Noten nutzen die ganze Breite
  await expect(page.locator(".player")).toBeHidden();
  const sc = (await page.locator(".scorebox").boundingBox())!;
  expect(sc.width).toBeGreaterThan(740 - 2 * 30);
  // Auswahl zum Wiederholen bleibt beim Zurückdrehen
  await page.setViewportSize({ width: 360, height: 740 });
  await page.getByRole("button", { name: "Wiederholen", exact: true }).click();
  await tapBar(page, 4);
  await tapBar(page, 5);
  await page.setViewportSize({ width: 740, height: 360 });
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.locator("rect.takt.picked")).toHaveCount(2);
});

test("Verlassen, Hintergrund und Ende stoppen die Wiedergabe", async ({ page }) => {
  await open(page, "#/lied/alle-meine-entchen");
  await page.getByRole("button", { name: "Abspielen" }).click();
  await page.clock.runFor(3000);
  expect(await playing(page)).toBe(true);
  // Hintergrund
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(await playing(page)).toBe(false);
  expect(await curIds(page)).toEqual([]);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  // Ende: Markierung weg, Knopf wieder „Abspielen“
  await page.getByRole("button", { name: "Abspielen" }).click();
  await page.clock.runFor(16000);
  expect(await playing(page)).toBe(false);
  expect(await curIds(page)).toEqual([]);
  await expect(page.getByRole("button", { name: "Abspielen" })).toBeVisible();
  // Verlassen
  await page.getByRole("button", { name: "Abspielen" }).click();
  await page.clock.runFor(3000);
  expect(await playing(page)).toBe(true);
  await page.getByRole("link", { name: "Zurück" }).click();
  await expect(page.getByRole("heading", { name: "Liederbuch" })).toBeVisible();
  expect(await playing(page)).toBe(false);
  const n = (await tones(page)).length;
  await page.clock.runFor(3000);
  expect((await tones(page)).length).toBe(n);
});

test("Menü öffnen hält das Vorspielen nicht an; erst eine andere Seite stoppt es", async ({ page }) => {
  await open(page, "#/lied/alle-meine-entchen");
  await page.getByRole("button", { name: "Abspielen" }).click();
  await page.clock.runFor(3000);
  expect(await playing(page)).toBe(true);
  await page.getByRole("button", { name: "Menü", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Menü" })).toBeVisible();
  await page.clock.runFor(1000);
  expect(await playing(page)).toBe(true);
  await page.keyboard.press("Escape");
  await page.clock.runFor(500);
  expect(await playing(page)).toBe(true);
  await menuTo(page, "Grifftabelle");
  await expect(page.getByRole("heading", { name: "Grifftabelle" })).toBeVisible();
  expect(await playing(page)).toBe(false);
});

test("Takt antippen während des Spielens: neu ab dort, wieder mit Einzählen", async ({ page }) => {
  await open(page, "#/lied/haenschen-klein");
  await page.getByRole("button", { name: "Abspielen" }).click();
  await page.clock.runFor(3500);
  const clicksBefore = (await clicks(page)).length;
  await tapBar(page, 6);
  const tl = (await lied(page))!;
  expect(tl.bars[0].index).toBe(6);
  await page.clock.runFor(150);
  await expect(page.getByTestId("count")).toBeVisible();
  await page.clock.runFor(4000);
  expect((await clicks(page)).length).toBe(clicksBefore + 4); // ein Takt Einzählen
  await expect(page.getByTestId("status")).toContainText("Takt 7");
});

test("Klang: nur Metronom spielt Klicks statt Melodie, still nur das Einzählen; die Wahl bleibt gemerkt", async ({ page }) => {
  await open(page, "#/lied/haenschen-klein");
  await page.getByRole("button", { name: "Metronom", exact: true }).click();
  await page.getByRole("button", { name: "Abspielen" }).click();
  await page.clock.runFor(6000);
  expect((await tones(page)).length).toBe(0);
  expect((await clicks(page)).length).toBeGreaterThan(8);
  // die Markierung läuft trotzdem mit
  expect((await curIds(page)).length).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Stopp" }).click();
  await page.getByRole("button", { name: "Still" }).click();
  const before = (await clicks(page)).length;
  await page.getByRole("button", { name: "Abspielen" }).click();
  await page.clock.runFor(6000);
  expect((await tones(page)).length).toBe(0);
  expect((await clicks(page)).length).toBe(before + 4);
  expect((await curIds(page)).length).toBeGreaterThan(0);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("floetentrainer")!).settings.sound);
  expect(saved).toBe("silent");
});

test("Stelle wiederholen: zwei Takte wählen, läuft in Schleife; schneller werden bis 100 %", async ({ page }) => {
  await open(page, "#/lied/haenschen-klein");
  await setTempo(page, 80);
  const ramp = page.getByRole("button", { name: "Bei jedem Durchgang schneller werden" });
  await expect(ramp).toBeHidden();
  await page.getByRole("button", { name: "Wiederholen", exact: true }).click();
  await expect(ramp).toBeVisible();
  await tapBar(page, 2);
  expect(await playing(page)).toBe(false);
  await tapBar(page, 3);
  await expect(page.locator("rect.takt.picked")).toHaveCount(2);
  await ramp.click();
  await page.getByRole("button", { name: "Abspielen" }).click();
  const tl = (await lied(page))!;
  expect(tl.bars.map((b) => b.index)).toEqual([2, 3]);
  // vier Durchgänge: 80 → 85 → 90 → 95 %
  const pct = () => page.evaluate(() => (window as unknown as { __lied: { percent(): number } }).__lied.percent());
  await expect.poll(async () => {
    await page.clock.runFor(1000);
    return pct();
  }, { timeout: 30_000 }).toBeGreaterThanOrEqual(95);
  expect(await playing(page)).toBe(true);
  await expect(page.getByTestId("status")).toContainText("Durchgang");
  await expect.poll(async () => {
    await page.clock.runFor(2000);
    return pct();
  }, { timeout: 30_000 }).toBe(100);
  await page.clock.runFor(8000);
  expect(await pct()).toBe(100); // nicht weiter als bis 100 %
  // Wiederholen aus: Auswahl weg, Wiedergabe stoppt
  await page.getByRole("button", { name: "Wiederholen", exact: true }).click();
  expect(await playing(page)).toBe(false);
  await expect(page.locator("rect.takt.picked")).toHaveCount(0);
});

test("Griff antippen: Fenster schwebt über den Noten, verschiebt nichts, schließt bei Tipp daneben", async ({ page }) => {
  await open(page, "#/lied/alle-meine-entchen");
  const grip = page.getByTestId("grip");
  await expect(grip).toBeHidden();
  const sysBefore = await page.locator(".score svg.sys").nth(1).boundingBox();
  // erste Note: c² … zweite: d²
  const head = page.locator('.score g[data-id] path.h').nth(1);
  const hb = (await head.boundingBox())!;
  await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await expect(grip).toBeVisible();
  await expect(grip.locator(".flute")).toBeVisible();
  await expect(grip).toContainText("Mehr zum Ton");
  expect(await playing(page)).toBe(false); // ein Tipp auf die Note startet nichts
  expect(await page.locator(".score svg.sys").nth(1).boundingBox()).toEqual(sysBefore);
  const style = await grip.evaluate((el) => getComputedStyle(el).position);
  expect(style).toBe("fixed");
  // Tipp auf dieselbe Note schließt, Tipp auf eine andere zeigt deren Griff
  await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await expect(grip).toBeHidden();
  await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await expect(grip).toBeVisible();
  // Tipp auf den Titel schließt
  await page.locator(".songhead h1").click();
  await expect(grip).toBeHidden();
});

test("Mitlauf: aktuelle Zeile im oberen Drittel, vergangene Zeilen blass", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "#/lied/jingle-bells");
  await page.getByRole("button", { name: "Abspielen" }).click();
  const tl = (await lied(page))!;
  // bis in die dritte Zeile
  expect(await page.locator(".score svg.sys").count()).toBeGreaterThan(3);
  const barInSys = await page.evaluate(() => {
    const svgs = [...document.querySelectorAll(".score svg.sys")];
    return Number(svgs[2].querySelector("rect.takt")!.getAttribute("data-bar"));
  });
  const q = tl.bars.find((b) => b.index === barInSys)!.start;
  await page.clock.runFor(Math.ceil(((q * 60) / 104) * 1000) + 4000); // Jingle Bells: 104 Viertel/min, dazu Einzählen
  await expect(page.locator(".score svg.sys").nth(0)).toHaveClass(/past/);
  await expect(page.locator(".score svg.sys").nth(1)).toHaveClass(/prev/);
  const r = (await page.locator(".score svg.sys").nth(2).boundingBox())!;
  expect(r.y).toBeGreaterThan(40);
  expect(r.y).toBeLessThan(740 * 0.45);
  await page.getByRole("button", { name: "Stopp" }).click();
  await expect(page.locator(".score svg.sys.past")).toHaveCount(0);
});

test("Lesemodus quer: schwebender Knopf startet, blendet sich beim Spielen aus und kommt per Tipp zurück", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await open(page, "#/lied/greensleeves");
  await expect(page.locator(".player")).toBeHidden();
  const fb = page.locator(".floatctl .playbtn");
  await expect(fb).toBeVisible();
  await fb.click();
  expect(await playing(page)).toBe(true);
  await page.clock.runFor(3000);
  await expect(page.locator(".floatctl")).toHaveClass(/away/);
  // Tippen auf die Noten holt den Knopf zurück, springt aber nicht
  const n = (await lied(page))!.bars[0].index;
  await tapBar(page, 3);
  await expect(page.locator(".floatctl")).not.toHaveClass(/away/);
  expect((await lied(page))!.bars[0].index).toBe(n);
  await fb.click();
  expect(await playing(page)).toBe(false);
});

test("Stern auf der Liedseite merkt den Favoriten; das Lied steht oben, nicht noch einmal unter „zuletzt gespielt“", async ({ page }) => {
  await open(page, "#/lied/o-tannenbaum", { version: 3, app: "floetentrainer", recent: ["tourdion"] });
  await openMenu(page);
  const star = menuAction(page, "fav");
  await expect(star).toHaveAttribute("aria-pressed", "false");
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "true");
  // Stern und Haken stehen nicht mehr auf der Seite
  await expect(page.locator(".songhead .favbtn, .songhead .knownbtn")).toHaveCount(0);
  await page.keyboard.press("Escape");
  const d = await page.evaluate(() => JSON.parse(localStorage.getItem("floetentrainer")!));
  expect(d.songs["o-tannenbaum"].fav).toBe(true);
  expect(d.recent[0]).toBe("o-tannenbaum");
  await page.getByRole("link", { name: "Zurück" }).click();
  await expect(page.getByTestId("favs").getByRole("link", { name: /O Tannenbaum/ })).toBeVisible();
  await expect(page.getByTestId("recent").getByRole("link", { name: /O Tannenbaum/ })).toHaveCount(0);
  await expect(page.getByTestId("recent").getByRole("link", { name: /Tourdion/ })).toBeVisible();
});

test("Wiederholen ohne gewählte Stelle: das ganze Lied läuft in Schleife", async ({ page }) => {
  await open(page, "#/lied/alle-meine-entchen");
  await page.getByRole("button", { name: "Wiederholen", exact: true }).click();
  await page.getByRole("button", { name: "Abspielen" }).click();
  const tl = (await lied(page))!;
  const full = await page.evaluate(() => (window as unknown as { __lied: { full: Tl } }).__lied.full);
  expect(tl.bars.map((b) => b.index)).toEqual(full.bars.map((b) => b.index));
  await page.clock.runFor(Math.ceil(full.total * 682) + 4000); // ein Durchgang bei 88 Vierteln/min, dazu Einzählen
  expect(await playing(page)).toBe(true);
  await expect(page.getByTestId("status")).toContainText("Durchgang 2");
});

test("Notengröße: kleiner und größer, gemerkt; mehr Takte je Zeile, wenn kleiner", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "#/lied/jingle-bells");
  const systems = () => page.locator(".score svg.sys").count();
  const n90 = await systems();
  await page.getByRole("button", { name: "Noten kleiner" }).click();
  await page.getByRole("button", { name: "Noten kleiner" }).click();
  await expect.poll(systems).toBeLessThan(n90);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("floetentrainer")!).settings.zoom)).toBe(70);
  for (let i = 0; i < 5; i++) await page.getByRole("button", { name: "Noten größer" }).click();
  await expect.poll(systems).toBeGreaterThan(n90);
  await page.reload();
  await expect(page.locator("main.songpage")).toHaveAttribute("data-zoom", "120");
});

test("Tonart: in Halbtönen und Oktaven verschieben, gemerkt je Lied, Original stellt zurück", async ({ page }) => {
  await open(page, "#/lied/haenschen-klein");
  const midi0 = () => page.evaluate(() => (window as unknown as { __lied: { song: { notes: { pitch: { midi: number } }[] } } }).__lied.song.notes[0].pitch.midi);
  const first = await midi0();
  await expect(page.getByTestId("key-panel")).toBeHidden();
  await page.getByTestId("key-btn").click();
  await expect(page.getByTestId("key-panel")).toBeVisible();
  await expect(page.getByTestId("key-out")).toContainText("G-Dur");
  await page.getByRole("button", { name: "Einen Halbton höher" }).click();
  await page.getByRole("button", { name: "Einen Halbton höher" }).click();
  await expect(page.getByTestId("key-out")).toContainText("A-Dur");
  await expect(page.getByTestId("key-hint")).toContainText("Original: G-Dur · +2 Halbtöne");
  await expect(page.getByTestId("key-panel")).toBeVisible(); // bleibt offen
  expect(await midi0()).toBe(first + 2);
  await expect(page.locator(".songhead .meta")).toContainText("A-Dur");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("floetentrainer")!).songs["haenschen-klein"].transpose)).toBe(2);
  // Vorspielen in der neuen Tonart
  await page.getByRole("button", { name: "Abspielen" }).click();
  let log = await tones(page);
  while (!log.length) {
    await page.clock.runFor(100);
    log = await tones(page);
  }
  expect(log[0].freq).toBeCloseTo(freqOf(first + 2), 1);
  await page.getByRole("button", { name: "Stopp" }).click();
  // Oktave höher: zu hoch für die Flöte → Hinweis
  await page.getByRole("button", { name: "Oktave höher" }).click();
  await expect(page.getByTestId("key-hint")).toContainText("außerhalb der Flöte");
  await page.getByRole("button", { name: "Original" }).click();
  await expect(page.getByTestId("key-out")).toContainText("G-Dur");
  await expect(page.getByTestId("key-hint")).toContainText("Wie notiert");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("floetentrainer")!).songs["haenschen-klein"])).toBeUndefined();
});
