import { defineConfig, devices } from "@playwright/test";
import { E2E_API_URL, E2E_REDIS_URL } from "./e2e/environment";

// Também chega aos testes existentes que consultam process.env.VITE_API_URL.
process.env.VITE_API_URL = E2E_API_URL;
process.env.E2E_REDIS_URL = E2E_REDIS_URL;
// Valores exclusivamente E2E: verificamos href/segurança, nunca visitamos estes sites.
process.env.VITE_HOME_VIDEO_ID = "9-O5sx1YWTM";
process.env.VITE_HOME_VIDEO_THUMB = "/home-video-thumb.webp";
process.env.VITE_FACEBOOK_URL = "https://www.facebook.com/";
process.env.VITE_YOUTUBE_URL = "https://www.youtube.com/";
process.env.VITE_GEKKO_DREAMERS_URL = "https://example.com/";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  globalSetup: "./e2e/global-setup.ts",
  use: {
    baseURL: "http://localhost:5174",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "pnpm --filter @comunidade/api e2e:serve",
      url: `${E2E_API_URL}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: "pipe",
      stderr: "pipe",
    },
    {
      command: "pnpm dev --port 5174 --strictPort",
      url: "http://localhost:5174",
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      command:
        "pnpm build --outDir dist-e2e --manifest && pnpm preview --outDir dist-e2e --port 4173 --strictPort",
      url: "http://localhost:4173",
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: "ignore",
      stderr: "pipe",
    },
  ],
});
