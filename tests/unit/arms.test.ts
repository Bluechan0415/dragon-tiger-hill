import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  type Arms,
  damage,
  GUNS,
  ORDER,
  pull,
  reload,
  settle,
  spread,
  strike,
  swap,
  take,
  threat,
  UNARMED,
} from '../../src/logic/arms';

const pistol = take(UNARMED, 'pistol', 30);
const both = take(pistol, 'smg', 40);
const total = (a: Arms) => ORDER.reduce((n, g) => n + (a.loaded[g] ?? 0) + (a.spare[g] ?? 0), 0);
const level = (y: number) => ({ x: 0, y, z: 0, dx: 0, dy: 0, dz: 1 });

describe('picking up guns', () => {
  it('loads a new gun first and pockets the rest', () => {
    expect(pistol).toMatchObject({ held: 'pistol', loaded: { pistol: 12 }, spare: { pistol: 18 } });
    expect(take(UNARMED, 'shotgun', 4)).toMatchObject({ loaded: { shotgun: 4 }, spare: { shotgun: 0 } });
  });
  it('adds to the pockets when you own the gun already, up to what they hold', () => {
    expect(take(pistol, 'pistol', 10)).toMatchObject({ loaded: { pistol: 12 }, spare: { pistol: 28 } });
    expect(take(pistol, 'pistol', 9999).spare.pistol).toBe(96);
  });
  it('keeps the gun in your hand', () => {
    expect(both).toMatchObject({ held: 'pistol', loaded: { pistol: 12, smg: 30 }, spare: { smg: 10 } });
  });
});

describe('swapping', () => {
  it('goes through what you own, then empty hands, then round again', () => {
    const seen = [1, 2, 3].reduce<Arms[]>((list) => [...list, swap(list[list.length - 1])], [both]);
    expect(seen.map((a) => a.held)).toEqual(['pistol', 'smg', null, 'pistol']);
    expect(seen[1].wait).toBeCloseTo(0.25);
  });
  it('drops a reload that was under way', () => {
    expect(swap({ ...both, reloading: 1 }).reloading).toBe(0);
    expect(swap(UNARMED).held).toBeNull();
  });
});

describe('reloading', () => {
  const low: Arms = { ...pistol, loaded: { pistol: 2 } };
  it('needs a gun, room in the magazine and rounds to put there', () => {
    expect(reload(UNARMED)).toBe(UNARMED);
    expect(reload(pistol)).toBe(pistol);
    const dry: Arms = { ...low, spare: { pistol: 0 } };
    expect(reload(dry)).toBe(dry);
    const busy: Arms = { ...low, reloading: 0.5 };
    expect(reload(busy)).toBe(busy);
    expect(reload(low).reloading).toBe(GUNS.pistol.reload);
  });
  it('moves rounds across only when the time is up', () => {
    const going = settle(reload(low), 1);
    expect(going).toMatchObject({ loaded: { pistol: 2 }, spare: { pistol: 18 } });
    expect(going.reloading).toBeCloseTo(0.35);
    expect(settle(going, 0.36)).toMatchObject({ reloading: 0, loaded: { pistol: 12 }, spare: { pistol: 8 } });
  });
  it('takes what there is when the pockets are nearly empty', () => {
    const last = settle(reload({ ...low, spare: { pistol: 3 } }), 9);
    expect(last).toMatchObject({ loaded: { pistol: 5 }, spare: { pistol: 0 } });
  });
  it('never makes or loses a round', async () => {
    const move = fc.constantFrom('reload', 'swap', 'wait', 'fire');
    await fc.assert(
      fc.property(fc.array(move, { maxLength: 80 }), (moves) => {
        let [arms, fired] = [both, 0];
        for (const m of moves) {
          if (m === 'reload') arms = reload(arms);
          else if (m === 'swap') arms = swap(arms);
          else if (m === 'wait') arms = settle(arms, 0.7);
          else {
            const shot = pull(arms, true);
            if (shot.result === 'fire') fired += 1;
            ({ arms } = shot);
          }
        }
        return total(arms) + fired === total(both);
      }),
    );
  });
});

describe('the trigger', () => {
  it('fires, kicks and waits before the next shot', () => {
    const { arms, result } = pull(pistol, true);
    expect(result).toBe('fire');
    expect(arms).toMatchObject({ loaded: { pistol: 11 }, wait: 0.2, kick: 0.3 });
    expect(pull(arms, true).result).toBe('wait');
    expect(pull(settle(arms, 0.2), true).result).toBe('fire');
  });
  it('fires again while held only if the gun is automatic', () => {
    expect(pull(pistol, false).result).toBe('wait');
    const smg = pull({ ...both, held: 'smg' }, false);
    expect(smg.result).toBe('fire');
    expect(smg.arms.kick).toBeCloseTo(0.16);
  });
  it('clicks when empty, and does nothing with no gun or in the middle of a reload', () => {
    const empty = pull({ ...pistol, loaded: { pistol: 0 } }, true);
    expect(empty.result).toBe('empty');
    expect(empty.arms.wait).toBeCloseTo(0.25);
    expect(pull(UNARMED, true).result).toBe('wait');
    expect(pull({ ...pistol, reloading: 0.1 }, true).result).toBe('wait');
  });
  it('settles between shots', () => {
    expect(settle({ ...pistol, kick: 1 }, 0.25).kick).toBeCloseTo(0.35);
    expect(settle({ ...pistol, kick: 0.1, wait: 0.1 }, 1)).toMatchObject({ kick: 0, wait: 0 });
  });
});

describe('where shots go', () => {
  it('spread tightens when aiming and opens up when moving or firing fast', () => {
    const still = { aiming: true, speed: 0, kick: 0 };
    expect(spread('pistol', still)).toBeCloseTo(0.0066);
    expect(spread('pistol', { ...still, aiming: false })).toBeCloseTo(0.018);
    expect(spread('pistol', { ...still, speed: 5 })).toBeCloseTo(0.0066 * 1.8);
    expect(spread('pistol', { ...still, kick: 0.5 })).toBeCloseTo(0.0066 * 1.7);
  });
  it('damage holds to half the range, then fades to under a third', () => {
    expect(damage('pistol', 45, false)).toBe(34);
    expect(damage('pistol', 67.5, false)).toBeCloseTo(34 * 0.65);
    expect(damage('pistol', 500, false)).toBeCloseTo(34 * 0.3);
    expect(damage('rifle', 10, true)).toBeCloseTo(72);
  });
  it('gunmen miss more when you are far off, moving or newly seen', () => {
    const easy = { distance: 6, speed: 0, seconds: 3, skill: 0.5 };
    expect(threat(easy)).toBeCloseTo((1.05 - 6 / 46) * 0.5);
    expect(threat({ ...easy, distance: 30 })).toBeLessThan(threat(easy) * 0.5);
    expect(threat({ ...easy, speed: 6 })).toBeCloseTo(threat(easy) / 2.02);
    expect(threat({ ...easy, seconds: 0.8 })).toBeCloseTo(threat(easy) / 2);
    expect(threat({ ...easy, distance: 60 })).toBe(0);
    expect(threat({ ...easy, distance: 0, skill: 9 })).toBe(0.85);
  });
});

describe('hitting someone', () => {
  const man = { x: 0, y: 10, z: 10, height: 1.8, radius: 0.4 };
  it('stops at the near side of the body', () => {
    expect(strike(level(11), man, 50)?.distance).toBeCloseTo(9.6);
    expect(strike(level(11), man, 50)?.head).toBe(false);
  });
  it('knows a head from a chest, and misses over the top and under the feet', () => {
    expect(strike(level(11.7), man, 50)?.head).toBe(true);
    expect(strike(level(11.5), man, 50)?.head).toBe(false);
    expect(strike(level(11.9), man, 50)).toBeNull();
    expect(strike(level(9.9), man, 50)).toBeNull();
  });
  it('misses to the side, behind the gun and out of range', () => {
    expect(strike({ ...level(11), x: 0.5 }, man, 50)).toBeNull();
    expect(strike({ ...level(11), x: 0.3 }, man, 50)).not.toBeNull();
    expect(strike({ ...level(11), z: 20 }, man, 50)).toBeNull();
    expect(strike(level(11), man, 9)).toBeNull();
  });
  it('allows for a shot that climbs, and ignores one straight up', () => {
    const up = { x: 0, y: 10, z: 0, dx: 0, dy: 0.1, dz: Math.sqrt(0.99) };
    expect(strike(up, man, 50)?.head).toBe(false);
    expect(strike({ ...up, y: 11 }, man, 50)).toBeNull();
    expect(strike({ x: 0, y: 0, z: 10, dx: 0, dy: 1, dz: 0 }, man, 50)).toBeNull();
  });
  it('never reports a distance below zero from inside the body', () => {
    expect(strike({ ...level(11), z: 9.8 }, man, 50)?.distance).toBe(0);
  });
});
