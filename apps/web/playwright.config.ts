import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: "http://localhost:3100" },
  projects: [
    // Crea una cuenta en el Neon Auth de la web (en local, el de `dev`) y guarda la sesión.
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    // Generar y guardar piden sesión: todos los tests arrancan con la del setup (auth.spec.ts la vacía).
    { name: "chromium", dependencies: ["setup"], use: { storageState: "e2e/.auth/user.json" } },
  ],
  webServer: {
    command: "pnpm exec next dev --port 3100",
    url: "http://localhost:3100/es",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
