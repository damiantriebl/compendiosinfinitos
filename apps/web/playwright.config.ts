import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: "http://localhost:3100" },
  webServer: {
    command: "pnpm exec next dev --port 3100",
    url: "http://localhost:3100/hoja",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
