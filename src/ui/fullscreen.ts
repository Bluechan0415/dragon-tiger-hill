/** Full screen on phones: asking for it where a page may, and telling when only the home screen can give it. */
import { useSyncExternalStore } from 'react';

import { brief, trace } from '../core/trace';

/** iPhones do not let a page do this, and leave the property out. */
export const canFill = document.fullscreenEnabled;
/** Only Safari's relatives on iPhone and iPad have this property. It is true once the game runs from the home screen. */
export const needsHomeScreen =
  !canFill && 'standalone' in navigator && !navigator.standalone && location.protocol.startsWith('http');
export const isTouch = matchMedia('(pointer: coarse)').matches;

const subscribe = (changed: () => void) => {
  document.addEventListener('fullscreenchange', changed);
  return () => {
    document.removeEventListener('fullscreenchange', changed);
  };
};
export const useFullscreen = () => useSyncExternalStore(subscribe, () => document.fullscreenElement !== null);

/** Must be called from a tap. Turning the picture sideways only works on phones, and only in full screen. */
export async function fill() {
  if (document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation.lock('landscape');
  } catch (fault) {
    trace('fullscreen refused', brief(fault));
  }
}
export async function unfill() {
  if (document.fullscreenElement) await document.exitFullscreen();
}
