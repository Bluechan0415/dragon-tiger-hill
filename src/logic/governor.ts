/**
 * Keeps the frame rate up on any machine. It watches how long frames really take, and whether the processor or the
 * graphics chip is the one that is late. One gives up distant detail, the other sharpness, a step at a time. A step that
 * turned out too expensive is remembered, so it is not tried again and again.
 */
interface Load {
  /** 0 is everything the chosen quality has to offer. Each step up draws less. */
  step: number;
  /** The best step worth trying. It rises when an attempt to go back proves too slow, and slowly falls again. */
  best: number;
  /** Seconds since the last change. */
  calm: number;
  /** Frames slower than this, in ms, are too slow. */
  late: number;
  /** Where the current run of steps down began. */
  from: { step: number; ms: number } | null;
}
/** Slower than this on average and something has to go. A 60 Hz screen shows 16.7 ms when nothing is late. */
const LATE = 1000 / 56;
const EASY: Load = { step: 0, best: 0, calm: 0, late: LATE, from: null };

/** Share of full resolution at each step, for when the graphics chip cannot keep up. The last turns 1080p into 720p. */
export const SHARP = [1, 0.95, 0.91, 0.87, 0.83, 0.78, 0.67] as const;
/** Share of the usual viewing distance that small things, people and cars keep, for when the processor cannot. */
export const REACH = [1, 0.85, 0.7, 0.55, 0.4] as const;

/** Seconds to wait before trying a better picture, and before forgetting that it once failed. */
const PATIENCE = 6;
const FORGET = 60;
/** Steps down without any gain before deciding that the picture is not what holds the frame rate back. The last step is tried once. */
const USELESS = 3;

function step(load: Load, ms: number, seconds: number, LAST: number): Load {
  const calm = load.calm + seconds;
  if (ms > load.late) {
    // compare with the last time a step helped, not with how bad things were at first
    const from = load.from && ms > load.from.ms * 0.93 ? load.from : { step: load.step, ms };
    // a 50 Hz screen or a power saver stays as slow however little is drawn, so give the picture back and accept it
    if (load.step - from.step >= USELESS || (load.step === LAST && from.step < LAST))
      return { step: from.step, best: 0, calm: 0, late: ms * 1.1, from: null };
    // failing right after a step up means that step is the one to stay away from
    const best = load.calm < PATIENCE ? Math.min(LAST, Math.max(load.best, load.step + 1)) : load.best;
    // far too slow is worth more than one step at once
    const next = Math.min(LAST, load.step + (ms > load.late * 1.7 ? 2 : 1));
    return { ...load, step: next, best, calm: 0, from };
  }
  if (calm > FORGET && load.best > 0) return { ...load, best: load.best - 1, calm: PATIENCE, from: null };
  if (calm > PATIENCE && load.step > load.best) return { ...load, step: load.step - 1, calm: 0, from: null };
  return { ...load, calm, late: calm > FORGET ? LATE : load.late };
}

export interface Balance {
  sharp: Load;
  reach: Load;
}
export const FRESH: Balance = { sharp: EASY, reach: EASY };
/**
 * @param ms average time per frame over the last window
 * @param busy how much of that the processor spent on the game
 * @param seconds how long the window was
 */
export function balance({ sharp, reach }: Balance, ms: number, busy: number, seconds: number): Balance {
  const [blurred, bare] = [SHARP.length - 1, REACH.length - 1];
  const late = ms > Math.max(sharp.late, reach.late);
  // while frames are late only the cause gives way, and the other one helps out when there is nothing left to give
  const processor = busy > ms * 0.6;
  const thin = !late || (processor ? reach.step < bare : sharp.step === blurred);
  // the last step down still has to show that it was worth it
  const blur = !late || (processor ? reach.step === bare : (sharp.from?.step ?? sharp.step) < blurred);
  return {
    sharp: blur ? step(sharp, ms, seconds, blurred) : sharp,
    reach: thin ? step(reach, ms, seconds, bare) : reach,
  };
}
