/** Carries out what the rules of the game ask for. The rules themselves are in `src/logic/rules.ts`. */
import { m, money } from '../i18n';
import { topUp } from '../logic/arms';
import { CALM, type Effect, judge } from '../logic/rules';
import { saveArms } from '../logic/save';
import { listen } from '../state/events';
import { notify } from '../state/observable-traits';
import { earn } from '../state/purse';
import { useStore } from '../state/settings';
import type { Combat } from '../systems/combat/combat';

function carryOut(effect: Effect, combat: Combat) {
  switch (effect.type) {
    case 'pay':
      earn(effect.amount, effect.from);
      notify(m.escaped, () => money(effect.amount), 'good');
      break;
    case 'rearm':
      combat.arms = topUp(combat.arms);
      useStore.getState().record(saveArms(combat.arms));
      break;
  }
}
/** Called once, when play begins. */
export function umpire(combat: Combat) {
  let chase = CALM;
  listen((e) => {
    const verdict = judge(chase, e);
    // first, because carrying it out is an event as well
    chase = verdict.chase;
    for (const effect of verdict.effects) carryOut(effect, combat);
  });
}
