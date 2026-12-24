import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import places from '../../references/places.json';
import { fileName, fit, Manifest, toGame, toReal } from '../../scripts/lib/references';

const { map, ...lists } = Manifest.parse(places);
const all = [...lists.places, ...lists.missing];

describe('coordinates', () => {
  it('finds the scale, turn and origin that made a set of points', () => {
    const made = { origin: { lat: 22.2837, lon: 114.1372 }, scale: 1.7, rotation: 12 };
    const points = [
      [0, 0],
      [300, -200],
      [-250, 90],
      [40, 380],
    ].map(([x, z]) => Object.assign({ x, z }, toReal(x, z, made)));
    const found = fit(points);
    expect(found.scale).toBeCloseTo(1.7, 3);
    expect(found.rotation).toBeCloseTo(12, 2);
    expect(found.origin.lat).toBeCloseTo(22.2837, 5);
    expect(found.origin.lon).toBeCloseTo(114.1372, 5);
  });

  it('keeps north at negative z and east at positive x', () => {
    const straight = { origin: { lat: 22.28, lon: 114.13 }, scale: 1, rotation: 0 };
    const spot = toGame({ lat: 22.281, lon: 114.131 }, straight);
    expect(spot.x).toBeCloseTo(102.9, 1);
    expect(spot.z).toBeCloseTo(-111.2, 1);
    const back = toReal(spot.x, spot.z, straight);
    expect(back.lat).toBeCloseTo(22.281, 9);
    expect(back.lon).toBeCloseTo(114.131, 9);
  });

  it('is recorded as fitted, with the error of every point', () => {
    const found = fit(map.points);
    expect(map.scale).toBeCloseTo(found.scale, 3);
    expect(map.rotation).toBeCloseTo(found.rotation, 2);
    for (const p of map.points) {
      const at = toGame(p, map);
      expect(Math.hypot(at.x - p.x, at.z - p.z), p.name).toBeCloseTo(p.error, 0);
    }
  });
});

describe('places.json', () => {
  it('points at code that exists', () => {
    for (const p of lists.places) {
      const [file, symbol] = p.source.split('#');
      expect(readFileSync(file, 'utf8'), p.source).toMatch(new RegExp(`\\b${symbol}\\b`));
    }
  });

  it('gives every download of a place its own file name', () => {
    for (const { id, references } of [{ id: 'map', references: map.references }, ...all]) {
      const names = references.filter((r) => r.download).map(fileName);
      expect(new Set(names).size, id).toBe(names.length);
      for (const name of names) expect(name).toMatch(/^[\w-]+\.\w+$/);
    }
  });

  it('is refused when a reference claims to be used without evidence, or an id is taken twice', () => {
    const [first] = lists.places;
    const claim = { ...first, references: [{ ...first.references[0], used: true }] };
    expect(Manifest.safeParse({ map, places: [claim], missing: [] }).success).toBe(false);
    expect(Manifest.safeParse({ map, places: [first, first], missing: [] }).success).toBe(false);
    expect(Manifest.safeParse({ map, places: [first], missing: [] }).success).toBe(true);
  });
});
