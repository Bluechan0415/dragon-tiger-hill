import { describe, expect, it } from 'vitest';

import { type Air, fallDamage, type Flight, glide, jumpDamage, spin } from '../../src/logic/glide';

const still: Air = { heading: 0, pull: 0, windX: 0, windZ: 0, storm: 0, lift: 0 };
const settle = (air: Partial<Air>): Flight => {
  let f: Flight = { vx: 0, vy: 0, vz: 0 };
  for (let i = 0; i < 1200; i++) f = glide(f, { ...still, ...air }, 1 / 60);
  return f;
};

describe('umbrella', () => {
  it('cruises forward and sinks gently', () => {
    const f = settle({});
    expect(f.vz).toBeCloseTo(11.5);
    expect(f.vx).toBeCloseTo(0);
    expect(f.vy).toBeCloseTo(-2.6);
  });
  it('turns towards its heading', () => {
    expect(settle({ heading: Math.PI / 2 }).vx).toBeCloseTo(11.5);
  });
  it('trades height for speed in a dive and speed for height in a flare', () => {
    const [dive, flare] = [settle({ pull: 1 }), settle({ pull: -1 })];
    expect(dive.vz).toBeCloseTo(17);
    expect(dive.vy).toBeCloseTo(-5.8);
    expect(flare.vz).toBeCloseTo(6);
    expect(flare.vy).toBeCloseTo(-1.4);
  });
  it('is carried by the storm and by rising air', () => {
    const f = settle({ storm: 1, windX: 1, windZ: -1, lift: 0.5 });
    expect(f.vx).toBeCloseTo(5.5);
    expect(f.vz).toBeCloseTo(6);
    expect(f.vy).toBeCloseTo(-1.2);
  });
  it('spins fast one way while it climbs and slowly the other way while it sinks', () => {
    expect(spin(1.5)).toBeGreaterThan(9);
    expect(spin(-2.6)).toBeLessThan(-2);
    expect(Math.abs(spin(-2.6))).toBeLessThan(spin(0.1));
  });
  it('catches a fall faster than it gives up a climb', () => {
    const caught = glide({ vx: 0, vy: -12.6, vz: 0 }, still, 0.1).vy + 12.6;
    const lost = 7.4 - glide({ vx: 0, vy: 7.4, vz: 0 }, still, 0.1).vy;
    expect(caught).toBeGreaterThan(lost * 1.5);
  });
});

describe('landing', () => {
  it('forgives short falls', () => {
    expect([0, 5, 11].map(fallDamage)).toEqual([0, 0, 0]);
    expect(fallDamage(15)).toBe(30);
    expect(fallDamage(25)).toBeGreaterThan(100);
  });
});

describe('jumping out of a vehicle', () => {
  it.each([
    [0, 0],
    [9, 0],
    [20, 22],
    [-20, 22],
    [44, 70],
  ])('at %f m/s costs %i', (speed, pain) => {
    expect(jumpDamage(speed)).toBe(pain);
  });
  it('never kills somebody unhurt, however fast the vehicle', () => {
    expect(jumpDamage(56)).toBeLessThan(100);
  });
});
