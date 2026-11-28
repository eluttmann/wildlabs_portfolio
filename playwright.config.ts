import { defineConfig, devices } from "playwright/test";

const PORT = 3217;

/**
 * End-to-end checks for the spikes. Genie is always mocked here (session route and live connection), so `pnpm e2e`
 * never spends. The dev server runs without secrets.
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  fullyParallel: true,
  reporter: [["list"]],
  outputDir: "test-results",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `node node_modules/next/dist/bin/next dev -p ${PORT}`,
    // Keeps Next's agent upgrade notice from stopping the server mid-run (see next.config.ts).
    env: { WILDLABS_TEST_SERVER: "1" },
    url: `http://localhost:${PORT}/spikes/genie`,
    timeout: 180_000,
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
});
