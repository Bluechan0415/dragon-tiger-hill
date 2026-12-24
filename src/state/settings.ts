/** Settings and progress: Zustand with persistence, validated by Zod on the way in. */
import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { Tier } from '../core/rendering/quality';
import { FRESH, parseSave, type Save } from '../logic/save';
import { baseLocale, type Locale, locales } from '../paraglide/runtime';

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
  /** How to get full screen on an iPhone, until it has been read. */
  tip: boolean;
}
interface Store {
  settings: Settings;
  save: Save;
  set: (patch: Partial<Settings>) => void;
  record: (patch: Partial<Save>) => void;
  reset: () => void;
}

const DEFAULTS: Settings = {
  tier: 'auto',
  music: 0.6,
  effects: 0.8,
  sensitivity: 1,
  invert: false,
  locale: baseLocale,
  shake: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  stats: true,
  guide: true,
  tip: true,
};
/** Whatever is missing, broken or from an older version goes back to its default, and the rest is kept. */
const stored = z.object({
  tier: z.enum(['auto', 'low', 'medium', 'high', 'ultra']).catch(DEFAULTS.tier),
  music: z.number().min(0).max(1).catch(DEFAULTS.music),
  effects: z.number().min(0).max(1).catch(DEFAULTS.effects),
  sensitivity: z.number().positive().catch(DEFAULTS.sensitivity),
  invert: z.boolean().catch(DEFAULTS.invert),
  locale: z.enum(locales).catch(DEFAULTS.locale),
  shake: z.boolean().catch(DEFAULTS.shake),
  stats: z.boolean().catch(DEFAULTS.stats),
  guide: z.boolean().catch(DEFAULTS.guide),
  tip: z.boolean().catch(DEFAULTS.tip),
});

export const useStore = create<Store>()(
  persist(
    (set) => ({
      settings: DEFAULTS,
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
      merge: (kept, current) => {
        if (typeof kept !== 'object' || kept === null) return current;
        const settings = stored.safeParse('settings' in kept ? kept.settings : {}).data ?? current.settings;
        const save = 'save' in kept ? parseSave(JSON.stringify(kept.save)) : FRESH;
        return { ...current, settings, save };
      },
    },
  ),
);
