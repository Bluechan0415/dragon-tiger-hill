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
/** `SITE=web` tests the build that web hosts get: many files, below a folder of the address, as on GitHub Pages. */
const web = process.env['SITE'] === 'web';
/** Another port lets two copies of the repository be tested at once. */
const port = process.env['PORT'] ?? '4173';
const url = `http://localhost:${port}/${web ? 'dragon-tiger-hill/' : ''}`;
const command = `bunx vite preview --port ${port} --strictPort${web ? ' --mode web --outDir dist-web --base /dragon-tiger-hill/' : ''}`;

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'reports/e2e',
  timeout: 180_000,
  // each test draws on several cores by itself: one at a time on a 4-core build server, six on a 24-core computer
  workers: '25%',
  fullyParallel: true,
  forbidOnly: true,
  reporter: [['list'], ['html', { outputFolder: 'reports/e2e-html', open: 'never' }]],
  use: { baseURL: url, launchOptions, trace: 'retain-on-failure' },
  webServer: { command, url, reuseExistingServer: true },
  projects: [
    {
      name: 'desktop',
      testIgnore: /touch/u,
      testMatch: web ? /web\.test/u : /(?<!web)\.test/u,
      use: { ...devices['Desktop Chrome'], viewport: { width: 960, height: 540 } },
    },
    {
      name: 'phone',
      testMatch: /touch|accessibility/u,
      use: { ...devices['Pixel 7 landscape'], viewport: { width: 844, height: 390 } },
    },
  ],
});
