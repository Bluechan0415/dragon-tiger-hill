import { existsSync } from 'node:fs';

import { defineConfig, devices } from '@playwright/test';

// Playwright runs on Node, which does not read .env.local by itself the way Bun does
if (existsSync('.env.local')) process.loadEnvFile('.env.local');

/** SwiftShader renders WebGL on the CPU, so the same tests run on a build server without a graphics card. GPU=fast uses a real one. */
const launchOptions = {
  executablePath: process.env['CHROMIUM_PATH'] || undefined,
  args: [
    ...(process.env['GPU'] === 'fast'
      ? ['--enable-gpu', '--use-angle=vulkan', '--force_high_performance_gpu']
      : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
  ],
};
/** `SITE=web` tests the build that web hosts get: many files, below a folder of the address, as on GitHub Pages. */
const web = process.env['SITE'] === 'web';
/** Every copy of the repository gets a port of its own, or the tests of one would quietly run against the build of another. */
const own = Array.from(import.meta.dirname).reduce((sum, c) => (sum * 31 + (c.codePointAt(0) ?? 0)) % 2000, 0);
const port = process.env['PORT'] ?? String(4200 + own);
const url = `http://localhost:${port}/${web ? 'dragon-tiger-hill/' : ''}`;
// Vite allows one preview for each folder unless told otherwise, and test runs side by side need one each
const command = `bunx vite preview --port ${port} --strictPort --bypass-lock${web ? ' --mode web --outDir dist-web --base /dragon-tiger-hill/' : ''}`;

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
    {
      name: 'firefox',
      testMatch: web ? [] : /shadows|interface|star/u,
      use: {
        ...devices['Desktop Firefox'],
        viewport: { width: 960, height: 540 },
        // headless Firefox on Linux has no WebGL (Mozilla bug 1375585), so CI gives it a window on a virtual screen
        headless: !(process.platform === 'linux' && process.env['CI']),
        launchOptions: {
          firefoxUserPrefs: {
            'webgl.force-enabled': true,
            'media.autoplay.default': 0,
            'dom.events.testing.asyncClipboard': true,
          },
        },
      },
    },
  ],
});
