import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  advance,
  begin,
  isCheckpoint,
  type Mission,
  remaining,
  type Run,
  type Signal,
  type Step,
} from '../../src/logic/mission-machine';

const text = () => 'text';
const mission = (...steps: Step[]): Mission => ({ id: 'x', title: text, reward: 1, intro: '', outro: '', steps });
const last: Step = { kind: 'cool', text };
const play = (m: Mission, ...signals: Signal[]) => signals.reduce((r: Run, e) => advance(m, r, e), begin());

describe('single-signal steps', () => {
  const cases: { name: string; step: Step; yes: Signal[]; no: Signal[] }[] = [
    {
      name: 'reach by any means',
      step: { kind: 'reach', at: 'a', radius: 3, text },
      yes: [
        { type: 'at', place: 'a', by: 'foot' },
        { type: 'at', place: 'a', by: 'vehicle' },
      ],
      no: [
        { type: 'at', place: 'b', by: 'foot' },
        { type: 'use', place: 'a' },
      ],
    },
    {
      name: 'reach on wheels',
      step: { kind: 'reach', at: 'a', radius: 3, by: 'vehicle', text },
      yes: [{ type: 'at', place: 'a', by: 'vehicle' }],
      no: [{ type: 'at', place: 'a', by: 'foot' }],
    },
    {
      name: 'enter a given vehicle',
      step: { kind: 'enter', vehicle: 'taxi', text },
      yes: [{ type: 'entered', vehicle: 'taxi' }],
      no: [
        { type: 'entered', vehicle: 'bus' },
        { type: 'at', place: 'taxi', by: 'foot' },
      ],
    },
    {
      name: 'enter anything',
      step: { kind: 'enter', vehicle: 'any', text },
      yes: [{ type: 'entered', vehicle: 'bus' }],
      no: [{ type: 'heat', level: 0 }],
    },
    {
      name: 'photograph',
      step: { kind: 'photo', at: 'pier', text },
      yes: [{ type: 'photo', place: 'pier' }],
      no: [
        { type: 'photo', place: 'pond' },
        { type: 'use', place: 'pier' },
      ],
    },
    {
      name: 'use',
      step: { kind: 'use', at: 'lift', prompt: text, text },
      yes: [{ type: 'use', place: 'lift' }],
      no: [
        { type: 'use', place: 'door' },
        { type: 'photo', place: 'lift' },
      ],
    },
    {
      name: 'cool off',
      step: { kind: 'cool', text },
      yes: [{ type: 'heat', level: 0 }],
      no: [
        { type: 'heat', level: 1 },
        { type: 'use', place: '' },
      ],
    },
  ];
  it.each(cases)('$name', ({ step, yes, no }) => {
    const m = mission(step, last);
    for (const e of yes) expect(advance(m, begin(), e)).toMatchObject({ step: 1, status: 'active' });
    for (const e of no) {
      const r = begin();
      expect(advance(m, r, e)).toBe(r);
    }
  });
});

describe('chase', () => {
  const m = mission({ kind: 'chase', health: 100, text }, last);
  it('adds up damage until the target stops', () => {
    expect(play(m, { type: 'hit', amount: 60 })).toMatchObject({ step: 0, progress: 60 });
    expect(play(m, { type: 'hit', amount: 60 }, { type: 'hit', amount: 40 })).toMatchObject({ step: 1, progress: 0 });
    expect(play(m, { type: 'photo', place: 'x' })).toEqual(begin());
  });
});

describe('clear', () => {
  const m = mission({ kind: 'clear', at: 'yard', count: 5, radius: 9, armed: ['smg'], text }, last);
  it('counts who is still standing and ends with the last of them', () => {
    expect(play(m, { type: 'felled', left: 3 })).toMatchObject({ step: 0, progress: 2 });
    expect(play(m, { type: 'felled', left: 0 })).toMatchObject({ step: 1, progress: 0 });
    expect(play(m, { type: 'hit', amount: 500 })).toEqual(begin());
  });
});

describe('checkpoints', () => {
  it('are the steps that start on foot', () => {
    const on: Step[] = [
      { text, kind: 'enter', vehicle: 'any' },
      { text, kind: 'clear', at: 'a', count: 1, radius: 1, armed: ['pistol'] },
      { text, kind: 'use', at: 'a', prompt: text },
      { text, kind: 'photo', at: 'a' },
      { text, kind: 'cool' },
      { text, kind: 'rings', course: 'c', count: 1, by: 'glide' },
    ];
    const off: Step[] = [
      { text, kind: 'chase', health: 1 },
      { text, kind: 'reach', at: 'a', radius: 1 },
      { text, kind: 'rings', course: 'c', count: 1, by: 'vehicle' },
      { text, kind: 'choose', options: [] },
    ];
    expect(on.map(isCheckpoint)).not.toContain(false);
    expect(off.map(isCheckpoint)).not.toContain(true);
  });
  it('are where a new attempt can begin', () => {
    expect(begin(2)).toEqual({ step: 2, elapsed: 0, progress: 0, status: 'active' });
  });
});

describe('rings', () => {
  const m = mission({ kind: 'rings', course: 'c', count: 3, by: 'glide', text }, last);
  it('must be taken in order', () => {
    expect(play(m, { type: 'ring', index: 1 })).toEqual(begin());
    expect(play(m, { type: 'ring', index: 0 })).toMatchObject({ step: 0, progress: 1 });
    expect(play(m, ...[0, 1, 2].map((index): Signal => ({ type: 'ring', index })))).toMatchObject({ step: 1 });
    expect(play(m, { type: 'hit', amount: 9 })).toEqual(begin());
  });
});

describe('choice', () => {
  const m = mission({
    kind: 'choose',
    options: [
      { id: 'court', label: text },
      { id: 'harbour', label: text },
    ],
    text,
  });
  it('records the option and ends the mission', () => {
    expect(play(m, { type: 'choose', option: 'harbour' })).toMatchObject({ status: 'passed', choice: 'harbour' });
    expect(play(m, { type: 'choose', option: 'sell' })).toEqual(begin());
    expect(play(m, { type: 'use', place: 'harbour' })).toEqual(begin());
  });
});

describe('time and failure', () => {
  const m = mission({ kind: 'cool', limit: 10, text }, last);
  it('fails when the clock runs out, not before', () => {
    expect(play(m, { type: 'tick', dt: 9.9 }).status).toBe('active');
    expect(play(m, { type: 'tick', dt: 10 })).toMatchObject({ status: 'failed', reason: 'time', elapsed: 10 });
  });
  it('resets the clock for each step', () => {
    expect(play(m, { type: 'tick', dt: 8 }, { type: 'heat', level: 0 })).toMatchObject({ step: 1, elapsed: 0 });
  });
  it('reports the time left', () => {
    expect(remaining(m, play(m, { type: 'tick', dt: 4 }))).toBe(6);
    expect(remaining(m, { ...begin(), elapsed: 20 })).toBe(0);
    expect(remaining(m, { ...begin(), step: 1 })).toBeNull();
    expect(remaining(m, { ...begin(), step: 9 })).toBeNull();
  });
  it('keeps the reason it was given', () => {
    expect(play(m, { type: 'fail', reason: 'van' })).toMatchObject({ status: 'failed', reason: 'van' });
  });
  it('ignores everything once it is over', () => {
    const over = play(m, { type: 'fail', reason: 'van' });
    expect(advance(m, over, { type: 'heat', level: 0 })).toBe(over);
  });
  it('never moves backwards, whatever happens', async () => {
    const signal = fc.oneof(
      fc.record({ type: fc.constant('tick' as const), dt: fc.double({ min: 0, max: 3, noNaN: true }) }),
      fc.record({ type: fc.constant('heat' as const), level: fc.integer({ min: 0, max: 5 }) }),
      fc.record({ type: fc.constant('hit' as const), amount: fc.integer({ min: 0, max: 50 }) }),
    );
    await fc.assert(
      fc.property(fc.array(signal), (signals) => {
        let r = begin();
        for (const e of signals) {
          const n = advance(m, r, e);
          expect(n.step).toBeGreaterThanOrEqual(r.step);
          r = n;
        }
      }),
    );
  });
});
