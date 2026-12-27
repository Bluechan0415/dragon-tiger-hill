import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    coverage: {
      // all of src is reported, for `bun run coverage` to add what the browser tests ran; only the rules are gated
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/paraglide/**', 'src/assets/**'],
      reportsDirectory: 'reports/coverage',
      thresholds: { 'src/logic/**': { lines: 95, functions: 95, branches: 90, statements: 95 } },
    },
  },
});
