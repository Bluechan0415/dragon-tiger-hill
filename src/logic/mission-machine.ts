import type { Gun } from './arms';

/** Data-driven missions: a mission is a list of steps, and this reducer is the only thing that advances them. */
/** A line in whatever language is selected when it is shown. */
export type Text = () => string;
export type Failure = 'time' | 'van' | 'early' | 'taken';
export type Mode = 'foot' | 'vehicle' | 'glide';
interface Base {
  text: Text;
  /** A gun, with ammunition, handed over when the step begins. */
  gives?: Gun;
  say?: string;
  limit?: number;
  storm?: number;
  minutes?: number;
}
/** Where one of a crew waits, when it matters. */
type Post = Readonly<Record<'x' | 'y' | 'z', number>>;
export type Step = Base &
  (
    | { kind: 'reach'; at: string; radius: number; by?: Mode }
    | { kind: 'enter'; vehicle: string }
    | { kind: 'chase'; health: number }
    | {
        kind: 'rings';
        course: string;
        count: number;
        by: Mode;
        /** Where men keep coming up, ever more of them, until you are off. */
        swarm?: { at: string; armed: readonly Gun[] };
      }
    | {
        kind: 'clear';
        at: string;
        count: number;
        radius: number;
        armed: readonly Gun[];
        boss?: boolean;
        posts?: readonly Post[];
        /** How much better than the usual man they shoot. */
        aim?: number;
      }
    | { kind: 'photo'; at: string }
    | { kind: 'use'; at: string; prompt: Text }
    | { kind: 'cool' }
    | { kind: 'choose'; options: readonly { id: string; label: Text }[] }
  );
export interface Mission {
  id: string;
  title: Text;
  reward: number;
  steps: readonly Step[];
  intro: string;
  outro: string;
}

export type Signal =
  | { type: 'tick'; dt: number }
  | { type: 'at'; place: string; by: Mode }
  | { type: 'entered'; vehicle: string }
  | { type: 'hit'; amount: number }
  | { type: 'felled'; left: number }
  | { type: 'ring'; index: number }
  | { type: 'photo'; place: string }
  | { type: 'use'; place: string }
  | { type: 'heat'; level: number }
  | { type: 'choose'; option: string }
  | { type: 'fail'; reason: Failure };

export interface Run {
  step: number;
  elapsed: number;
  progress: number;
  status: 'active' | 'passed' | 'failed';
  reason?: Failure;
  choice?: string;
}
export const begin = (step = 0): Run => ({ step, elapsed: 0, progress: 0, status: 'active' });

/**
 * Whether a step is a place to try again from. Steps that start on foot are; a chase, a drive or a timed run is not, so
 * losing one of those goes back to the step before it, where you found the vehicle.
 */
export const isCheckpoint = (s: Step): boolean =>
  s.kind === 'enter' ||
  s.kind === 'clear' ||
  s.kind === 'use' ||
  s.kind === 'photo' ||
  s.kind === 'cool' ||
  (s.kind === 'rings' && s.by === 'glide');

const passes = (s: Step, e: Signal): boolean => {
  if (s.kind === 'reach') return e.type === 'at' && e.place === s.at && (s.by === undefined || s.by === e.by);
  if (s.kind === 'enter') return e.type === 'entered' && (s.vehicle === 'any' || s.vehicle === e.vehicle);
  if (s.kind === 'photo') return e.type === 'photo' && e.place === s.at;
  if (s.kind === 'use') return e.type === 'use' && e.place === s.at;
  if (s.kind === 'cool') return e.type === 'heat' && e.level === 0;
  return s.kind === 'choose' && e.type === 'choose' && s.options.some((o) => o.id === e.option);
};
const next = (m: Mission, r: Run): Run => {
  const step = r.step + 1;
  return { ...r, step, elapsed: 0, progress: 0, status: step >= m.steps.length ? 'passed' : 'active' };
};

export function advance(m: Mission, r: Run, e: Signal): Run {
  if (r.status !== 'active') return r;
  const s = m.steps[r.step];
  if (e.type === 'fail') return { ...r, status: 'failed', reason: e.reason };
  if (e.type === 'tick') {
    const elapsed = r.elapsed + e.dt;
    return s.limit !== undefined && elapsed >= s.limit
      ? { ...r, elapsed, status: 'failed', reason: 'time' }
      : { ...r, elapsed };
  }
  if (s.kind === 'chase') {
    if (e.type !== 'hit') return r;
    const progress = r.progress + e.amount;
    return progress >= s.health ? next(m, r) : { ...r, progress };
  }
  if (s.kind === 'clear') {
    if (e.type !== 'felled') return r;
    return e.left <= 0 ? next(m, r) : { ...r, progress: s.count - e.left };
  }
  if (s.kind === 'rings') {
    if (e.type !== 'ring' || e.index !== r.progress) return r;
    return e.index + 1 >= s.count ? next(m, r) : { ...r, progress: e.index + 1 };
  }
  if (!passes(s, e)) return r;
  return e.type === 'choose' ? { ...next(m, r), choice: e.option } : next(m, r);
}
/** Seconds left on the clock, or null when the step is untimed. */
export const remaining = (m: Mission, r: Run): number | null => {
  const limit = m.steps.at(r.step)?.limit;
  return limit === undefined ? null : Math.max(0, limit - r.elapsed);
};
