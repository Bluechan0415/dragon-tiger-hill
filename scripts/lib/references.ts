/** The list of real places behind the map, and the sum that turns game coordinates into latitude and longitude. */
import { z as zod } from 'zod';

const reference = zod
  .strictObject({
    page: zod.url(),
    /** Null when the site does not allow, or does not offer, a plain download. */
    download: zod.url().nullable(),
    /** Name on disk, for addresses that do not end in a usable one. */
    file: zod.string().optional(),
    kind: zod.enum(['photo', 'plan', 'map', 'terrain', 'aerial', 'text']),
    author: zod.string().min(1),
    licence: zod.string().min(1),
    date: zod.string().optional(),
    side: zod.string().optional(),
    use: zod.string().min(1),
    /** Whether the game was built from it, which needs evidence. */
    used: zod.boolean(),
    evidence: zod.string().optional(),
    /** Whether somebody opened it and saw what `side` and `use` say. */
    checked: zod.boolean(),
  })
  .refine((r) => !r.used || r.evidence, 'A reference marked as used needs evidence');

const id = zod.string().regex(/^[a-z0-9-]+$/);
const point = zod.strictObject({ lat: zod.number().min(22.1).max(22.6), lon: zod.number().min(113.8).max(114.5) });
const missing = zod.strictObject({
  id,
  name: zod.string().min(1),
  zh: zod.string().min(1).optional(),
  ...point.shape,
  note: zod.string().optional(),
  references: zod.array(reference),
});
const place = missing.extend({
  /** `from` is a spot to stand and look at the place, for `--shots`. */
  game: zod.strictObject({ x: zod.number(), z: zod.number(), from: zod.tuple([zod.number(), zod.number()]) }),
  /** File and symbol that build it, as `src/world/buildings/campus.ts#battery`. */
  source: zod.string().regex(/^src\/.+\.ts#\w+$/),
});
const control = zod.strictObject({
  name: zod.string(),
  x: zod.number(),
  z: zod.number(),
  ...point.shape,
  error: zod.number(),
});

export const Manifest = zod
  .strictObject({
    map: zod.strictObject({
      /** Where x = 0, z = 0 of the game lies in the real world. */
      origin: point,
      /** Real metres for one metre of the game. */
      scale: zod.number().positive(),
      /** Degrees the game's axes are turned clockwise from true east and south. */
      rotation: zod.number(),
      rms: zod.number(),
      points: zod.array(control).min(8),
      references: zod.array(reference),
    }),
    places: zod.array(place),
    /** Real places inside the map's bounds that the game does not have. */
    missing: zod.array(missing),
  })
  .refine(
    (m) => new Set([...m.places, ...m.missing].map((p) => p.id)).size === m.places.length + m.missing.length,
    'Two places share an id',
  );
export type Reference = zod.infer<typeof reference>;

export interface Survey {
  origin: { lat: number; lon: number };
  scale: number;
  rotation: number;
}
interface Control {
  x: number;
  z: number;
  lat: number;
  lon: number;
}
const RADIUS = 6_371_009;
const RAD = Math.PI / 180;

/** Metres east and south of a point. */
const metres = (p: { lat: number; lon: number }, from: { lat: number; lon: number }) => ({
  e: (p.lon - from.lon) * RAD * RADIUS * Math.cos(from.lat * RAD),
  s: (from.lat - p.lat) * RAD * RADIUS,
});
const degrees = (e: number, s: number, from: { lat: number; lon: number }) => ({
  lat: from.lat - s / RADIUS / RAD,
  lon: from.lon + e / (RADIUS * Math.cos(from.lat * RAD)) / RAD,
});

export function toReal(x: number, z: number, { origin, scale, rotation }: Survey) {
  const [c, s] = [Math.cos(rotation * RAD) * scale, Math.sin(rotation * RAD) * scale];
  return degrees(x * c - z * s, x * s + z * c, origin);
}

export function toGame(p: { lat: number; lon: number }, { origin, scale, rotation }: Survey) {
  const { e, s: south } = metres(p, origin);
  const [c, s] = [Math.cos(rotation * RAD) / scale, Math.sin(rotation * RAD) / scale];
  return { x: e * c + south * s, z: south * c - e * s };
}

/** The scale, turn and origin that bring the game's points closest to the real ones, by least squares. */
export function fit(points: readonly Control[]): Survey {
  const mean = (pick: (p: Control) => number) => points.reduce((sum, p) => sum + pick(p), 0) / points.length;
  const middle = { lat: mean((p) => p.lat), lon: mean((p) => p.lon) };
  const [mx, mz] = [mean((p) => p.x), mean((p) => p.z)];
  let [along, across, spread] = [0, 0, 0];
  for (const p of points) {
    const { e, s } = metres(p, middle);
    const [x, z] = [p.x - mx, p.z - mz];
    // errors are measured in the game, so the game is fitted to the world and the answer turned round
    along += x * e + z * s;
    across += x * s - z * e;
    spread += e * e + s * s;
  }
  const scale = spread / Math.hypot(along, across);
  const rotation = Math.atan2(across, along) / RAD;
  return { origin: toReal(-mx, -mz, { origin: middle, scale, rotation }), scale, rotation };
}

/** A name for the downloaded file that every system accepts. */
export function fileName(r: Reference) {
  if (r.file) return r.file;
  const last = decodeURIComponent(new URL(r.download ?? r.page).pathname.split('/').at(-1) ?? '');
  const [, stem, extension] = /^(.*?)(\.\w+)?$/.exec(last) ?? [];
  return `${stem.replaceAll(/[^\w-]+/g, '-').slice(-70)}${extension ?? ''}`.toLowerCase();
}
