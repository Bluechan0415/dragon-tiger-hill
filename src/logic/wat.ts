/** When AP Wat holds class: once in every storm that reaches the No. 8 signal. No rendering. */
export const STAGES = ['due', 'here', 'met', 'gone'] as const;
export type Stage = (typeof STAGES)[number];

/** Notches of the signal from which he comes out, which is No. 8. */
const STORMY = 3;
/** Metres from the pier at which you do not see him arrive. */
const UNSEEN = 90;
/** Metres at which he has something to say to you. */
const EARSHOT = 28;

export function attend(
  stage: Stage,
  now: {
    level: number;
    /** Whether you know of him yet and the story has no fight or clock running. */
    free: boolean;
    /** Metres from you to the pier. */
    away: number;
    /** Metres from him to you on foot, or null once he is beaten or no longer there. */
    near: number | null;
  },
): Stage {
  if (stage === 'gone') return now.level === 0 ? 'due' : 'gone';
  if (stage === 'due') return now.level >= STORMY && now.free && now.away > UNSEEN ? 'here' : 'due';
  if (now.near === null) return 'gone';
  return now.near < EARSHOT ? 'met' : stage;
}
