import { describe, expect, it } from 'vitest';

import { take, UNARMED } from '../../src/logic/arms';
import { HEAL, offers, takings } from '../../src/logic/economy';

const arms = take(UNARMED, 'pistol', 12);

describe('counters', () => {
  it('sell rounds for guns you own and the other guns themselves', () => {
    const list = offers('dealer', { arms, health: 100, cash: 10_000 });
    expect(list.map((o) => o.kind)).toEqual(['rounds', 'gun', 'gun', 'gun', 'rounds']);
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
