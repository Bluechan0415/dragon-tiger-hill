/** Guns as data and arithmetic: magazines, reloading, rate of fire, spread and damage. No rendering, no physics. */
import { clamp } from './math';

export const GUNS = {
  pistol: { damage: 34, pellets: 1, interval: 0.2, magazine: 12, reload: 1.35, spread: 0.012, range: 90, auto: false },
  smg: { damage: 16, pellets: 1, interval: 0.085, magazine: 30, reload: 1.8, spread: 0.03, range: 70, auto: true },
  shotgun: { damage: 17, pellets: 8, interval: 0.8, magazine: 6, reload: 2.2, spread: 0.06, range: 34, auto: false },
  rifle: { damage: 30, pellets: 1, interval: 0.12, magazine: 24, reload: 2, spread: 0.014, range: 130, auto: true },
} as const;
export type Gun = keyof typeof GUNS;
export const ORDER = ['pistol', 'smg', 'shotgun', 'rifle'] as const satisfies readonly Gun[];
/** Rounds you can carry outside the magazine. */
const POCKETS: Record<Gun, number> = { pistol: 96, smg: 180, shotgun: 36, rifle: 144 };

export interface Arms {
  held: Gun | null;
  /** Rounds in each magazine. A gun you do not own is absent. */
  loaded: Partial<Record<Gun, number>>;
  spare: Partial<Record<Gun, number>>;
  /** Seconds until the gun can fire again. */
  wait: number;
  /** Seconds of reloading left, or 0. */
  reloading: number;
  /** Grows with every shot and settles again: 0 is steady. */
  kick: number;
}
export const UNARMED: Arms = { held: null, loaded: {}, spare: {}, wait: 0, reloading: 0, kick: 0 };

/** Picks a gun up, or just its ammunition if you already have one. */
export function take(a: Arms, gun: Gun, rounds: number): Arms {
  const { magazine } = GUNS[gun];
  const owned = a.loaded[gun] !== undefined;
  const intoGun = owned ? 0 : Math.min(magazine, rounds);
  return {
    ...a,
    held: a.held ?? gun,
    loaded: { ...a.loaded, [gun]: a.loaded[gun] ?? intoGun },
    spare: { ...a.spare, [gun]: Math.min(POCKETS[gun], (a.spare[gun] ?? 0) + rounds - intoGun) },
  };
}
/** Puts away what you hold and draws the next thing: each gun in turn, then empty hands. */
export function swap(a: Arms): Arms {
  const own: (Gun | null)[] = [...ORDER.filter((g) => a.loaded[g] !== undefined), null];
  return { ...a, held: own[(own.indexOf(a.held) + 1) % own.length], reloading: 0, wait: 0.25 };
}
export function reload(a: Arms): Arms {
  const { held } = a;
  if (!held || a.reloading > 0) return a;
  const { magazine, reload: seconds } = GUNS[held];
  if ((a.loaded[held] ?? 0) >= magazine || (a.spare[held] ?? 0) <= 0) return a;
  return { ...a, reloading: seconds };
}
/** Lets time pass, finishing a reload if it is due. */
export function settle(a: Arms, dt: number): Arms {
  const next = { ...a, wait: Math.max(0, a.wait - dt), kick: Math.max(0, a.kick - dt * 2.6) };
  if (a.reloading <= 0 || !a.held) return next;
  const reloading = Math.max(0, a.reloading - dt);
  if (reloading > 0) return { ...next, reloading };
  const have = a.loaded[a.held] ?? 0;
  const load = Math.min(GUNS[a.held].magazine - have, a.spare[a.held] ?? 0);
  return {
    ...next,
    reloading: 0,
    loaded: { ...a.loaded, [a.held]: have + load },
    spare: { ...a.spare, [a.held]: (a.spare[a.held] ?? 0) - load },
  };
}
export type Trigger = 'fire' | 'empty' | 'wait';
/** Pulls the trigger. `fresh` is false while it is being held down. */
export function pull(a: Arms, fresh: boolean): { arms: Arms; result: Trigger } {
  const { held } = a;
  if (!held || a.wait > 0 || a.reloading > 0 || (!fresh && !GUNS[held].auto)) return { arms: a, result: 'wait' };
  const have = a.loaded[held] ?? 0;
  if (have <= 0) return { arms: { ...a, wait: 0.25 }, result: 'empty' };
  return {
    arms: {
      ...a,
      wait: GUNS[held].interval,
      loaded: { ...a.loaded, [held]: have - 1 },
      kick: clamp(a.kick + (GUNS[held].auto ? 0.16 : 0.3)),
    },
    result: 'fire',
  };
}
/** Half-angle of the cone a shot may land in, in radians. */
export function spread(gun: Gun, how: { aiming: boolean; speed: number; kick: number }): number {
  return GUNS[gun].spread * (how.aiming ? 0.55 : 1.5) * (1 + how.speed * 0.16) * (1 + how.kick * 1.4);
}
/** What a hit does, falling away over the last half of the gun's reach. Headshots count for more than double. */
export function damage(gun: Gun, distance: number, head: boolean): number {
  const { damage: full, range } = GUNS[gun];
  const fade = clamp((distance - range * 0.5) / (range * 0.5));
  return full * (1 - fade * 0.7) * (head ? 2.4 : 1);
}
/** Chance that a gunman's shot finds you. Moving, distance and having only just seen you all spoil the aim. */
export function threat(how: { distance: number; speed: number; seconds: number; skill: number }): number {
  const near = clamp(1.05 - how.distance / 46);
  const still = 1 / (1 + how.speed * 0.17);
  return clamp(near * still * clamp(how.seconds / 1.6) * how.skill, 0, 0.85);
}

export interface Capsule {
  x: number;
  y: number;
  z: number;
  height: number;
  radius: number;
}
interface Line {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
}
/** Where a shot meets someone standing up, or null for a miss. The top seventh of a person is the head. */
export function strike(l: Line, c: Capsule, reach: number): { distance: number; head: boolean } | null {
  // closest approach to the vertical axis, then a check on the height at which the shot goes through
  const flat = l.dx * l.dx + l.dz * l.dz;
  if (flat < 1e-9) return null;
  const [ox, oz] = [c.x - l.x, c.z - l.z];
  const along = (ox * l.dx + oz * l.dz) / flat;
  const miss = Math.hypot(ox - l.dx * along, oz - l.dz * along);
  if (along < 0 || miss > c.radius) return null;
  const distance = along - Math.sqrt((c.radius * c.radius - miss * miss) / flat);
  const y = l.y + l.dy * along;
  if (distance > reach || y < c.y || y > c.y + c.height) return null;
  return { distance: Math.max(0, distance), head: y > c.y + c.height * 0.86 };
}
