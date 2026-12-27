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
  it('never draws a 1080p screen with fewer than 720 lines', () => {
    expect(Math.min(...SHARP) * 1080).toBeGreaterThan(720);
  });
  it('leaves a fast machine alone', () => {
    expect(run({ chip: 5, processor: 4 }, 120).seen.every((b) => b.sharp.step + b.reach.step === 0)).toBe(true);
  });
  it('gets a chip that is twice too slow to 60 within four seconds, without emptying the streets', () => {
    const { load, ms } = run({ chip: 36, processor: 5 }, 4);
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
  it('does not empty the streets for a chip that is late, just because the processor is busy too', () => {
    // the courtyard of the Main Building on a Radeon 890M
    const { load, ms } = run({ chip: 36, processor: 15 }, 30);
    expect(ms).toBeLessThan(1000 / 56);
    expect(REACH[load.reach.step]).toBeGreaterThanOrEqual(0.7);
  });
  it('uses both when neither is enough', () => {
    const { load, ms } = run({ chip: 38, processor: 27 }, 30);
    expect(load.sharp.step).toBe(SHARP.length - 1);
    expect(load.reach.step).toBeGreaterThan(0);
    expect(ms).toBeLessThan(18);
  });
  it('does not blur the picture further once the processor is what holds it back', () => {
    const { load, ms } = run({ chip: 900, processor: 1000 }, 30);
    expect(load.reach.step).toBe(REACH.length - 1);
    expect(load.sharp.step).toBeLessThan(SHARP.length - 1);
    expect(ms).toBeLessThan(1000 * 0.7);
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

type Load = Balance['sharp'];
/** The picture after one window of `ms` frames, on a machine whose graphics chip is the late one. */
const picture = (from: Partial<Load>, ms: number) =>
  balance({ ...FRESH, sharp: { ...FRESH.sharp, ...from } }, ms, 0, 0.75).sharp;
const LATE = 1000 / 56;

describe('the governor, step by step', () => {
  it('calls a frame late only below 56 a second, and takes two steps when it is far too slow', () => {
    expect([LATE, 20, LATE * 1.7, LATE * 1.7 + 0.1].map((ms) => picture({}, ms).step)).toEqual([0, 1, 1, 2]);
  });
  it('accepts a slow screen after three steps down that gained nothing', () => {
    const seen = [1, 2, 3, 4].reduce<Load[]>((list) => [...list, picture(list.at(-1) ?? {}, 20)], []);
    expect(seen.map((load) => load.step)).toEqual([1, 2, 3, 0]);
    expect(seen.at(-1)?.late).toBeCloseTo(22);
  });
  it('counts a gain of 7% as one worth carrying on from', () => {
    const from = { step: 0, ms: 100 };
    expect(picture({ step: 1, from }, 100 * 0.93).from).toEqual({ step: 1, ms: 100 * 0.93 });
    expect(picture({ step: 1, from }, 94).from).toBe(from);
  });
  it('stays away from a step that failed within six seconds of trying it', () => {
    expect([5.25, 6].map((calm) => picture({ step: 1, calm }, 20).best)).toEqual([2, 0]);
  });
  it('waits more than six calm seconds to try a better picture, and never goes past a failed one', () => {
    expect([5.25, 6].map((calm) => picture({ step: 2, calm }, 10).step)).toEqual([2, 1]);
    expect(picture({ step: 2, best: 2, calm: 10 }, 10).step).toBe(2);
  });
  it('forgets a failed step, and a slow screen, after more than a minute', () => {
    expect([59.25, 60].map((calm) => picture({ step: 2, best: 2, calm }, 10).best)).toEqual([2, 1]);
    expect([59.25, 60].map((calm) => picture({ late: 22, calm }, 10).late)).toEqual([22, LATE]);
  });
  it('blames the processor once it takes more than three fifths of a frame', () => {
    expect([12, 12.1].map((busy) => steps(balance(FRESH, 20, busy, 0.75)))).toEqual([
      [1, 0],
      [0, 1],
    ]);
  });
  it('lets the other side help once one has nothing left to give', () => {
    const blurred = { ...FRESH, sharp: { ...FRESH.sharp, step: SHARP.length - 1 } };
    const chip = balance(blurred, 20, 0, 0.75);
    expect(steps(chip)).toEqual([SHARP.length - 1, 1]);
    expect(chip.sharp).toBe(blurred.sharp);
    const bare = { ...FRESH, reach: { ...FRESH.reach, step: REACH.length - 1 } };
    expect(steps(balance(bare, 20, 20, 0.75))).toEqual([1, REACH.length - 1]);
  });
});
