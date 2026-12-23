import { existsSync } from 'node:fs';

import { defineConfig, devices } from '@playwright/test';

// Playwright runs on Node, which does not read .env.local by itself the way Bun does
if (existsSync('.env.local')) process.loadEnvFile('.env.local');

/** SwiftShader renders WebGL on the CPU, so the same tests run on a build server without a graphics card. */
const launchOptions = {
  executablePath: process.env['CHROMIUM_PATH'] || undefined,
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
  ],
};
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'reports/e2e',
  timeout: 180_000,
  workers: 1,
  forbidOnly: true,
  reporter: [['list'], ['html', { outputFolder: 'reports/e2e-html', open: 'never' }]],
  use: { baseURL: 'http://localhost:4173', launchOptions, trace: 'retain-on-failure' },
  webServer: { command: 'bun run preview', url: 'http://localhost:4173', reuseExistingServer: true },
  projects: [
    {
      name: 'desktop',
      testIgnore: /touch/u,
      use: { ...devices['Desktop Chrome'], viewport: { width: 960, height: 540 } },
    },
    {
      name: 'phone',
      testMatch: /touch/u,
      use: { ...devices['Pixel 7 landscape'], viewport: { width: 844, height: 390 } },
    },
  ],
});
