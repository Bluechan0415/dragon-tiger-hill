/** Settings and progress: Zustand with persistence, validated by Zod on the way in. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { Tier } from '../core/quality';
import { FRESH, parseSave, type Save } from '../logic/save';
import { baseLocale, type Locale } from '../paraglide/runtime';

export interface Settings {
  tier: Tier | 'auto';
  music: number;
  effects: number;
  sensitivity: number;
  invert: boolean;
  locale: Locale;
  shake: boolean;
  /** Frames per second at the top of the screen. */
  stats: boolean;
  /** The list of keys beside the picture. */
  guide: boolean;
}
interface Store {
  settings: Settings;
  save: Save;
  set: (patch: Partial<Settings>) => void;
  record: (patch: Partial<Save>) => void;
  reset: () => void;
}

export const useStore = create<Store>()(
  persist(
    (set) => ({
      settings: {
        tier: 'auto',
        music: 0.6,
        effects: 0.8,
        sensitivity: 1,
        invert: false,
        locale: baseLocale,
        shake: !matchMedia('(prefers-reduced-motion: reduce)').matches,
        stats: true,
        guide: true,
      },
      save: FRESH,
      set: (patch) => {
        set((s) => ({ settings: { ...s.settings, ...patch } }));
      },
      record: (patch) => {
        set((s) => ({ save: { ...s.save, ...patch } }));
      },
      reset: () => {
        set({ save: FRESH });
      },
    }),
    {
      name: 'dragon-tiger-hill',
      partialize: (s) => ({ settings: s.settings, save: s.save }),
      merge: (stored, current) => {
        if (typeof stored !== 'object' || stored === null) return current;
        const settings = 'settings' in stored && typeof stored.settings === 'object' ? stored.settings : {};
        const save = 'save' in stored ? parseSave(JSON.stringify(stored.save)) : FRESH;
        return { ...current, settings: { ...current.settings, ...settings }, save };
      },
    },
  ),
);
