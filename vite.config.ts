import { execFileSync } from 'node:child_process';

import { paraglideVitePlugin } from '@inlang/paraglide-js';
import babel from '@rolldown/plugin-babel';
import tailwind from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig, type Plugin, type UserConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

import { version } from './package.json';
import { attachments } from './vite.attachments';
import { homescreen } from './vite.homescreen';
import { offline } from './vite.offline';
import { release } from './vite.release';

/** The version and commit, which a problem report has to name. A copy without git still builds. */
function facts(): string {
  try {
    const commit = execFileSync('git', ['describe', '--always', '--dirty', '--exclude', '*'], { encoding: 'utf8' });
    return `${version} ${commit.trim()}`;
  } catch {
    return version;
  }
}

/** Counts visits to the hosted game with the script and the GoatCounter account of eric15342335.github.io. It sets no cookies. */
const visits: Plugin = {
  name: 'visits',
  transformIndexHtml: () => [
    {
      tag: 'script',
      attrs: {
        async: true,
        fetchpriority: 'low',
        'data-goatcounter': 'https://eric310.goatcounter.com/count',
        // Cloudflare serves the game from `/`, which that account already uses for the home page of the other site
        'data-goatcounter-settings': JSON.stringify({ path: '/dragon-tiger-hill/' }),
        src: 'https://eric15342335.github.io/lib/count.js',
      },
      injectTo: 'head',
    },
  ],
};

// One command, one file: every script, style, font and the Rapier WASM are inlined.
// `--mode web` leaves them as separate files, because web hosts limit the size of each one.
const config = (web: boolean): UserConfig => ({
  base: './',
  publicDir: web && 'public',
  define: { 'import.meta.env.BUILD': JSON.stringify(facts()) },
  plugins: [
    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './src/paraglide',
      strategy: ['globalVariable', 'baseLocale'],
      isServer: 'false',
    }),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwind(),
    attachments(
      [
        'src/assets/audio',
        // the spare songs: only web hosts carry them, because one file would grow by all of them
        ...(web ? ['src/assets/audio/more'] : []),
        'src/assets/surfaces',
        'src/assets/people',
        'src/assets/navigation',
        'src/world/sight',
        'src/assets/shops',
      ],
      web,
    ),
    web && homescreen(),
    web && release(),
    web && offline(),
    web && visits,
    !web && viteSingleFile({ removeViteModuleLoader: true }),
  ],
  build: {
    target: 'es2022',
    outDir: web ? 'dist-web' : 'dist',
    sourcemap: web, // the single page would lose its map as soon as it is moved
    assetsInlineLimit: web ? 0 : 100_000_000,
    chunkSizeWarningLimit: 20_000,
    cssCodeSplit: false,
  },
});

// Cloudflare sets these on its build machines. It refuses the single file, so any build command there has to split it.
const cloudflare = Boolean(process.env.WORKERS_CI ?? process.env.CF_PAGES);
export default defineConfig(({ mode }) => config(cloudflare || mode === 'web'));
