/**
 * The ground floors along the streets. Every building first records its bays, because the shops of the survey can only be
 * fitted when all of them are known. Then each bay gets its window, and a sign and an awning if somebody trades there.
 */
import { hex, type GeometryBuilder, type Style } from '../../core/geometry/geometry-builder';
import type { Rng } from '../../core/rng';
import { along, clearOfStory, displayFor, displayIndex, type Front, matchFronts, SHUTTER } from '../../logic/shops';
import { addLight } from '../atmosphere/lightmap';
import { groundY, roadName, roadsNear } from '../layout';
import { con, fac, metal } from './facade';
import { CAFE_SIGN, COPY_SHOP_SIGN, HORIZONTAL, signUV, TENANTS, VERTICAL, verticalIndex } from './signs';

type Tenant = (typeof TENANTS)[number];
/** A sign that sticks out over the pavement. */
interface Blade {
  h: number;
  low: number;
  /** How far the building juts out over the bay, and how far the sign hangs in front of that. */
  depth: number;
  out: number;
  flick: number;
}
/** One shopfront, facing its street. */
interface Bay extends Front {
  x: number;
  y: number;
  z: number;
  ry: number;
  width: number;
  paint: string;
  awning?: string;
  blade?: Blade;
  /** The sign of an invented shop, which keeps its place whatever the survey says. */
  invented?: number;
}
export const bays: Bay[] = [];

/** Height of the ground floor. */
const STOREY = 4.3;
/** A bay is a wall instead of a shop where the street buries this much of it. */
const BURIED = 0.9;
/** Least height of a hanging sign above the pavement. */
const HEADROOM = 3.1;
const AWNINGS = ['#1f6e54', '#b23a26', '#d9b13b', '#2b5f94', '#e6e0d0'];
/** How far the street has climbed above a building's doorstep, at a spot in front of it. */
function climb(k: GeometryBuilder, x: number, z: number) {
  const p = k.world(x, 0, z);
  return groundY(p[0], p[2]) - p[1];
}
/** Takes numbers nobody needs any more, because every building after this one depends on how many were taken. */
const skip = (r: Rng, times: number) => {
  for (let i = 0; i < times; i++) r();
};

/** Records the bays of a building, and draws the walls between and beside them. `first` is the sign of an invented shop. */
export function shopfront(k: GeometryBuilder, r: Rng, w: number, d: number, first?: number) {
  const n = Math.max(1, Math.round(w / 5.5));
  const width = w / n;
  const ry = Math.atan2(k.m.elements[8], k.m.elements[10]);
  const paint = r.pick(['#cec7b3', '#aba99f', '#ddcaae', '#c1cdc4']);
  k.box({ ...con, c: hex(paint) }, 0, 0, 0, w, STOREY, d, 'tbs');
  for (let i = 0; i < n; i++) {
    const middle = -w / 2 + width * (i + 0.5);
    const [x, y, z] = k.world(middle, 0, d / 2);
    const street = roadsNear(x, z, 22).find(
      ({ road, i: at }) => Math.abs(Math.sin(ry) * road.tx[at] + Math.cos(ry) * road.tz[at]) < 0.2,
    );
    const rise = Math.max(...[-width / 2, width / 2].map((e) => climb(k, middle + e, d / 2 + 0.5)));
    skip(r, 2);
    const awning = r.chance(0.55) ? r.pick(AWNINGS) : undefined;
    if (r.chance(0.6)) skip(r, 4 * r.int(1, 3));
    if (!street || rise > BURIED) {
      k.box(con, middle, 0, d / 2, width, STOREY, 0.2);
      continue;
    }
    const { id } = roadName(street.road, street.i);
    const invented = i === 0 ? first : undefined;
    bays.push({ road: id, side: street.side, at: along(id, x, z), x, y, z, ry, width, paint, awning, invented });
  }
}

/** Hangs a sign on the nearest bay of the building that has just been recorded. */
export function verticalSign(k: GeometryBuilder, r: Rng, x: number, low: number, z: number, invented?: number) {
  const h = r.range(4.2, 6.6);
  const out = r.range(1, 1.5);
  const flick = r.chance(0.12) ? 0.3 : 0;
  skip(r, 1);
  const [px, , pz] = k.world(x, 0, z);
  const away = (b: Bay) => Math.hypot(b.x - px, b.z - pz);
  const [bay] = bays
    .slice(-4)
    .filter((b) => b.invented === invented)
    .toSorted((a, b) => away(a) - away(b));
  if (!bay || away(bay) > 7) return;
  const depth = Math.max(0.9, (px - bay.x) * Math.sin(bay.ry) + (pz - bay.z) * Math.cos(bay.ry));
  bay.blade = { h, out, flick, low, depth };
}

/** Hours as the shaders read them, from 0 to 1. An invented shop has no closing time. */
interface Hours {
  opens: number;
  duration: number;
}
function hang(k: GeometryBuilder, ry: number, id: number, { opens, duration }: Hours, b: Blade) {
  const index = verticalIndex(id);
  if (index < 0) return;
  const { bg, c, style } = VERTICAL[index];
  const box = style === 'box';
  const w = b.h / 4;
  const reach = b.depth + b.out;
  const z = reach + w / 2;
  const y = Math.max(b.low, climb(k, 0, z) + HEADROOM);
  const lit: Style = { mat: 'sign', a: [opens, b.flick, box ? 1.6 : 2.5, duration] };
  for (const s of [-1, 1]) {
    const [x, e] = [s * 0.13, (s * w) / 2];
    k.quad(lit, [x, y, z + e], [x, y, z - e], [x, y + b.h, z - e], [x, y + b.h, z + e], signUV('v', index));
  }
  k.box(metal('#2a2d2d'), 0, y - 0.05, z, 0.24, b.h + 0.1, w + 0.06, 'ew');
  for (const q of [0.2, 0.85]) k.box(metal('#3a3f3e'), 0, y + b.h * q, reach / 2, 0.08, 0.08, reach + 0.2);
  const p = k.world(0, 0, z);
  addLight(p[0], p[2], 10, box ? bg : c, 0.44, { dx: Math.sin(ry), dz: Math.cos(ry), w: w / 2 });
}

const INVENTED = new Map([
  [CAFE_SIGN, displayIndex('teahouse')],
  [COPY_SHOP_SIGN, displayIndex('convenience')],
]);
/** Draws one bay in its own frame, with the glass at z = 0. */
function dress(k: GeometryBuilder, b: Bay, shop?: Tenant) {
  const id = b.invented ?? shop?.id;
  const { width: w, ry } = b;
  const [opens, duration] = [(shop?.opens ?? 0) / 255, (shop?.duration ?? 96) / 255];
  const display = shop ? displayFor(shop.category) : (INVENTED.get(id ?? -1) ?? SHUTTER);
  const wall: Style = {
    ...fac(hex(b.paint), opens, duration, 2, w, STOREY, w - 0.45, 3.12),
    a: [opens, duration, 2, display],
  };
  k.quad(wall, [-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, STOREY, 0], [-w / 2, STOREY, 0], [0, 0, w, STOREY]);
  k.box(metal('#555b59'), 0, 3.21, 0.088, w - 0.24, 0.13, 0.18, 'n');
  if (id === undefined) return;

  const edge = w / 2 - 0.15;
  const hours = { opens, duration: shop ? duration : 0 };
  const fascia: Style = { mat: 'sign', a: [opens, 0, 1.18, hours.duration] };
  k.quad(fascia, [-edge, 3.35, 0.36], [edge, 3.35, 0.36], [edge, 4.43, 0.36], [-edge, 4.43, 0.36], signUV('h', id));
  k.box(metal('#33302c'), 0, 3.32, 0.17, w - 0.24, 1.14, 0.34);
  // the door jambs stand out from the glass and leave the pavement free
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) k.box({ ...con, c: hex(b.paint) }, x, 0, 0.065, 0.2, 3.31, 0.14, 'tbn');
  if (b.awning && climb(k, 0, 1.35) < 0.23) {
    const cloth: Style = { mat: 'prop', c: hex(b.awning), a: [0.8, 0, 0.02, 0] };
    k.sheet(cloth, [-edge, 2.85, 1.35], [edge, 2.85, 1.35], [edge, 3.28, 0.23], [-edge, 3.28, 0.23]);
  }
  const blade = b.blade ?? (id % 2 ? undefined : { h: 4.4, out: 0.8, flick: 0, low: 5, depth: 1.4 });
  if (blade) hang(k, ry, id, hours, blade);
  const p = k.world(0, 0, 1.25);
  addLight(p[0], p[2], 8, '#ffe4b4', 0.32);
  addLight(b.x, b.z, 4, HORIZONTAL[id].bg, 0.33, { dx: Math.cos(ry), dz: -Math.sin(ry), w: edge - 0.15 });
}

/** The copy shop of the story takes the first bay on Pok Fu Lam Road near the campus. */
export function placeCopyShop() {
  const bay = bays.find((b) => b.road === 'PFL' && b.at > -120);
  if (bay) bay.invented = COPY_SHOP_SIGN;
}
const fit = (free: readonly Bay[]) =>
  matchFronts(
    free.filter((b) => clearOfStory(b.x, b.z)),
    TENANTS,
  );
/** The shops of the survey that no bay is left for. */
export function homeless() {
  const housed = new Set(fit(bays).values());
  return TENANTS.filter((shop) => !housed.has(shop));
}
/** Moves the shops in and draws every bay. */
export function dressShopfronts(k: GeometryBuilder) {
  const shops = fit(bays.filter((b) => b.invented === undefined));
  for (const b of bays) k.at(b.x, b.y, b.z, b.ry, () => dress(k, b, shops.get(b)));
  bays.length = 0;
}
