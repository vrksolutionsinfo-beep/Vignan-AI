import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  use: {
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    actionTimeout: 15000,
    navigationTimeout: 25000,
  },
});
