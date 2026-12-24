import { describe, expect, it } from 'vitest';

import { type Balance, balance, FRESH, REACH, SHARP } from '../../src/logic/governor';

interface Machine {
  /** Milliseconds the graphics chip needs for a full picture, and the processor for a full street. */
  chip: number;
  processor: number;
  /** Milliseconds between refreshes of the screen. */
  screen?: number;
}
/** Runs a machine in windows of three quarters of a second. */
function run({ chip, processor, screen = 16.7 }: Machine, seconds: number, from: Balance = FRESH) {
  const seen: Balance[] = [];
  let load = from;
  const cost = () => {
    const busy = processor * (0.4 + 0.6 * REACH[load.reach.step]);
    return { busy, ms: Math.max(screen, busy, chip * SHARP[load.sharp.step] ** 2) };
  };
  for (let t = 0; t < seconds; t += 0.75) {
    const { ms, busy } = cost();
    load = balance(load, ms, busy, 0.75);
    seen.push(load);
  }
  return { load, seen, ms: cost().ms };
}
const steps = (b: Balance) => [b.sharp.step, b.reach.step];

describe('the governor', () => {
  it('leaves a fast machine alone', () => {
    expect(run({ chip: 5, processor: 4 }, 120).seen.every((b) => b.sharp.step + b.reach.step === 0)).toBe(true);
  });
  it('gets a chip that is three times too slow to 60 within four seconds, without emptying the streets', () => {
    const { load, ms } = run({ chip: 48, processor: 5 }, 4);
    expect(ms).toBeLessThan(1000 / 56);
    expect(load.reach.step).toBe(0);
  });
  it('thins out the streets for a slow processor, and keeps the picture sharp', () => {
    const { load, ms } = run({ chip: 5, processor: 24 }, 5);
    expect(ms).toBeLessThan(1000 / 56);
    expect(load.sharp.step).toBe(0);
  });
  it('still sharpens the frame rate when thinning out the streets turned out not to help', () => {
    const { ms } = run({ chip: 30, processor: 13 }, 30);
    expect(ms).toBeLessThan(1000 / 56);
  });
  it('uses both when neither is enough', () => {
    const { load, ms } = run({ chip: 95, processor: 27 }, 30);
    expect(load.sharp.step).toBe(SHARP.length - 1);
    expect(load.reach.step).toBeGreaterThan(0);
    expect(ms).toBeLessThan(18);
  });
  it('does not blur the picture further once the processor is what holds it back', () => {
    const { load, ms } = run({ chip: 900, processor: 900 }, 30);
    expect(load.reach.step).toBe(REACH.length - 1);
    expect(load.sharp.step).toBeLessThan(SHARP.length - 1);
    expect(ms).toBeLessThan(900 * 0.65);
  });
  it('settles instead of swinging between two steps', () => {
    const { seen } = run({ chip: 24, processor: 5 }, 60);
    const changes = seen.filter((s, i) => i > 0 && s.sharp.step !== seen[i - 1].sharp.step).length;
    expect(changes).toBeLessThan(8);
  });
  it('comes back once a slow patch is over', () => {
    const { load } = run({ chip: 40, processor: 30 }, 10);
    expect(load.sharp.step + load.reach.step).toBeGreaterThan(1);
    expect(steps(run({ chip: 5, processor: 4 }, 420, load).load)).toEqual([0, 0]);
  });
  it('does not mistake a slow screen for a slow chip after a rough start', () => {
    const rough = balance(FRESH, 40, 4, 0.75);
    expect(steps(run({ chip: 5, processor: 4, screen: 20 }, 60, rough).load)).toEqual([0, 0]);
  });
  it('keeps the picture sharp when the screen itself is slow', () => {
    const { load } = run({ chip: 5, processor: 4, screen: 20.8 }, 30);
    expect(steps(load)).toEqual([0, 0]);
  });
});
