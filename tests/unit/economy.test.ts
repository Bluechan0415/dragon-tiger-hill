import { describe, expect, it } from 'vitest';

import { GUNS, take, UNARMED } from '../../src/logic/arms';
import { HEAL, offers, takings } from '../../src/logic/economy';

const arms = take(UNARMED, 'pistol', 12);

describe('counters', () => {
  it('sell rounds for guns you own and the other guns themselves', () => {
    const list = offers('dealer', { arms, health: 100, cash: 10_000 });
    expect(list.map((o) => o.kind)).toEqual(['rounds', 'gun', 'gun', 'gun', 'rounds']);
  });
  it('sell a gun with two magazines, and more rounds one magazine at a time', () => {
    const list = offers('dealer', { arms, health: 100, cash: 10_000 });
    expect(list.map((o) => ('count' in o ? o.count : 0))).toEqual([
      GUNS.pistol.magazine,
      GUNS.smg.magazine * 2,
      GUNS.shotgun.magazine * 2,
      GUNS.rifle.magazine * 2,
      GUNS.grenade.magazine,
    ]);
    const [rounds] = list;
    expect(offers('dealer', { arms, health: 100, cash: rounds.price })[0].ok).toBe(true);
    expect(offers('dealer', { arms, health: 100, cash: rounds.price - 1 })[0].ok).toBe(false);
  });
  it('list nothing in a shop, which is only there to be robbed, and a cure in the clinic', () => {
    expect(offers('shop', { arms, health: 40, cash: 10_000 })).toEqual([]);
    expect(offers('clinic', { arms, health: 40, cash: HEAL })).toEqual([{ kind: 'heal', price: HEAL, ok: true }]);
  });
  it('refuse what you cannot pay for or cannot carry', () => {
    expect(offers('dealer', { arms, health: 100, cash: 0 }).every((o) => !o.ok)).toBe(true);
    const full = take(arms, 'pistol', 999);
    expect(offers('dealer', { arms: full, health: 100, cash: 10_000 })[0].ok).toBe(false);
  });
  it('heal only the hurt, for money', () => {
    expect(offers('clinic', { arms, health: 100, cash: HEAL })[0].ok).toBe(false);
    expect(offers('clinic', { arms, health: 40, cash: HEAL })[0].ok).toBe(true);
    expect(offers('clinic', { arms, health: 40, cash: HEAL - 1 })[0].ok).toBe(false);
  });
  it('make the first chapter pay for several magazines', () => {
    const [rounds] = offers('dealer', { arms, health: 100, cash: 600 });
    expect(Math.floor(600 / rounds.price)).toBeGreaterThanOrEqual(5);
    expect([takings(0), takings(1)]).toEqual([500, 900]);
  });
});
