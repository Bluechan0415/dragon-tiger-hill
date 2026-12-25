import { describe, expect, it } from 'vitest';

import { attend } from '../../src/logic/wat';

const now = { level: 3, free: true, away: 200, near: null };

describe('AP Wat', () => {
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
});
