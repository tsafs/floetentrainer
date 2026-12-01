// Hilfen für die Browser-Tests.
import { expect, type Page } from "@playwright/test";

export const main = (page: Page) => page.locator("main");

/** Daten vor dem ersten Laden in den Speicher legen (null = leerer Speicher, String = roh) */
export async function seed(page: Page, data: unknown) {
  await page.addInitScript((d) => {
    if (!sessionStorage.getItem("seeded")) {
      if (d === null) localStorage.removeItem("floetentrainer");
      else localStorage.setItem("floetentrainer", typeof d === "string" ? d : JSON.stringify(d));
      sessionStorage.setItem("seeded", "1");
    }
  }, data);
}

/** gespeicherte Daten */
export async function stored(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem("floetentrainer")!));
}

/** leere Daten der aktuellen Version */
export const emptyData = () => ({ version: 3, app: "floetentrainer" });

/** Menü oben rechts öffnen und einen Eintrag wählen (z. B. „Grifftabelle“). */
export async function menuTo(page: Page, entry: string) {
  await page.getByRole("button", { name: "Menü", exact: true }).click();
  const menu = page.getByRole("dialog", { name: "Menü" });
  await expect(menu).toBeVisible();
  await menu.getByRole("link", { name: entry, exact: true }).click();
  await expect(menu).toBeHidden();
}
