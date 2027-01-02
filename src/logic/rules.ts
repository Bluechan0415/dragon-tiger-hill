/**
 * The rules of the game that pay you, or help you, for something that has happened. Each row of `RULES` names an event
 * and says what follows from it. To add one, add a row; `src/game/umpire.ts` carries out what it asks for.
 */
import type { Signal } from './heat';
import type { GameEvent, Source } from './records';

/** What a rule can ask for. */
export type Effect =
  | { type: 'pay'; amount: number; from: Source }
  /** At least one magazine for every gun you own. */
  | { type: 'rearm' };

/** What the rules go by: all that has happened since the last time there was no signal. */
export interface Chase {
  /** The highest signal. */
  signal: Signal;
  /** Health and armour lost. */
  hurt: number;
  /** Officers killed. */
  officers: number;
}
export const CALM: Chase = { signal: 0, hurt: 0, officers: 0 };

const ENDS = new Set<GameEvent['type']>(['escaped', 'calmed', 'arrested', 'downed']);

function follow(c: Chase, e: GameEvent): Chase {
  if (ENDS.has(e.type)) return CALM;
  if (e.type === 'resumed') return { ...CALM, signal: e.signal };
  if (e.type === 'signalled' && e.signal > c.signal) return { ...c, signal: e.signal };
  if ((e.type === 'hurt' || e.type === 'fell') && c.signal) return { ...c, hurt: c.hurt + e.damage };
  // counted before there is a signal too, because the first one is what raises it
  if (e.type === 'killed' && e.victim === 'officer') return { ...c, officers: c.officers + 1 };
  return c;
}

interface Rule {
  on: GameEvent['type'];
  gives: (c: Chase) => readonly Effect[];
}
/** What getting away is worth for each number of the signal, so $800 from No. 8. */
const BOUNTY = 100;
const RULES: readonly Rule[] = [
  { on: 'escaped', gives: ({ signal }) => [{ type: 'pay', amount: signal * BOUNTY, from: 'escape' }] },
  {
    on: 'escaped',
    gives: ({ signal, hurt, officers }) => (signal >= 8 && (hurt >= 1 || officers > 0) ? [{ type: 'rearm' }] : []),
  },
];

/** What the rules make of an event, and the chase as it stands after it. */
export const judge = (chase: Chase, e: GameEvent): { chase: Chase; effects: readonly Effect[] } => ({
  chase: follow(chase, e),
  effects: RULES.filter((r) => r.on === e.type).flatMap((r) => r.gives(chase)),
});
