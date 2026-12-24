/** A globe that changes the language, on the screens people see before they have found the settings. */
import { Globe } from 'lucide-react';

import { LANGUAGES, locales, m } from '../i18n';
import { useStore } from '../state/settings';

/** Read out in both, for someone who only knows the other one. */
const NAME = `${m.language({}, { locale: 'yue-HK' })} ${m.language({}, { locale: 'en-HK' })}`;
/** A change of language rebuilds the title screen, and the keyboard should stay where it was. */
let pressed = false;
const refocus = (el: HTMLButtonElement | null) => {
  if (!pressed || !el) return;
  pressed = false;
  el.focus({ preventScroll: true });
};

export function LanguageButton({ className = '' }: { readonly className?: string }) {
  const locale = useStore((s) => s.settings.locale);
  const set = useStore((s) => s.set);
  const next = locales[(locales.indexOf(locale) + 1) % locales.length];
  return (
    <button
      ref={refocus}
      type="button"
      data-cuelume-tap
      aria-label={`${NAME}: ${LANGUAGES[next]}`}
      className={`plate plain flex items-center gap-2 text-lg ${className}`}
      onClick={() => {
        pressed = true;
        set({ locale: next });
      }}
    >
      <Globe aria-hidden="true" size={22} />
      <span lang={next === 'yue-HK' ? 'zh-Hant-HK' : 'en'}>{LANGUAGES[next]}</span>
    </button>
  );
}
