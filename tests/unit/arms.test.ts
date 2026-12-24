import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  type Arms,
  damage,
  dry,
  fallBack,
  GUNS,
  lob,
  lean,
  ORDER,
  pull,
  recoil,
  reload,
  rounds,
  settle,
  spread,
  steady,
  stray,
  strike,
  swap,
  take,
  threat,
  tracer,
  UNARMED,
} from '../../src/logic/arms';

const pistol = take(UNARMED, 'pistol', 30);
const both = take(pistol, 'smg', 40);
const withSniper = take(both, 'sniper', 15);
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
    const bare: Arms = { ...low, spare: { pistol: 0 } };
    expect(reload(bare)).toBe(bare);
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
        let [arms, fired] = [withSniper, 0];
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
        return total(arms) + fired === total(withSniper);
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
    expect(smg.arms.kick).toBeCloseTo(GUNS.smg.bloom);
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
    expect(spread('pistol', still)).toBeCloseTo(0.0048);
    expect(spread('pistol', { ...still, aiming: false })).toBeCloseTo(0.0144);
    expect(spread('pistol', { ...still, speed: 5 })).toBeCloseTo(0.0048 * 1.5);
    expect(spread('pistol', { ...still, kick: 0.5 })).toBeCloseTo(0.0048 * 1.7);
  });
  it('damage holds to half the range, then fades to under a third', () => {
    expect(damage('pistol', 45, false)).toBe(34);
    expect(damage('pistol', 67.5, false)).toBeCloseTo(34 * 0.65);
    expect(damage('pistol', 500, false)).toBeCloseTo(34 * 0.3);
    expect(damage('rifle', 10, true)).toBeCloseTo(72);
  });
  it('gunmen miss more when you are far off, moving, newly seen or behind cover', () => {
    const easy = { distance: 6, speed: 0, seconds: 3, skill: 0.5, exposed: 1 };
    expect(threat(easy)).toBeCloseTo((1.05 - 6 / 46) * 0.5);
    expect(threat({ ...easy, distance: 30 })).toBeLessThan(threat(easy) * 0.5);
    expect(threat({ ...easy, speed: 6 })).toBeCloseTo(threat(easy) / 2.8);
    expect(threat({ ...easy, seconds: 1.9 })).toBeCloseTo(threat(easy) / 2);
    expect(threat({ ...easy, exposed: 1 / 3 })).toBeCloseTo(threat(easy) / 3);
    expect(threat({ ...easy, distance: 60 })).toBe(0);
    expect(threat({ ...easy, distance: 0, skill: 9 })).toBe(0.6);
  });
  it('gunmen never hit with the shots they fire before they have settled', () => {
    expect(threat({ distance: 2, speed: 0, seconds: 0.9, skill: 1, exposed: 1 })).toBe(0);
  });
  it('a miss passes beside you from whatever side it is fired', async () => {
    const angle = fc.double({ min: 0, max: 6.28, noNaN: true });
    const side = fc.double({ min: 0.5, max: 1.5, noNaN: true });
    await fc.assert(
      fc.property(angle, fc.double({ min: 2, max: 60, noNaN: true }), side, fc.boolean(), (a, far, off, left) => {
        const from = { x: Math.sin(a) * far, y: 1.4, z: Math.cos(a) * far };
        const past = stray(from, { x: 0, y: 1.1, z: 0 }, left ? -off : off, 0.2);
        const [dx, dy, dz] = [past.x - from.x, past.y - from.y, past.z - from.z];
        const long = Math.hypot(dx, dy, dz);
        const line = { ...from, dx: dx / long, dy: dy / long, dz: dz / long };
        const near = (dx * -from.x + dz * -from.z) / Math.hypot(dx, dz);
        return (
          strike(line, { x: 0, y: 0, z: 0, height: 1.8, radius: 0.36 }, 99) === null &&
          Math.sqrt(Math.max(0, far * far - near * near)) < 1.6
        );
      }),
    );
    expect(stray({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 9 }, 0.5, 0.2)).toEqual({ x: 0.5, y: 1.2, z: 9 });
    expect(stray({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }, 0.5, 0)).toEqual({ x: 0, y: 1, z: 0 });
  });
});

describe('tracers', () => {
  it('are short, fly, and end where the shot lands', () => {
    expect(tracer(0.01, 30)).toEqual({ tail: 0, head: 2.6 });
    const flying = tracer(0.05, 30);
    expect(flying?.head).toBeCloseTo(13);
    expect(flying?.tail).toBeCloseTo(9.8);
    expect(tracer(0.12, 30)?.head).toBe(30);
    expect(tracer(0.13, 30)).toBeNull();
  });
});

describe('help with aiming', () => {
  const man = { x: 0, y: 10, z: 20, height: 2, radius: 0.4 };
  it('bends a near miss onto the person, at the height you point at', () => {
    expect(lean({ ...level(11), x: 0.9 }, man, 0.04)).toEqual({ x: 0, y: 11, z: 20, off: 0.9 });
    expect(lean({ ...level(11.8), x: 0.2 }, man, 0.04)?.y).toBe(11.8);
    expect(lean(level(12.5), man, 0.04)?.y).toBeCloseTo(11.9);
  });
  it('leaves anything wider, higher, lower or behind you alone', () => {
    expect(lean({ ...level(11), x: 1.3 }, man, 0.04)).toBeNull();
    expect(lean(level(12.8), man, 0.04)).toBeNull();
    expect(lean(level(9.4), man, 0.04)).toBeNull();
    expect(lean({ ...level(11), z: 30 }, man, 0.04)).toBeNull();
    expect(lean({ x: 0, y: 0, z: 20, dx: 0, dy: 1, dz: 0 }, man, 0.04)).toBeNull();
  });
  it('slows the view while aiming, and more on a target', () => {
    expect([steady(false, false), steady(false, true), steady(true, false)]).toEqual([1, 1, 0.65]);
    expect(steady(true, true)).toBeCloseTo(0.455);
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

describe('running out', () => {
  const spent: Arms = { ...both, loaded: { pistol: 0, smg: 0 }, spare: { pistol: 0, smg: 0 } };
  it('counts loaded and spare rounds', () => {
    expect([rounds(both, 'pistol'), rounds(both, 'smg'), rounds(both, 'rifle')]).toEqual([30, 40, 0]);
  });
  it('is only dry when a gun is owned and none has a round', () => {
    expect([dry(spent), dry(UNARMED), dry(both)]).toEqual([true, false, false]);
    expect(dry({ ...spent, spare: { pistol: 1 } })).toBe(false);
  });
  it('draws the next gun with rounds, going round, and only when it has to', () => {
    const all = take(take(both, 'shotgun', 9), 'rifle', 9);
    const without = (gun: 'pistol' | 'shotgun' | 'rifle'): Arms => ({
      ...all,
      held: gun,
      reloading: 1,
      loaded: { ...all.loaded, [gun]: 0 },
      spare: { ...all.spare, [gun]: 0 },
    });
    expect(fallBack(without('shotgun'))).toMatchObject({ held: 'rifle', reloading: 0, wait: 0.25 });
    expect(fallBack(without('rifle')).held).toBe('pistol');
    expect(fallBack(without('pistol')).held).toBe('smg');
    expect(fallBack(both)).toBe(both);
    expect(fallBack(spent)).toBe(spent);
    expect(fallBack(UNARMED)).toBe(UNARMED);
  });
  it('counts the sniper in the dry check', () => {
    const sniperOnly = take(UNARMED, 'sniper', 1);
    expect(dry(sniperOnly)).toBe(false);
    expect(dry({ ...sniperOnly, loaded: { sniper: 0 }, spare: { sniper: 0 } })).toBe(true);
  });
});

describe('the sniper', () => {
  it('is a bolt-action rifle with one slow, heavy round and long reach', () => {
    expect(GUNS.sniper).toMatchObject({
      damage: 135,
      pellets: 1,
      interval: 1.35,
      magazine: 5,
      reload: 3,
      spread: 0.004,
      range: 320,
      auto: false,
      bloom: 0.9,
      climb: 0.075,
    });
    expect(GUNS.sniper.range).toBeGreaterThan(GUNS.rifle.range);
  });
  it('loads five rounds when picked up and pockets ten more out of fifteen', () => {
    expect(take(UNARMED, 'sniper', 15)).toMatchObject({ held: 'sniper', loaded: { sniper: 5 }, spare: { sniper: 10 } });
    expect(take(UNARMED, 'sniper', 9999).spare.sniper).toBe(25);
  });
  it('sits after the rifle in the swap order', () => {
    const kit = take(take(both, 'rifle', 9), 'sniper', 15);
    let a = kit;
    const seen = [a.held];
    for (let i = 0; i < 4; i++) {
      a = swap(a);
      seen.push(a.held);
    }
    expect(seen).toEqual(['pistol', 'smg', 'rifle', 'sniper', null]);
    expect(ORDER.indexOf('sniper')).toBe(ORDER.indexOf('rifle') + 1);
  });
  it('needs more than 1.35 seconds between shots and never fires again while held', () => {
    const shot = pull(take(UNARMED, 'sniper', 5), true);
    expect(shot.result).toBe('fire');
    expect(shot.arms).toMatchObject({ loaded: { sniper: 4 }, wait: 1.35, kick: 0.9 });
    expect(pull(settle(shot.arms, 1.34), true).result).toBe('wait');
    const ready = settle(shot.arms, 1.35);
    expect(pull(ready, true).result).toBe('fire');
    expect(pull(ready, false).result).toBe('wait');
    expect(pull(settle(ready, 1.35), false).result).toBe('wait');
  });
  it('is much tighter aimed than from the hip', () => {
    const still = { aiming: false, speed: 0, kick: 0 };
    const hip = spread('sniper', still);
    const aimed = spread('sniper', { ...still, aiming: true });
    expect(aimed).toBeCloseTo(0.004 * 0.4);
    expect(aimed).toBeLessThan(hip);
  });
  it('a headshot hurts more, and a body shot is still lethal at 80 metres', () => {
    const body = damage('sniper', 80, false);
    expect(body).toBeGreaterThan(100);
    expect(damage('sniper', 80, true)).toBeGreaterThan(body);
  });
  it('can be fallen back to when it has rounds and is skipped when dry', () => {
    const kit = take(take(both, 'rifle', 9), 'sniper', 15);
    const rifleDry: Arms = {
      ...kit,
      held: 'rifle',
      reloading: 1,
      loaded: { ...kit.loaded, rifle: 0 },
      spare: { ...kit.spare, rifle: 0 },
    };
    expect(fallBack(rifleDry)).toMatchObject({ held: 'sniper', reloading: 0, wait: 0.25 });
    const allDry: Arms = {
      ...rifleDry,
      loaded: { ...rifleDry.loaded, sniper: 0 },
      spare: { ...rifleDry.spare, sniper: 0 },
    };
    expect(fallBack(allDry).held).toBe('pistol');
  });
});

describe('grenades', () => {
  it('are thrown from the pocket without being drawn, and never drawn by themselves', () => {
    const armed = take(take(UNARMED, 'pistol', 0), 'grenade', 2);
    const after = lob(armed);
    expect(after && rounds(after, 'grenade')).toBe(1);
    expect(after?.held).toBe('pistol');
    expect(lob(UNARMED)).toBeNull();
    expect(fallBack(armed).held).toBe('pistol');
    expect(dry(armed)).toBe(true);
  });
});

/** How wide the cone is after holding the trigger, or tapping three times and pausing, for a while. */
const wild = (gun: 'smg' | 'rifle', shots: number) => {
  let a: Arms = take(UNARMED, gun, GUNS[gun].magazine);
  let cone = 0;
  for (let i = 0; i < shots; i++) {
    cone = spread(gun, { aiming: true, speed: 0, kick: a.kick });
    a = settle(pull(a, true).arms, GUNS[gun].interval);
  }
  return cone;
};
describe('recoil', () => {
  it('makes a long burst from an automatic far wider than a short one', () => {
    for (const gun of ['smg', 'rifle'] as const) expect(wild(gun, 20)).toBeGreaterThan(wild(gun, 3) * 2);
  });
  it('throws the view up, less when aiming', () => {
    const hip = recoil('rifle', { aiming: false, kick: 0.5 }, 1);
    expect(hip.up).toBeCloseTo(GUNS.rifle.climb * 1.5);
    expect(recoil('rifle', { aiming: false, kick: 0.5 }, -0.5).side).toBeCloseTo(GUNS.rifle.climb * 1.5 * -0.3);
    expect(hip.up).toBeGreaterThan(recoil('rifle', { aiming: true, kick: 0.5 }, 1).up);
    expect(hip.side).toBeGreaterThan(0);
  });
});
