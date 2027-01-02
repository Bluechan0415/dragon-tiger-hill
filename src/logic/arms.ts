/** Weapons as data and arithmetic: magazines, reloading, rate of fire, spread and damage. No rendering, no physics. */
import { clamp } from './math';

const thrown = {
  damage: 0,
  pellets: 0,
  interval: 1,
  magazine: 1,
  reload: 0.6,
  spread: 0,
  range: 30,
  auto: false,
  bloom: 0,
  climb: 0,
} as const;

// `bloom` is how much each shot unsettles the aim, and `climb` how far, in radians, it throws the view up.
export const GUNS = {
  pistol: {
    damage: 34,
    pellets: 1,
    interval: 0.2,
    magazine: 12,
    reload: 1.35,
    spread: 0.015,
    range: 90,
    auto: false,
    bloom: 0.3,
    climb: 0.017,
  },
  tec9: {
    damage: 25,
    pellets: 1,
    interval: 60 / 500,
    magazine: 18,
    reload: 2,
    spread: 0.03,
    range: 90,
    auto: false,
    bloom: 0.3,
    climb: 0.017,
  },
  // CS2 Desert Eagle: pinpoint when still, heavy penalty while moving or spamming
  deagle: {
    damage: 53,
    pellets: 1,
    interval: 60 / 267,
    magazine: 7,
    reload: 2.2,
    spread: 0.0042,
    range: 110,
    auto: false,
    bloom: 0.45,
    climb: 0.048,
  },
  smg: {
    damage: 16,
    pellets: 1,
    interval: 0.085,
    magazine: 30,
    reload: 1.8,
    spread: 0.03,
    range: 70,
    auto: true,
    bloom: 0.32,
    climb: 0.0085,
  },
  shotgun: {
    damage: 17,
    pellets: 8,
    interval: 0.7,
    magazine: 6,
    reload: 2.2,
    spread: 0.06,
    range: 44,
    auto: false,
    bloom: 0.5,
    climb: 0.054,
  },
  rifle: {
    damage: 30,
    pellets: 1,
    interval: 0.12,
    magazine: 24,
    reload: 2,
    spread: 0.014,
    range: 130,
    auto: true,
    bloom: 0.4,
    climb: 0.0133,
  },
  // bolt action: one heavy shot, then the bolt
  sniper: {
    damage: 160,
    pellets: 1,
    interval: 1.5,
    magazine: 5,
    reload: 3,
    spread: 0.001,
    range: 260,
    auto: false,
    bloom: 0.6,
    climb: 0.06,
  },
  // CS2 AWP | Gungnir skin: identical stats to the standard sniper rifle
  gungnir: {
    damage: 160,
    pellets: 1,
    interval: 1.5,
    magazine: 5,
    reload: 3,
    spread: 0.001,
    range: 260,
    auto: false,
    bloom: 0.6,
    climb: 0.06,
  },
  // recoilless rocket launcher: one flat-flying warhead per tube
  rpg: {
    damage: 0,
    pellets: 0,
    interval: 1.2,
    magazine: 1,
    reload: 2.6,
    spread: 0.002,
    range: 95,
    auto: false,
    bloom: 0.5,
    climb: 0.045,
  },
  // CS2 M9 Bayonet | Ruby: melee knife, no ammunition
  ruby: {
    damage: 55,
    pellets: 0,
    interval: 0.42,
    magazine: 0,
    reload: 0,
    spread: 0,
    range: 2.8,
    auto: false,
    bloom: 0,
    climb: 0,
  },
  grenade: thrown,
  smoke: thrown,
  flashbang: thrown,
  claypot: thrown,
} as const;
export type Gun = keyof typeof GUNS;
export const ORDER = [
  'pistol',
  'tec9',
  'deagle',
  'smg',
  'shotgun',
  'rifle',
  'sniper',
  'rpg',
  'gungnir',
  'grenade',
  'ruby',
] as const satisfies readonly Gun[];
/** These canisters have dedicated throw buttons and stay out of the weapon cycle. */
export const CANISTERS = ['smoke', 'flashbang', 'claypot'] as const satisfies readonly Gun[];
export const CARRIED = [...ORDER, ...CANISTERS] as const;
export const THROWABLES = ['grenade', ...CANISTERS] as const;
export type Throwable = (typeof THROWABLES)[number];
export const isThrowable = (gun: Gun): gun is Throwable => THROWABLES.some((kind) => gun === kind);
/** Kit's umbrella, folded. It is always there, needs no rounds and so is no gun. */
export type Held = Gun | 'umbrella';
/** Close-range weapons that never shoot, reload or run out of ammunition. */
export const isMelee = (gun: Held | null): gun is 'umbrella' | 'ruby' => gun === 'umbrella' || gun === 'ruby';
/** Both sniper rifles share scoping and anti-vehicle behaviour. */
export const isSniper = (gun: Held | null): gun is 'sniper' | 'gungnir' => gun === 'sniper' || gun === 'gungnir';
/** Sidearms share pistol rounds; the AWP | Gungnir shares sniper rounds. */
export const ammoFor = (gun: Gun) =>
  gun === 'tec9' || gun === 'deagle' ? 'pistol' : gun === 'gungnir' ? 'sniper' : gun;
export type Ammo = ReturnType<typeof ammoFor>;
/** Rounds you can carry outside the magazine. */
const POCKETS: Record<Ammo, number> = {
  pistol: 96,
  smg: 180,
  shotgun: 36,
  rifle: 144,
  sniper: 30,
  rpg: 4,
  ruby: 0,
  grenade: 8,
  smoke: 8,
  flashbang: 8,
  claypot: 8,
};

export interface Arms {
  held: Held | null;
  /** Rounds in each magazine. A gun you do not own is absent, and so is the umbrella. */
  loaded: Partial<Record<Held, number>>;
  spare: Partial<Record<Ammo, number>>;
  /** Seconds until the gun can fire again. */
  wait: number;
  /** Seconds of reloading left, or 0. */
  reloading: number;
  /** Grows with every shot and settles again: 0 is steady. */
  kick: number;
}
export const UNARMED: Arms = { held: null, loaded: {}, spare: {}, wait: 0, reloading: 0, kick: 0 };

/** How many more rounds of a kind the pockets will take. */
export const room = (a: Arms, gun: Gun) => POCKETS[ammoFor(gun)] - (a.spare[ammoFor(gun)] ?? 0);
/** Rounds available to a gun you own, including its magazine. */
export const rounds = (a: Arms, gun: Held) =>
  isMelee(gun) || a.loaded[gun] === undefined ? 0 : a.loaded[gun] + (a.spare[ammoFor(gun)] ?? 0);
/** Leaves every gun you own with at least one magazine of rounds, in it or in the pockets. */
export function topUp(a: Arms): Arms {
  const spare = { ...a.spare };
  for (const gun of ORDER) {
    if (isThrowable(gun) || isMelee(gun) || a.loaded[gun] === undefined) continue;
    const ammo = ammoFor(gun);
    spare[ammo] = Math.max(spare[ammo] ?? 0, GUNS[gun].magazine - a.loaded[gun]);
  }
  return { ...a, spare };
}
/** Picks a gun up, or just its ammunition if you already have one. */
export function take(a: Arms, gun: Gun, count: number): Arms {
  if (isMelee(gun)) {
    const spent = a.held === null || (isMelee(a.held) ? dry(a) : rounds(a, a.held) === 0);
    return { ...a, held: spent ? gun : a.held, loaded: { ...a.loaded, [gun]: 0 } };
  }
  const { magazine } = GUNS[gun];
  const ammo = ammoFor(gun);
  const throwable = isThrowable(gun);
  const owned = throwable ? !!a.loaded[gun] : a.loaded[gun] !== undefined;
  const intoGun = owned ? 0 : Math.min(magazine, count);
  // rounds for another gun bring it out when the one in your hand is empty, but never a throwable
  const spent = isMelee(a.held) ? dry(a) : a.held !== null && rounds(a, a.held) === 0;
  return {
    ...a,
    held: throwable ? a.held : spent ? gun : (a.held ?? gun),
    loaded: { ...a.loaded, [gun]: (a.loaded[gun] ?? 0) + intoGun },
    spare: { ...a.spare, [ammo]: Math.min(POCKETS[ammo], (a.spare[ammo] ?? 0) + count - intoGun) },
  };
}
/** Adds loose rounds directly to the spare pocket without granting a gun. */
export function resupply(a: Arms, gun: Gun, count: number): Arms {
  const ammo = ammoFor(gun);
  return { ...a, spare: { ...a.spare, [ammo]: Math.min(POCKETS[ammo], (a.spare[ammo] ?? 0) + count) } };
}
/** Puts away what you hold and draws the next thing: each gun in turn, the umbrella, then empty hands. */
export function swap(a: Arms): Arms {
  const own: (Held | null)[] = [...ORDER.filter((g) => a.loaded[g] !== undefined), 'umbrella', null];
  // and what the last shot still has to wait, or putting a gun away and back would work its bolt
  return { ...a, held: own[(own.indexOf(a.held) + 1) % own.length], reloading: 0, wait: Math.max(a.wait, 0.25) };
}
export function reload(a: Arms): Arms {
  const { held } = a;
  if (!held || isMelee(held) || a.reloading > 0) return a;
  const { magazine, reload: seconds } = GUNS[held];
  if ((a.loaded[held] ?? 0) >= magazine || (a.spare[ammoFor(held)] ?? 0) <= 0) return a;
  return { ...a, reloading: seconds };
}
/** Lets time pass, finishing a reload if it is due. */
export function settle(a: Arms, dt: number): Arms {
  const decay = a.held === 'deagle' ? 1.25 : 2.6;
  const next = { ...a, wait: Math.max(0, a.wait - dt), kick: Math.max(0, a.kick - dt * decay) };
  if (a.reloading <= 0 || !a.held || isMelee(a.held)) return next;
  const reloading = Math.max(0, a.reloading - dt);
  if (reloading > 0) return { ...next, reloading };
  const have = a.loaded[a.held] ?? 0;
  const ammo = ammoFor(a.held);
  const spare = a.spare[ammo] ?? 0;
  const load = Math.min(GUNS[a.held].magazine - have, spare);
  return {
    ...next,
    reloading: 0,
    loaded: { ...a.loaded, [a.held]: have + load },
    spare: { ...a.spare, [ammo]: spare - load },
  };
}
export type Trigger = 'fire' | 'empty' | 'wait';
/** Pulls the trigger. `fresh` is false while it is being held down. */
export function pull(a: Arms, fresh: boolean): { arms: Arms; result: Trigger } {
  const { held } = a;
  if (!held || isMelee(held) || a.wait > 0 || a.reloading > 0 || (!fresh && !GUNS[held].auto))
    return { arms: a, result: 'wait' };
  const have = a.loaded[held] ?? 0;
  if (have <= 0) return { arms: { ...a, wait: 0.25 }, result: 'empty' };
  return {
    arms: {
      ...a,
      wait: GUNS[held].interval,
      loaded: { ...a.loaded, [held]: have - 1 },
      kick: clamp(a.kick + GUNS[held].bloom),
    },
    result: 'fire',
  };
}
/** How wide a gun sprays when aimed and from the hip, and how much wider for every metre a second you move. */
const USUAL: { aimed: number; hip: number; moving: number; spam?: number } = { aimed: 0.4, hip: 1.2, moving: 0.1 };
const HANDLING: Partial<Record<Gun, typeof USUAL>> = {
  // CS2 Desert Eagle: accurate when standing still, wild when moving or spamming
  deagle: { aimed: 0.5, hip: 1, moving: 2.8, spam: 16 },
  // made for spraying on the run, and less for a careful shot
  smg: { aimed: 0.46, hip: 1.1, moving: 0.07 },
  // close in there is no time to aim, and that is where it belongs
  shotgun: { aimed: 0.4, hip: 0.75, moving: 0.07 },
  rifle: { ...USUAL, aimed: 0.34 },
  sniper: { ...USUAL, hip: 60 },
  gungnir: { ...USUAL, hip: 60 },
  rpg: { aimed: 0.2, hip: 1, moving: 0.08 },
};
/** Half-angle of the cone a shot may land in, in radians. */
export function spread(gun: Gun, how: { aiming: boolean; speed: number; kick: number }): number {
  const { spread: base, auto } = GUNS[gun];
  const { aimed, hip, moving, spam } = HANDLING[gun] ?? USUAL;
  // automatic fire wanders far off when the trigger is held, so short bursts pay
  return base * (how.aiming ? aimed : hip) * (1 + how.speed * moving) * (1 + how.kick * (spam ?? (auto ? 3.5 : 1.4)));
}
/** How far the view jumps after a shot, in radians: up, and to one side by `chance` from -1 to 1. */
export function recoil(gun: Gun, how: { aiming: boolean; kick: number }, chance: number) {
  const up = GUNS[gun].climb * (how.aiming ? 0.6 : 1) * (1 + how.kick);
  return { up, side: up * 0.6 * chance };
}
/** How much harder you are on vehicles, with guns, blasts, fire and bumpers, than anybody else. */
export const WRECKER = 1.25;
/** What a hit does, falling away over the last half of the gun's reach. A bullet in the head is always the end. */
export function damage(gun: Gun, distance: number, head: boolean): number {
  if (head) return Infinity;
  const { damage: full, range } = GUNS[gun];
  const fade = clamp((distance - range * 0.5) / (range * 0.5));
  return full * (1 - fade * 0.7);
}
/**
 * What one shot from anybody but the player does to somebody who can fight back. Far less than the player's own, so that
 * a gunfight lasts long enough to join it or run from it.
 */
export const GRAZE: Record<Gun, number> = {
  pistol: 9,
  tec9: 3,
  deagle: 18,
  smg: 6,
  shotgun: 17,
  rifle: 12,
  sniper: 40,
  gungnir: 40,
  rpg: 0,
  ruby: 0,
  grenade: 0,
  smoke: 0,
  flashbang: 0,
  claypot: 0,
};
/** Seconds someone needs to get you in their sights. Whatever they fire before that goes wide. */
const SETTLE = 0.9;
/**
 * Chance that a gunman's shot finds you. Moving, distance, having only just seen you and how little of you shows from
 * behind cover all spoil the aim. `exposed` runs from 0 to 1.
 */
export function threat(how: {
  distance: number;
  speed: number;
  seconds: number;
  skill: number;
  exposed: number;
}): number {
  const near = clamp(1.05 - how.distance / 46);
  const still = 1 / (1 + how.speed * 0.3);
  return clamp(near * still * clamp((how.seconds - SETTLE) / 2) * how.exposed * how.skill, 0, 0.6);
}
/** A point beside `to` for a shot that misses: `side` metres across the line of fire and `up` metres above it. */
export function stray(from: Point, to: Point, side: number, up: number): Point {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const flat = Math.hypot(dx, dz) || 1;
  return { x: to.x + (dz / flat) * side, y: to.y + up, z: to.z - (dx / flat) * side };
}

/** Metres a second, slower than a real round so that the eye can follow it, and metres that glow at once. */
const TRACER = { speed: 260, glow: 3.2 };
/** The lit part of a tracer, as distances from the muzzle, or null once it has landed `length` metres away. */
export function tracer(age: number, length: number): { tail: number; head: number } | null {
  const head = age * TRACER.speed;
  const tail = Math.max(0, head - TRACER.glow);
  return tail >= length ? null : { tail, head: Math.min(head, length) };
}

interface Point {
  x: number;
  y: number;
  z: number;
}
export interface Capsule extends Point {
  height: number;
  radius: number;
}
interface Line extends Point {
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
/**
 * Where to aim at someone the sights are on or only just beside, or null when they are further off than `slack` radians.
 * It keeps the height you point at, so a head is still up to you. `off` is how many metres the sights are from them.
 */
export function lean(l: Line, c: Capsule, slack: number): (Point & { off: number }) | null {
  const flat = l.dx * l.dx + l.dz * l.dz;
  if (flat < 1e-9) return null;
  const [ox, oz] = [c.x - l.x, c.z - l.z];
  const along = (ox * l.dx + oz * l.dz) / flat;
  const off = Math.hypot(ox - l.dx * along, oz - l.dz * along);
  const pointed = l.y + l.dy * along;
  const y = clamp(pointed, c.y + c.height * 0.15, c.y + c.height * 0.95);
  if (along < 0 || off > c.radius + along * slack || Math.abs(pointed - y) > along * slack) return null;
  return { x: c.x, y, z: c.z, off };
}
/** How fast the view turns with a gun up, compared with normal: slower while aiming, and slower still on a target. */
export const steady = (aiming: boolean, onTarget: boolean) => (aiming ? 0.65 : 1) * (aiming && onTarget ? 0.7 : 1);

/** A kick needs no bullets: how far it reaches in metres, how much it hurts, and how long an officer stays down. */
export const KICK = { reach: 2.4, pain: 15, seconds: 5 };
/** The folded umbrella: `lands` is how many seconds into the swing it hits, and `interval` how long a swing takes. */
export const UMBRELLA = { reach: 2.9, pain: 34, interval: 0.5, lands: 0.16 };
/** The M9 Bayonet Ruby: faster and sharper than the umbrella. */
export const RUBY = { reach: 2.8, pain: 55, interval: 0.42, lands: 0.14 };
/** An overhand throw: `lands` is how many seconds into it the throwable leaves the hand, and `interval` how long it takes. */
export const THROW = { interval: 0.5, lands: 0.22 };
/** RPG blast distances (metres), raw vehicle damage (half of a bus, all of any other vehicle), flat burn and coast drop. */
export const RPG = { radius: 7, half: 9, outer: 12, damage: 100, flat: 80, drop: 0.1 / 3 };
/** Vertical drop (metres) for a rocket step of length `step` with `horiz` horizontal travel after `flown` metres. */
export function rocketDrop(flown: number, step: number, horiz: number): number {
  if (step <= 0 || horiz <= 0 || flown + step <= RPG.flat) return 0;
  const coast = Math.min(step, flown + step - RPG.flat);
  return horiz * (coast / step) * RPG.drop;
}
const BLAST_CURVE = Math.log(0.5) / Math.log((RPG.outer - RPG.half) / (RPG.outer - RPG.radius));
/** Raw vehicle damage from an RPG blast at `distance` metres: 100 on a direct hit, which ordinary vehicles do not survive anyway. */
export const blastVehicle = (distance: number, direct: boolean) =>
  direct ? RPG.damage : Math.max(0, 1 - distance / RPG.radius) * RPG.damage;
/** Human damage from an RPG blast at `distance` metres: instant kill to 7 m, 50% at 9 m, tapering smoothly to 0 at 12 m. */
export function blastHuman(distance: number, maxHealth: number): number {
  if (distance <= RPG.radius) return Infinity;
  if (distance >= RPG.outer) return 0;
  const t = (RPG.outer - distance) / (RPG.outer - RPG.radius);
  return maxHealth * t ** BLAST_CURVE;
}
/** Whether there is nothing left to shoot with. Someone who never had a gun is not out of bullets. */
export const dry = (a: Arms) =>
  ORDER.some((g) => !isThrowable(g) && !isMelee(g) && a.loaded[g] !== undefined) &&
  ORDER.every((g) => isThrowable(g) || isMelee(g) || rounds(a, g) === 0);
/** Takes one throwable out of the pocket to throw without drawing it, or null if there is none or the hand is busy. */
export function lob(a: Arms, gun: Throwable = 'grenade'): Arms | null {
  if (a.wait > 0 || rounds(a, gun) <= 0) return null;
  const from = (a.spare[gun] ?? 0) > 0 ? 'spare' : 'loaded';
  return { ...a, wait: GUNS[gun].interval, [from]: { ...a[from], [gun]: (a[from][gun] ?? 0) - 1 } };
}
/** Draws the next gun that has rounds, or else the umbrella, when the one in your hand has just run out. One you picked up empty stays. */
export function fallBack(was: Arms, a: Arms): Arms {
  const held = a.held;
  if (!held || isMelee(held) || rounds(a, held) > 0 || rounds(was, held) === 0) return a;
  const at = ORDER.findIndex((gun) => gun === held);
  if (at < 0) return a;
  // never a throwable: nobody should find one in their hand without asking for it
  const next = [...ORDER.slice(at), ...ORDER.slice(0, at)].find(
    (g) => !isThrowable(g) && !isMelee(g) && rounds(a, g) > 0,
  );
  return { ...a, held: next ?? 'umbrella', reloading: 0, wait: 0.25 };
}
