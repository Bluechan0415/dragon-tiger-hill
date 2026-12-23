/**
 * Language. Paraglide compiles `messages/*.json` into the typed functions in `m`. To add a language, add its tag to
 * `project.inlang/settings.json` and drop in one JSON file.
 */
import type { Text } from './logic/mission';
import { getLocale, type Locale, overwriteGetLocale } from './paraglide/runtime';
import { useStore } from './state/settings';

export { m } from './paraglide/messages';
export { isLocale, type Locale, locales } from './paraglide/runtime';

/** Each language in its own name. */
export const LANGUAGES: Record<Locale, string> = { 'yue-HK': '廣東話', 'en-HK': 'English' };

overwriteGetLocale(() => useStore.getState().settings.locale);
const label = () => {
  document.documentElement.lang = getLocale() === 'yue-HK' ? 'zh-Hant-HK' : getLocale();
};
label();
useStore.subscribe(label);

/** Places and vehicles carry both names because Hong Kong prints both on the real thing. */
export const nameOf = (n: { readonly name: string; readonly zh: string }) => (getLocale() === 'yue-HK' ? n.zh : n.name);
export const money = (n: number) =>
  new Intl.NumberFormat(getLocale() === 'yue-HK' ? 'zh-HK' : 'en-HK', {
    style: 'currency',
    currency: 'HKD',
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  }).format(n);
export const percent = (n: number) => new Intl.NumberFormat('en-HK', { style: 'percent' }).format(n);
/** The title is a name, so it reads the same in every language. */
export const TITLE = { name: 'Dragon Tiger Hill', zh: '龍虎山' } as const;
export const blank: Text = () => '';
