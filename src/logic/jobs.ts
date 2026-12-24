/** Side jobs: the rules of the delivery round, the time trial and the taxi fare, and the reducer for the one running. */
import { clamp } from './math';
import type { Mission } from './mission-machine';

export interface Job {
  /** Stops reached so far, out of `count`. */
  at: number;
  count: number;
  elapsed: number;
  /** Seconds allowed, or null when the job only counts them. */
  limit: number | null;
  crashes: number;
  /** Seconds until another knock counts as a crash of its own. */
  dazed: number;
  status: 'active' | 'done' | 'late';
}
export type Knock = { type: 'tick'; dt: number } | { type: 'arrive' } | { type: 'crash' };

export const take = (count: number, limit: number | null = null): Job => ({
  at: 0,
  count,
  elapsed: 0,
  limit,
  crashes: 0,
  dazed: 0,
  status: 'active',
});

export function work(job: Job, e: Knock): Job {
  if (job.status !== 'active') return job;
  if (e.type === 'tick') {
    const elapsed = job.elapsed + e.dt;
    const status = job.limit !== null && elapsed >= job.limit ? 'late' : 'active';
    return { ...job, elapsed, dazed: Math.max(0, job.dazed - e.dt), status };
  }
  if (e.type === 'crash') return job.dazed > 0 ? job : { ...job, crashes: job.crashes + 1, dazed: 1.5 };
  const at = job.at + 1;
  return { ...job, at, status: at >= job.count ? 'done' : 'active' };
}

/**
 * Whether the story has its hands full: a clock, a chase, a fight or the last choice, or a vehicle to get into that
 * starts one of those.
 */
export function busy(mission: Mission | null, step: number): boolean {
  const [now, then] = [mission?.steps.at(step), mission?.steps.at(step + 1)];
  const hot = (s: typeof now) =>
    s !== undefined && (s.limit !== undefined || s.kind === 'chase' || s.kind === 'clear' || s.kind === 'choose');
  return hot(now) || (now?.kind === 'enter' && hot(then));
}

/** A little luck: five parts in a hundred either way, for a roll from 0 to 1. */
const lucky = (sum: number, roll: number) => sum * (0.95 + roll * 0.1);

/** Seconds for a delivery round of this many metres by road. */
export const deliveryClock = (metres: number) => Math.ceil(75 + metres / 9);
export function deliveryPay(metres: number, crashes: number, roll: number): number {
  const fee = clamp(250 + metres * 0.25, 300, 600);
  const tip = Math.max(0, 100 - 25 * crashes);
  return Math.round(clamp(lucky(fee + tip, roll), 300, 700));
}

export type Medal = 0 | 1 | 2 | 3;
/** The times to beat for bronze, silver and gold over a course of this many metres. */
export const medalTimes = (metres: number) =>
  [Math.ceil(metres / 10 + 16), Math.ceil(metres / 13 + 10), Math.ceil(metres / 16 + 8)] as const;
export function medal(seconds: number, metres: number): Medal {
  const [bronze, silver, gold] = medalTimes(metres);
  if (seconds <= gold) return 3;
  if (seconds <= silver) return 2;
  return seconds <= bronze ? 1 : 0;
}
/** A better medal than any before pays its prize; any other medal run pays 100. */
export function racePay(got: Medal, had: Medal, roll: number): number {
  if (got === 0) return 0;
  return Math.round(lucky(got > had ? [0, 200, 400, 800][got] : 100, roll));
}

/** The meter: distance, and time up to a fair ride. Every fright takes a fifth off, down to under a third. */
export function farePay(metres: number, seconds: number, crashes: number, roll: number): number {
  const meter = 60 + metres * 0.4 + Math.min(seconds, metres / 10 + 15) * 0.8;
  return Math.round(lucky(meter * Math.max(0.3, 1 - crashes * 0.2), roll));
}
