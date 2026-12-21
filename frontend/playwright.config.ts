import { defineConfig } from "@playwright/test";
const port = Number(process.env.PLAYWRIGHT_PORT || 3119);
export default defineConfig({
  testDir: "./e2e",
  webServer: {
    command:
      "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p " + port,
    url: "http://127.0.0.1:" + port + "/terms",
    timeout: 120000,
    env: { DATABASE_URL: "", APP_ENV: "test" },
  },
  use: {
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    actionTimeout: 15000,
    navigationTimeout: 25000,
  },
});
