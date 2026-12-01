import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:4173/floetentrainer/",
    trace: "off",
    // Ohne eigene Daten beginnt jeder Test mit einem leeren Liederbuch (Datenformat Version 3).
    storageState: {
      cookies: [],
      origins: [
        {
          origin: "http://localhost:4173",
          localStorage: [{ name: "floetentrainer", value: JSON.stringify({ version: 3, app: "floetentrainer" }) }],
        },
      ],
    },
    launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] },
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: {
    command: "npm run build && npx vite preview --port 4173 --strictPort",
    url: "http://localhost:4173/floetentrainer/",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
