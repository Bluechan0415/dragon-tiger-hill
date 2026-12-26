/**
 * When Max Chung holds class: once in every storm that reaches the No. 8 signal, and now and then once the story is over. No
 * rendering.
 */
export const STAGES = ['due', 'here', 'met', 'gone'] as const;
export type Stage = (typeof STAGES)[number];
/** Where he turns up without a storm, by the names of the story's targets. In a storm it is always the first. */
export const PLACES = ['pier', 'forecourt', 'battery'] as const;

/** Notches of the signal from which he comes out, which is No. 8. */
const STORMY = 3;
/** Metres from the place at which you do not see him arrive. */
const UNSEEN = 90;
/** Metres at which he has something to say to you. */
const EARSHOT = 28;
/** Metres from him that count as having gone away, and the seconds of that after which he leaves. */
const FAR = 200;
const PATIENCE = 300;

export const stormy = (level: number) => level >= STORMY;
/** Seconds of play between two visits without a storm, 8 to 15 minutes for a chance from 0 to 1. */
export const recess = (chance: number) => (8 + chance * 7) * 60;

export interface Clock {
  /** Seconds until he may come without a storm. */
  wait: number;
  /** Seconds you have kept far away from him. */
  alone: number;
}
/** Lets time pass. The wait starts once he has gone, or once the story is over. */
export function pass(
  clock: Clock,
  dt: number,
  now: { out: boolean; over: boolean; level: number; far: number },
  chance: number,
): Clock {
  const left = now.out && now.over && now.level === 0 && now.far > FAR;
  return {
    wait: now.out || !now.over ? recess(chance) : clock.wait - dt,
    alone: left ? clock.alone + dt : 0,
  };
}

export function attend(
  stage: Stage,
  now: Clock & {
    level: number;
    /** Whether you know of him yet and the story has no fight or clock running. */
    free: boolean;
    /** Whether the story is over and nothing else is going on either. */
    idle: boolean;
    /** Metres from you to the place he would come to. */
    away: number;
    /** Metres from him to you on foot, or null once he is beaten or no longer there. */
    near: number | null;
  },
): Stage {
  if (stage === 'gone') return now.level === 0 ? 'due' : 'gone';
  if (stage === 'due')
    return ((stormy(now.level) && now.free) || (now.idle && now.wait <= 0)) && now.away > UNSEEN ? 'here' : 'due';
  if (now.near === null || now.alone > PATIENCE) return 'gone';
  return now.near < EARSHOT ? 'met' : stage;
}
