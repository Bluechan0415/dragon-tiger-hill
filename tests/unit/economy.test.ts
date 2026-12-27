import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { type Arms, GUNS, room, rounds as ammo, take, UNARMED } from '../../src/logic/arms';
import {
  expected,
  HEAL,
  loss,
  offers,
  PILL,
  purse,
  scrap,
  search,
  SMOKE_GRENADE,
  spoils,
  takings,
  VEST,
} from '../../src/logic/economy';
import { CRIMES, signalFor } from '../../src/logic/heat';
import { deliveryClock, deliveryPay } from '../../src/logic/jobs';
import { ARMOUR } from '../../src/logic/vitals';
import { recess } from '../../src/logic/wat';

const arms = take(UNARMED, 'pistol', 12);
const chance = fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true });
const stock = (a: Arms, cash: number) => offers('dealer', { arms: a, health: 100, armour: 0, cash });
const smokeAt = (a: Arms, cash: number) => stock(a, cash).find((o) => 'gun' in o && o.gun === 'smoke');
const rice = (a: Arms, cash: number) => offers('rice', { arms: a, cash, health: 100, armour: 0 });
const flash = (a: Arms, cash: number) => stock(a, cash).at(-2);

describe('counters', () => {
  it('sells a single takeaway only at Sealmanwood, subject to cash and bag space', () => {
    expect(rice(arms, 60)).toEqual([{ kind: 'rounds', gun: 'rice', count: 1, price: 60, full: false, ok: true }]);
    expect(rice(arms, 59)[0].ok).toBe(false);
    expect(rice(take(arms, 'rice', 99), 60)[0]).toMatchObject({ full: true, ok: false });
    expect(stock(arms, 1000).some((o) => 'gun' in o && o.gun === 'rice')).toBe(false);
  });
  it('sell rounds for guns you own and the other guns themselves', () => {
    const list = offers('dealer', { arms, health: 100, armour: 0, cash: 10_000 });
    expect(list.map((o) => o.kind)).toEqual([
      'rounds',
      'gun',
      'gun',
      'gun',
      'gun',
      'gun',
      'rounds',
      'rounds',
      'rounds',
      'armour',
    ]);
  });
  it('sell a gun with two magazines, and more rounds one magazine at a time', () => {
    const list = offers('dealer', { arms, health: 100, armour: 0, cash: 10_000 });
    expect(list.map((o) => ('count' in o ? o.count : 0))).toEqual([
      GUNS.pistol.magazine,
      GUNS.tec9.magazine * 2,
      GUNS.smg.magazine * 2,
      GUNS.shotgun.magazine * 2,
      GUNS.rifle.magazine * 2,
      GUNS.sniper.magazine * 2,
      GUNS.grenade.magazine,
      GUNS.smoke.magazine,
      GUNS.flashbang.magazine,
      0,
    ]);
    const [rounds] = list;
    expect(offers('dealer', { arms, health: 100, armour: 0, cash: rounds.price })[0].ok).toBe(true);
    expect(offers('dealer', { arms, health: 100, armour: 0, cash: rounds.price - 1 })[0].ok).toBe(false);
  });
  it('sell the Tec-9 for $700 and refill it with the same packs as the pistol', () => {
    expect(stock(UNARMED, 699)[1]).toMatchObject({ gun: 'tec9', ok: false });
    expect(stock(UNARMED, 700)[1]).toMatchObject({ kind: 'gun', gun: 'tec9', price: 700, count: 36, ok: true });
    const tec = take(UNARMED, 'tec9', 36);
    expect(stock(tec, 80)[1]).toMatchObject({ kind: 'rounds', gun: 'tec9', count: 12, price: 80, ok: true });
    const both = stock(take(tec, 'pistol', 24), 80);
    expect(both[0]).toMatchObject({ kind: 'rounds', gun: 'pistol', count: 12, price: 80, ok: true });
    expect(both).not.toContainEqual(expect.objectContaining({ gun: 'tec9' }));
    expect(stock(take(arms, 'pistol', 96), 700)[1]).toMatchObject({ gun: 'tec9', count: 18, ok: true });
    expect(stock(take(tec, 'tec9', 96), 80)[1]).toMatchObject({ kind: 'rounds', full: true, ok: false });
  });
  it('sell one flashbang for $200, subject to cash and its own pocket limit', () => {
    expect(flash(UNARMED, 200)).toEqual({
      kind: 'rounds',
      gun: 'flashbang',
      count: 1,
      price: 200,
      full: false,
      ok: true,
    });
    expect(flash(arms, 199)).toMatchObject({ ok: false, full: false });
    expect(flash(take(arms, 'smoke', 99), 200)).toMatchObject({ ok: true });
    expect(flash(take(arms, 'flashbang', 99), 200)).toMatchObject({ ok: false, full: true });
  });
  it('sell smoke grenades one at a time for $300, between grenades and flashbangs', () => {
    const list = offers('dealer', { arms, health: 100, armour: 0, cash: 10_000 });
    expect(SMOKE_GRENADE).toBe(300);
    expect(list).toHaveLength(10);
    expect(list.at(-4)).toMatchObject({ kind: 'rounds', gun: 'grenade', count: 1, price: 200, full: false, ok: true });
    expect(list.at(-3)).toEqual({
      kind: 'rounds',
      gun: 'smoke',
      count: 1,
      price: SMOKE_GRENADE,
      full: false,
      ok: true,
    });
    expect(list.at(-1)).toMatchObject({ kind: 'armour', price: VEST, ok: true });
  });
  it('keep selling smoke one at a time when you already own some, even alongside grenades', () => {
    const owned = take(take(arms, 'smoke', 3), 'grenade', 2);
    const list = offers('dealer', { arms: owned, health: 100, armour: 0, cash: 10_000 });
    expect(list.at(-3)).toEqual({
      kind: 'rounds',
      gun: 'smoke',
      count: 1,
      price: SMOKE_GRENADE,
      full: false,
      ok: true,
    });
    expect(list.at(-4)).toMatchObject({ kind: 'rounds', gun: 'grenade', count: 1, price: 200, full: false, ok: true });
    // one purchase puts one more smoke in the pocket and leaves the grenades alone
    const bought = take(owned, 'smoke', 1);
    expect(ammo(bought, 'smoke')).toBe(ammo(owned, 'smoke') + 1);
    expect(ammo(bought, 'grenade')).toBe(ammo(owned, 'grenade'));
  });
  it('refuse smoke when you cannot afford it', () => {
    expect(smokeAt(arms, SMOKE_GRENADE - 1)).toEqual({
      kind: 'rounds',
      gun: 'smoke',
      count: 1,
      price: SMOKE_GRENADE,
      full: false,
      ok: false,
    });
    expect(smokeAt(arms, SMOKE_GRENADE)?.ok).toBe(true);
    expect(smokeAt(arms, 0)).toMatchObject({ ok: false, full: false });
  });
  it('refuse smoke when the pockets are full, and only then', () => {
    const full = take(arms, 'smoke', 100);
    expect(room(full, 'smoke')).toBe(0);
    expect(smokeAt(full, 10_000)).toEqual({
      kind: 'rounds',
      gun: 'smoke',
      count: 1,
      price: SMOKE_GRENADE,
      full: true,
      ok: false,
    });
    // cash is not the issue: even rich, a full pocket is full
    expect(smokeAt(full, 0)).toMatchObject({ ok: false, full: true });
    // full smoke pockets do not block the grenade next to them
    const dealer = offers('dealer', { arms: full, health: 100, armour: 0, cash: 10_000 });
    expect(dealer.at(-4)).toMatchObject({
      kind: 'rounds',
      gun: 'grenade',
      count: 1,
      price: 200,
      full: false,
      ok: true,
    });
    // one slot free, with exactly the price, is enough
    const nearly = take(arms, 'smoke', 8);
    expect(room(nearly, 'smoke')).toBe(1);
    expect(smokeAt(nearly, SMOKE_GRENADE)).toMatchObject({ ok: true, full: false });
    expect(smokeAt(nearly, SMOKE_GRENADE - 1)).toMatchObject({ ok: false, full: false });
  });
  it('sell pills until the next one is out of reach', () => {
    const ok = [2 * PILL, PILL, PILL - 1].map((cash) => offers('clinic', { arms, health: 100, armour: 0, cash })[1].ok);
    expect(ok).toEqual([true, true, false]);
  });
  it('list nothing in a shop, which is only there to be robbed, and a cure and a pill in the clinic', () => {
    expect(offers('shop', { arms, health: 40, armour: 0, cash: 10_000 })).toEqual([]);
    expect(offers('clinic', { arms, health: 40, armour: 0, cash: HEAL })).toEqual([
      { kind: 'heal', price: HEAL, ok: true },
      { kind: 'pill', price: PILL, ok: false },
    ]);
    expect(offers('clinic', { arms, health: 100, armour: 0, cash: PILL })).toEqual([
      { kind: 'heal', price: HEAL, ok: false },
      { kind: 'pill', price: PILL, ok: true },
    ]);
  });
  it('refuse what you cannot pay for or cannot carry', () => {
    expect(offers('dealer', { arms, health: 100, armour: 0, cash: 0 }).every((o) => !o.ok)).toBe(true);
    const full = take(arms, 'pistol', 999);
    expect(offers('dealer', { arms: full, health: 100, armour: 0, cash: 10_000 })[0]).toMatchObject({
      ok: false,
      full: true,
    });
  });
  it('never sell a lot that the pockets can only take part of', () => {
    const nearly = take(arms, 'pistol', 95);
    expect(offers('dealer', { arms: nearly, health: 100, armour: 0, cash: 10_000 })[0].ok).toBe(false);
    const just = take(arms, 'pistol', 84);
    expect(offers('dealer', { arms: just, health: 100, armour: 0, cash: 10_000 })[0].ok).toBe(true);
  });
  it('heal only the hurt, for money', () => {
    expect(offers('clinic', { arms, health: 100, armour: 0, cash: HEAL })[0].ok).toBe(false);
    expect(offers('clinic', { arms, health: 40, armour: 0, cash: HEAL })[0].ok).toBe(true);
    expect(offers('clinic', { arms, health: 40, armour: 0, cash: HEAL - 1 })[0].ok).toBe(false);
  });
  it('sell one set of armour at a time, at the gun dealer only', () => {
    const vest = (armour: number, cash: number) =>
      offers('dealer', { arms, health: 100, armour, cash }).find((o) => o.kind === 'armour');
    expect(vest(0, 800)).toEqual({ kind: 'armour', price: VEST, ok: true });
    expect(vest(0, 799)?.ok).toBe(false);
    expect(vest(ARMOUR, 10_000)?.ok).toBe(false);
    expect(vest(ARMOUR - 1, 10_000)?.ok).toBe(true);
    expect(offers('clinic', { arms, health: 40, armour: 0, cash: 10_000 })).toHaveLength(2);
  });
  it('make the first chapter pay for several magazines', () => {
    const [rounds] = offers('dealer', { arms, health: 100, armour: 0, cash: 600 });
    expect(Math.floor(600 / rounds.price)).toBeGreaterThanOrEqual(5);
  });
});

describe('robberies', () => {
  const HAULS = ['till', 'safe', 'vault'] as const;
  it('pay more for more trouble', () => {
    const sums = HAULS.map((h) => expected(h, 0));
    expect(sums).toEqual([800, 1300, 2000]);
    const points = HAULS.map((h) => CRIMES[h]);
    expect(points).toEqual(points.toSorted((a, b) => a - b));
    expect(HAULS.map((h) => signalFor(CRIMES[h]))).toEqual([3, 3, 8]);
  });
  it('pay a quarter more for each notch already up, and no more than double', () => {
    expect([0, 1, 2, 3, 4, 5].map((level) => expected('till', level))).toEqual([800, 1000, 1200, 1400, 1600, 1600]);
  });
  it('vary on a bell curve, never by more than a third', async () => {
    // the first chance is how far from the usual sum, the second which way
    expect([takings('safe', 0, 0, 0.3), takings('safe', 0, 0.4, 0), takings('safe', 0, 0.4, 0.5)]).toEqual([
      1300, 1520, 1080,
    ]);
    await fc.assert(
      fc.property(fc.constantFrom(...HAULS), fc.nat(5), chance, chance, (haul, level, a, b) => {
        const usual = expected(haul, level);
        expect(Math.abs(takings(haul, level, a, b) - usual)).toBeLessThanOrEqual(usual / 3 + 5);
      }),
    );
  });
});

describe('a pedestrian', () => {
  it('has $5 to $30 on them, in fives', () => {
    expect([purse(0), purse(0.5), purse(0.999)]).toEqual([5, 20, 30]);
  });
});

describe('a fallen boss', () => {
  it('leaves money, a quarter more or less, and arms, Max Hung more than Sung', () => {
    expect([0, 0.5, 1].map((c) => spoils('sung', false, c).cash)).toEqual([1500, 2000, 2500]);
    expect([0, 0.5, 1].map((c) => spoils('wat', false, c).cash)).toEqual([1130, 1500, 1880]);
    expect(spoils('sung', false, 0).arms).toEqual([['grenade', 2]]);
    expect(spoils('wat', false, 0).arms).toEqual([
      ['sniper', 10],
      ['grenade', 2],
    ]);
  });
  it('leaves $300 more for a sniper rifle you already have', () => {
    expect(spoils('wat', true, 0.5).cash).toBe(1800);
    expect(spoils('sung', true, 0.5).cash).toBe(2000);
  });
  it('is not worth waiting for: a delivery round pays more a minute', () => {
    const round = deliveryPay(1500, 0, 0.5) / deliveryClock(1500);
    expect(spoils('wat', true, 0.5).cash / recess(0.5)).toBeLessThan(round);
  });
});

it('costs more of your cash to be caught the higher the signal is', () => {
  // no signal, then 1, 3, 8, 9 and 10
  expect([0, 1, 2, 3, 4, 5].map((level) => loss(1000, level))).toEqual([100, 100, 100, 250, 400, 400]);
});
it('never costs the rich more than $4,000, nor the poor anything', () => {
  expect(loss(5000, 4)).toBe(2000);
  expect(loss(20_000, 4)).toBe(4000);
  expect(loss(0, 5)).toBe(0);
});

describe('officers who search you', () => {
  const all = (['pistol', 'smg', 'shotgun', 'rifle', 'sniper'] as const).reduce((a, g) => take(a, g, 40), UNARMED);
  it('find nothing on somebody they were not looking for, nor on somebody unarmed', () => {
    expect(search(all, 0, 0, 0)).toBeNull();
    expect(search(take(UNARMED, 'grenade', 3), 5, 0, 0)).toBeNull();
  });
  it('take a gun more often the higher the signal, and otherwise half the rounds for one', () => {
    const guns = [1, 2, 3, 4, 5].map(
      (level) => Array.from({ length: 100 }, (_, i) => search(all, level, i / 100, 0)).filter((s) => !s?.count).length,
    );
    expect(guns).toEqual([20, 40, 60, 80, 100]);
    const taken = search(all, 5, 0, 0);
    expect(taken).toMatchObject({ gun: 'pistol', count: 0 });
    expect(Object.keys(taken?.arms.loaded ?? {})).toEqual(['smg', 'shotgun', 'rifle', 'sniper']);
    expect(search(all, 1, 0.9, 0)).toMatchObject({ gun: 'pistol', count: 14, arms: { spare: { pistol: 14 } } });
  });
  it('take cheap guns far more often than dear ones', () => {
    const gone = Array.from({ length: 1000 }, (_, i) => search(all, 5, 0, i / 1000)?.gun);
    const share = (gun: string) => gone.filter((g) => g === gun).length / 10;
    expect(share('pistol')).toBeGreaterThan(55);
    expect(share('sniper')).toBeLessThan(6);
    expect(share('sniper')).toBeGreaterThan(0);
  });
  it('never take the only gun', () => {
    expect(search(take(UNARMED, 'pistol', 40), 5, 0, 0)).toMatchObject({ gun: 'pistol', count: 14 });
  });
  it('leave the shared reserve when taking one of the two pistols', () => {
    const tec = take(UNARMED, 'tec9', 36);
    expect(search(tec, 5, 0, 0)).toMatchObject({ gun: 'tec9', count: 9, arms: { spare: { pistol: 9 } } });
    const both = take(tec, 'pistol', 12);
    expect(search(both, 5, 0, 0)?.arms.spare).toEqual({ pistol: 18 });
    expect(search(both, 5, 0, 0.99)?.arms.spare).toEqual({ pistol: 18 });
    expect(search(take(tec, 'smg', 30), 5, 0, 0)?.arms.spare).toEqual({ smg: 0 });
  });
  it('never seize throwables, whether you carry smoke, grenades or both', () => {
    const ordnance = take(take(UNARMED, 'smoke', 8), 'grenade', 4);
    expect(search(ordnance, 5, 0, 0)).toBeNull();
    const carrying = take(ordnance, 'pistol', 24);
    const seized = search(carrying, 5, 0, 0);
    if (seized === null) throw new Error('expected rounds to be seized from the pistol');
    expect(seized).toMatchObject({ gun: 'pistol', count: 6 });
    expect(seized.arms.spare).toEqual({ smoke: 7, grenade: 3, pistol: 6 });
    expect(ammo(seized.arms, 'smoke')).toBe(8);
    expect(ammo(seized.arms, 'grenade')).toBe(4);
  });
});

it('pays half the price for rounds of no use to you', () => {
  expect(scrap('pistol', GUNS.pistol.magazine)).toBe(40);
  expect(scrap('smg', GUNS.smg.magazine * 1.5)).toBe(113);
  expect(scrap('rifle', 0)).toBe(0);
});

it('pays half the dealer price for smoke grenades too', () => {
  expect(scrap('smoke', 1)).toBe(150);
  expect(scrap('smoke', GUNS.smoke.magazine)).toBe(150);
  expect(scrap('smoke', 2)).toBe(300);
  expect(scrap('grenade', 1)).toBe(100);
});
