import { describe, expect, it } from 'vitest';

import { attend, pass, recess } from '../../src/logic/wat';

const now = { level: 3, free: true, idle: false, away: 200, near: null, wait: 600, alone: 0 };
const calm = { ...now, level: 0, idle: true };

describe('Max Chung', () => {
  it('comes out at the No. 8 signal, out of your sight, when the story leaves room for him', () => {
    expect(attend('due', now)).toBe('here');
    expect(attend('due', { ...now, level: 2 })).toBe('due');
    expect(attend('due', { ...now, free: false })).toBe('due');
    expect(attend('due', { ...now, away: 60 })).toBe('due');
  });
  it('speaks once when you come close, and stays when the signal drops', () => {
    expect(attend('here', { ...now, near: 60 })).toBe('here');
    expect(attend('here', { ...now, near: 20 })).toBe('met');
    expect(attend('met', { ...now, near: 80, level: 0 })).toBe('met');
  });
  it('is gone once beaten, until the next storm', () => {
    expect(attend('met', now)).toBe('gone');
    expect(attend('gone', now)).toBe('gone');
    expect(attend('gone', { ...now, level: 0 })).toBe('due');
  });
  it('also comes without a storm once the wait is over, unless something is going on or you would see it', () => {
    expect(attend('due', calm)).toBe('due');
    expect(attend('due', { ...calm, wait: 0 })).toBe('here');
    expect(attend('due', { ...calm, wait: -90, idle: false })).toBe('due');
    expect(attend('due', { ...calm, wait: 0, away: 60 })).toBe('due');
  });
  it('leaves once you have been far away for five minutes', () => {
    expect(attend('here', { ...calm, near: 400, alone: 300 })).toBe('here');
    expect(attend('here', { ...calm, near: 400, alone: 301 })).toBe('gone');
    expect(attend('met', { ...calm, near: 400, alone: 301 })).toBe('gone');
  });
});

describe('the wait for Max Chung', () => {
  const clock = { wait: 100, alone: 20 };
  const roaming = { out: false, over: true, level: 0, far: Infinity };
  it('is 8 to 15 minutes', () => {
    expect([recess(0), recess(1)]).toEqual([480, 900]);
  });
  it('runs while he is away, whatever else you do, and only once the story is over', () => {
    expect(pass(clock, 2, roaming, 0)).toEqual({ wait: 98, alone: 0 });
    expect(pass(clock, 2, { ...roaming, level: 2 }, 0).wait).toBe(98);
    expect(pass(clock, 2, { ...roaming, over: false }, 0).wait).toBe(480);
  });
  it('starts again when he has come, whether you beat him or he left', () => {
    const out = pass({ wait: 0, alone: 0 }, 2, { ...roaming, out: true, far: 50 }, 0.5);
    expect(out).toEqual({ wait: 690, alone: 0 });
    expect(pass(out, 2, roaming, 0.9).wait).toBe(688);
  });
  it('counts how long you stay far away, but not in a storm or during the story', () => {
    const away = { out: true, over: true, level: 0, far: 201 };
    expect(pass(clock, 2, away, 0).alone).toBe(22);
    expect(pass(clock, 2, { ...away, far: 200 }, 0).alone).toBe(0);
    expect(pass(clock, 2, { ...away, level: 3 }, 0).alone).toBe(0);
    expect(pass(clock, 2, { ...away, over: false }, 0).alone).toBe(0);
  });
});
