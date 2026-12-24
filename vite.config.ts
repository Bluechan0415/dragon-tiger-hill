import { paraglideVitePlugin } from '@inlang/paraglide-js';
import babel from '@rolldown/plugin-babel';
import tailwind from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

import { attachments } from './vite.attachments';

// One command, one file: every script, style, font and the Rapier WASM are inlined.
// `--mode web` leaves them as separate files, because web hosts limit the size of each one.
export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: mode === 'web' && 'public',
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
      ['src/assets/audio', 'src/assets/surfaces', 'src/assets/people', 'src/assets/navigation'],
      mode === 'web',
    ),
    mode !== 'web' && viteSingleFile({ removeViteModuleLoader: true }),
  ],
  build: {
    target: 'es2022',
    outDir: mode === 'web' ? 'dist-web' : 'dist',
    assetsInlineLimit: mode === 'web' ? 0 : 100_000_000,
    chunkSizeWarningLimit: 20_000,
    cssCodeSplit: false,
  },
}));
