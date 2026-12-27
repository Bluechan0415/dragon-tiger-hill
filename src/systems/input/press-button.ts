/** Buttons on a full screen, for a gamepad: the stick goes from one answer to the next, and a press takes it. */
import { clamp } from '../../logic/math';
import type { Intent } from './input-adapter';

let leant = 0;
export function pressButton({ x, y, confirm }: Intent) {
  const way = Math.abs(x) > Math.abs(y) ? x : y;
  const lean = Math.abs(way) > 0.5 ? Math.sign(way) : 0;
  if (lean && lean !== leant) {
    // a page opened from the menu lies over the menu
    const open = [...document.querySelectorAll('dialog[open], [role$="dialog"][data-state="open"]')].at(-1);
    const answers = [...(open?.querySelectorAll('button') ?? [])].filter((b) => !b.disabled && b.checkVisibility());
    const at = answers.findIndex((b) => b === document.activeElement);
    answers.at(clamp(at + lean, 0, answers.length - 1))?.focus({ focusVisible: true });
  }
  leant = lean;
  // every screen puts the focus on its main button, and the one after a defeat not before that can be seen
  if (confirm && document.activeElement instanceof HTMLButtonElement) document.activeElement.click();
}
