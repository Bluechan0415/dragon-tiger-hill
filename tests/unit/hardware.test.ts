import { describe, expect, it } from 'vitest';

import { guessTier } from '../../src/logic/hardware';

const angle = (name: string) => `ANGLE (${name} Direct3D11 vs_5_0 ps_5_0, D3D11)`;

describe('guessing the tier', () => {
  it.each([
    ['AMD, AMD Radeon(TM) 890M Graphics (0x0000150E)', 'medium'],
    ['Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49)', 'medium'],
    ['Intel, Intel(R) UHD Graphics 620 (0x00005917)', 'medium'],
    ['Intel, Intel(R) Arc(TM) Graphics (0x00007D55)', 'medium'],
    ['Intel, Intel(R) Arc(TM) A770 Graphics (0x000056A0)', 'high'],
    ['NVIDIA, NVIDIA GeForce RTX 4060 (0x00002882)', 'high'],
    ['AMD, AMD Radeon RX 7800 XT (0x0000747E)', 'high'],
    ['Microsoft, Microsoft Basic Render Driver (0x0000008C)', 'low'],
  ])('%s is %s', (name, tier) => {
    expect(guessTier(angle(name), 8, false)).toBe(tier);
  });
  it('knows a big Apple chip from a small one', () => {
    expect(guessTier('ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Max, Unspecified Version)', 14, false)).toBe('high');
    expect(guessTier('ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 8, false)).toBe('medium');
  });
  it('goes by cores when the chip has no name', () => {
    expect(guessTier('', 2, false)).toBe('low');
    expect(guessTier('', 16, false)).toBe('medium');
    expect(guessTier('Adreno (TM) 740', 8, true)).toBe('medium');
    expect(guessTier('Mali-G52', 4, true)).toBe('low');
  });
  it('never picks more than low without a graphics chip', () => {
    expect(guessTier('SwiftShader Device', 32, true)).toBe('low');
  });
});
