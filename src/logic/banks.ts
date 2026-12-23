/** Decides where a hillside road gets a retaining wall and where it gets a railing, in runs long enough to look built. */
export type Bank = { kind: 'wall' | 'rail'; height: number } | null;

/** Samples shorter than this are left as bare hillside. */
const SHORTEST = 6;
/** Breaks up to this long are bridged when the same thing stands on both sides. */
const BRIDGE = 6;
const RAIL = 1.05;

type Kind = 'wall' | 'rail' | 'none' | 'blocked';
interface Run {
  kind: Kind;
  from: number;
  to: number;
}
function runs(kinds: readonly Kind[]): Run[] {
  const out: Run[] = [];
  for (const [i, kind] of kinds.entries()) {
    const last = out.at(-1);
    if (last?.kind === kind) last.to = i;
    else out.push({ kind, from: i, to: i });
  }
  return out;
}

/**
 * @param rise height of the natural hillside above the road at each sample, or null where nothing may be built
 * @returns what stands at each sample. Walls slope down to nothing much at both ends, as real ones do.
 */
export function banks(rise: readonly (number | null)[]): Bank[] {
  const smooth = rise.map((h, i) => {
    if (h === null) return null;
    const near = rise.slice(Math.max(0, i - 2), i + 3).filter((v) => v !== null);
    return near.reduce((sum, v) => sum + v, 0) / near.length;
  });
  const kinds = smooth.map((h): Kind => (h === null ? 'blocked' : h > 1.3 ? 'wall' : h < -1.2 ? 'rail' : 'none'));
  const first = runs(kinds);
  for (const [q, { kind, from, to }] of first.entries()) {
    const [before, after] = [first[q - 1]?.kind, first[q + 1]?.kind];
    if (kind === 'none' && to - from < BRIDGE && before === after && before) kinds.fill(before, from, to + 1);
  }
  const out: Bank[] = rise.map(() => null);
  for (const { kind, from, to } of runs(kinds)) {
    if (kind === 'none' || kind === 'blocked' || to - from + 1 < SHORTEST) continue;
    for (let i = from; i <= to; i++) {
      const full = Math.max(0.6, smooth[i] ?? 0) + 0.75;
      const end = Math.min(i - from, to - i);
      out[i] = { kind, height: kind === 'rail' ? RAIL : Math.min(full, 0.5 + end * 1.3) };
    }
  }
  return out;
}
