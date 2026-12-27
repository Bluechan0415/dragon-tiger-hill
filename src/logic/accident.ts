/** 碰瓷: somebody throws themself down in front of your vehicle and wants paying for it. No rendering. */

/** What it costs to have them get up. */
export const COMPENSATION = 100;
/** Seconds of driving between one and the next, at the least. */
const REST = 180;
/** Once rested, the chance in a second spent at a junction. */
const CHANCE = 0.06;
/** Metres between you and them that count as having driven off, and the seconds of it before they tell the police. */
const GONE = 14;
const CALL = 6;
/** Seconds they will lie there with you still about, and how many of them a blast of the horn is worth. */
const PATIENCE = 30;
const EARFUL = 8;

export interface Moment {
  /** Seconds of driving since the last one. */
  rested: number;
  speed: number;
  junction: boolean;
  /** The notch of the typhoon signal, 0 to 5. */
  level: number;
  /** A chase, a race or anything else that will not wait. */
  busy: boolean;
}
/** Whether somebody steps out now. `dice` is a chance from 0 to 1. */
export function due({ rested, speed, junction, level, busy }: Moment, dt: number, dice: number): boolean {
  // notch 3 is signal 8, when nobody is out looking for business
  return !busy && junction && level < 3 && rested >= REST && speed > 2 && speed < 9 && dice < dt * CHANCE;
}

export interface Claim {
  patience: number;
  away: number;
}
export const CLAIM: Claim = { patience: PATIENCE, away: 0 };
/** How it goes on while they lie there: they give up, or they report you, or neither yet. */
export function waited(
  c: Claim,
  dt: number,
  horn: boolean,
  distance: number,
): { claim: Claim; end?: 'quit' | 'reported' } {
  const claim = { patience: c.patience - dt - (horn ? EARFUL : 0), away: distance > GONE ? c.away + dt : 0 };
  if (claim.away >= CALL) return { claim, end: 'reported' };
  return claim.patience <= 0 && !claim.away ? { claim, end: 'quit' } : { claim };
}
