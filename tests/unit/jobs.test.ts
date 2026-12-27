import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  busy,
  deliveryClock,
  deliveryPay,
  farePay,
  medal,
  medalTimes,
  racePay,
  take,
  work,
} from '../../src/logic/jobs';
import type { Mission } from '../../src/logic/mission-machine';

const metres = fc.integer({ min: 0, max: 5000 });
const roll = fc.double({ min: 0, max: 1, noNaN: true });
const crashes = fc.integer({ min: 0, max: 20 });

describe('a running job', () => {
  it('is done at its last stop and takes nothing after', () => {
    const half = work(take(2, 60), { type: 'arrive' });
    expect(half).toMatchObject({ at: 1, status: 'active' });
    const done = work(half, { type: 'arrive' });
    expect(done.status).toBe('done');
    expect(work(done, { type: 'tick', dt: 100 })).toBe(done);
  });
  it('is late when the clock runs out, and never without a clock', () => {
    expect(work(take(1, 10), { type: 'tick', dt: 10 }).status).toBe('late');
    expect(work(take(1), { type: 'tick', dt: 1e6 }).status).toBe('active');
  });
  it('counts one knock once', () => {
    const hit = work(take(1), { type: 'crash' });
    expect(work(hit, { type: 'crash' }).crashes).toBe(1);
    expect(work(work(hit, { type: 'tick', dt: 2 }), { type: 'crash' }).crashes).toBe(2);
  });
});

const text = () => '';
it('keeps jobs out of the way of the story', () => {
  const mission: Mission = {
    id: 'm',
    title: text,
    reward: 0,
    intro: '',
    outro: '',
    steps: [
      { kind: 'reach', at: 'a', radius: 1, text },
      { kind: 'enter', vehicle: 'any', text },
      { kind: 'chase', health: 1, limit: 9, text },
      { kind: 'clear', at: 'a', count: 1, radius: 1, armed: ['pistol'], text },
      { kind: 'cool', text },
    ],
  };
  expect([0, 1, 2, 3, 4].map((i) => busy(mission, i))).toEqual([false, true, true, true, false]);
  expect(busy(null, 0)).toBe(false);
});

describe('pay', () => {
  it('a delivery pays 300 to 700, never more for a crash', async () => {
    await fc.assert(
      fc.property(metres, crashes, roll, (m, c, r) => {
        const pay = deliveryPay(m, c, r);
        expect(pay).toBeGreaterThanOrEqual(300);
        expect(pay).toBeLessThanOrEqual(700);
        expect(deliveryPay(m, c + 1, r)).toBeLessThanOrEqual(pay);
      }),
    );
  });
  it('a longer round is never given less time', async () => {
    await fc.assert(
      fc.property(metres, metres, (a, b) => {
        expect(deliveryClock(a + b)).toBeGreaterThanOrEqual(deliveryClock(a));
      }),
    );
  });
  it('gold is the hardest medal', async () => {
    await fc.assert(
      fc.property(metres, (m) => {
        const [bronze, silver, gold] = medalTimes(m);
        expect(gold).toBeLessThanOrEqual(silver);
        expect(silver).toBeLessThanOrEqual(bronze);
        expect([gold, silver, bronze, bronze + 1].map((s) => medal(s, m))[0]).toBe(3);
        expect(medal(bronze + 1, m)).toBe(0);
      }),
    );
  });
  it('pays a better medal once, and 100 after', () => {
    expect([racePay(1, 0, 0.5), racePay(2, 1, 0.5), racePay(3, 0, 0.5)]).toEqual([200, 400, 800]);
    expect([racePay(2, 2, 0.5), racePay(1, 3, 0.5), racePay(0, 0, 0.5)]).toEqual([100, 100, 0]);
  });
  it('a frightening ride pays less', async () => {
    await fc.assert(
      fc.property(metres, fc.integer({ min: 0, max: 900 }), crashes, roll, (m, s, c, r) => {
        const fare = farePay(m, s, c, r);
        expect(fare).toBeGreaterThan(0);
        expect(farePay(m, s, c + 1, r)).toBeLessThanOrEqual(fare);
        expect(farePay(m + 100, s, c, r)).toBeGreaterThanOrEqual(fare);
      }),
    );
  });
});
