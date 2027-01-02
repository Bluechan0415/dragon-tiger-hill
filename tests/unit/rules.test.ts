import { describe, expect, it } from 'vitest';

import { topUp, UNARMED } from '../../src/logic/arms';
import type { GameEvent } from '../../src/logic/records';
import { CALM, type Effect, judge } from '../../src/logic/rules';

/** Everything the rules ask for while these things happen. */
function play(...events: GameEvent[]) {
  const given: Effect[] = [];
  events.reduce((chase, e) => {
    const verdict = judge(chase, e);
    given.push(...verdict.effects);
    return verdict.chase;
  }, CALM);
  return given;
}
const signal = (n: 1 | 3 | 8 | 9 | 10): GameEvent => ({ type: 'signalled', signal: n });
const kill = (victim: 'officer' | 'bystander'): GameEvent => ({ type: 'killed', victim, weapon: 'smg', cause: 'shot' });
const hurt = (damage: number): GameEvent => ({ type: 'hurt', damage });
const away: GameEvent = { type: 'escaped' };
const pay = (amount: number): Effect => ({ type: 'pay', amount, from: 'escape' });
const rearm: Effect = { type: 'rearm' };

describe('getting away', () => {
  it.each([1, 3, 8, 9, 10] as const)('pays $100 for each number of signal %i, once it is over', (n) => {
    expect(play(signal(n))).toEqual([]);
    expect(play(signal(n), away)).toEqual([pay(n * 100)]);
  });
  it('pays for the highest signal, and only once', () => {
    expect(play(signal(3), signal(9), away, signal(1), away)).toEqual([pay(900), pay(100)]);
  });
  it.each<GameEvent>([{ type: 'arrested' }, { type: 'downed' }, { type: 'calmed' }])('pays nothing after %o', (end) => {
    expect(play(signal(8), hurt(20), end)).toEqual([]);
    expect(play(signal(8), hurt(20), end, signal(1), away)).toEqual([pay(100)]);
  });
  it('remembers the signal that was in the save', () => {
    expect(play({ type: 'resumed', signal: 8 }, away)).toEqual([pay(800)]);
  });
});

describe('fresh rounds', () => {
  it.each<[string, GameEvent[]]>([
    ['a wound', [signal(8), hurt(1)]],
    ['small wounds that add up', [signal(8), hurt(0.5), hurt(0.5)]],
    ['a fall', [signal(8), { type: 'fell', damage: 5 }]],
    ['an officer killed before there was a signal', [kill('officer'), signal(8)]],
  ])('come after %s at No. 8', (_, events) => {
    expect(play(...events, away)).toEqual([pay(800), rearm]);
  });
  it.each<[string, GameEvent[]]>([
    ['nothing but a chase', [signal(8)]],
    ['less than a point of damage', [signal(8), hurt(0.9)]],
    ['a dead bystander', [signal(8), kill('bystander')]],
    ['a wound from before', [hurt(50), signal(8)]],
  ])('do not come after %s', (_, events) => {
    expect(play(...events, away)).toEqual([pay(800)]);
  });
  it('do not come below No. 8', () => {
    expect(play(kill('officer'), signal(3), hurt(50), away)).toEqual([pay(300)]);
  });
  it('fill up to one magazine, and take nothing away', () => {
    const arms = {
      ...UNARMED,
      loaded: { pistol: 3, tec9: 0, smg: 30, rifle: 0, rpg: 0, grenade: 0 },
      spare: { smg: 90, rifle: 50, rpg: 0 },
    };
    const { loaded, spare } = topUp(arms);
    expect(loaded).toEqual(arms.loaded);
    // the pistol and the Tec-9 share a pocket, and 18 rounds are enough for either
    expect(spare).toEqual({ pistol: 18, smg: 90, rifle: 50, rpg: 1 });
  });
});
