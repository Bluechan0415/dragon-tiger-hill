import { paraglideVitePlugin } from '@inlang/paraglide-js';
import babel from '@rolldown/plugin-babel';
import tailwind from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

import { attachments } from './vite.attachments';

// One command, one file: every script, style, font and the Rapier WASM are inlined.
export default defineConfig({
  base: './',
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
    attachments(['src/assets/audio', 'src/assets/surfaces', 'src/assets/people', 'src/assets/navigation']),
    viteSingleFile({ removeViteModuleLoader: true }),
  ],
  build: { target: 'es2022', assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 20_000, cssCodeSplit: false },
});
