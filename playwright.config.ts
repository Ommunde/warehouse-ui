import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

// The evaluator starts the UI and API itself, so there is deliberately no `webServer` block.
const baseURL = process.env.UI_BASE_URL || process.env.BASE_URL || "http://127.0.0.1:5173";

export default defineConfig({
  testDir: "./tests",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  // Tests share one database and change stock, so they run one at a time and clean up after themselves.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: [
    ["list"],
    ["json", { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || "test-results/results.json" }],
  ],
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
