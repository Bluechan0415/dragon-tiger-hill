/** Bespoke architectural landmarks for Sheung Wan east of Eastern Street:
 * High Street granite arcade (Old Mental Hospital / Sai Ying Pun Community Complex),
 * Queen's Terrace & Queen Street Cooked Food Market, Sheung Wan Municipal Services Building,
 * and Man Mo Temple with Lit Shing Kung.
 * Footprints and alignments use © OpenStreetMap contributors (ODbL 1.0) and AMO monument records. */
import { type GeometryBuilder, type Style, type V3, hex } from '../../core/geometry/geometry-builder';
import { addLight } from '../atmosphere/lightmap';
import { triQuad } from '../colliders';
import { groundY, roadsNear, terrainY, verge } from '../layout';
import { STONE, balustrade, hipRoof, paint, steps } from './arch';
import { driedGoods } from './dried-goods';
import { fac, metal } from './facade';
import { nameBoard } from './name-board';
import { fixedShop } from './shopfronts';
import { mass } from './western-civic';
import type { Plot } from './western-sites';

const glass = paint('#243d48', 0.24, 0.42);
const warm = paint('#ffe4ad', 0.45, 0, 1.4);
const steel = metal('#7e8884');
const granite = paint('#9c9589');
const lightGranite = paint('#c7bfb0');
const darkGranite = paint('#6f6a61');
const terracotta = paint('#c58067');
const deepBrick = paint('#853927');
const greenTile = paint('#1f5e47');
const jadeTile = paint('#2f7d5d');
const redLacquer = paint('#95261c');
const gold = paint('#e0a542');
const bronze = metal('#6c5135');
const cream = paint('#eee1c7');

/** Highest ground level across a site's corners and centre relative to `base`. */
function uphillLift(k: GeometryBuilder, w: number, d: number, x: number, z: number, base: number) {
  let lift = Math.max(0, terrainY(x, z) - base);
  for (const dx of [-w / 2, w / 2])
    for (const dz of [-d / 2, d / 2]) {
      const [a, , b] = k.world(dx, 0, dz);
      lift = Math.max(lift, terrainY(a, b) - base);
    }
  return lift;
}

/** Old Mental Hospital / Sai Ying Pun Community Complex (1892 Baroque granite arcade + modern rear complex). */
export function highStreetComplex(k: GeometryBuilder, site: Plot) {
  const [, , h, , x, z, w, d, ry] = site;
  const fx = x + (Math.sin(ry) * d) / 2;
  const fz = z + (Math.cos(ry) * d) / 2;
  const base = groundY(fx, fz);
  k.at(x, base, z, ry, () => {
    const facadeDepth = 3.4;
    const rearDepth = d - facadeDepth;
    const rearZ = -(d / 2) + rearDepth / 2;
    const frontZ = d / 2 - facadeDepth / 2;
    const lift = uphillLift(k, w, d, x, z, base);
    const towerBase = Math.max(10.8, lift + 1.0);

    // Solid granite foundation extending down into the High Street hillside.
    mass(k, granite, 0, -14, 0, w, 14 + 1.4, d);
    // Shaded recessed verandah backing behind the granite arcade.
    mass(k, darkGranite, 0, 1.4, frontZ - 0.8, w - 0.4, 9.8, facadeDepth - 1.2);
    // Modern 8-storey community complex rising behind the preserved historic granite façade.
    mass(k, { mat: 'concrete', c: hex('#e0cbb7') }, 0, 1.4, rearZ, w - 0.6, towerBase - 1.4, rearDepth);
    mass(
      k,
      fac(hex('#e0cbb7'), 0.37, 0.7, 0, (w - 0.6) / 10, 3.1, 1.9, 1.7),
      0,
      towerBase,
      rearZ,
      w - 0.6,
      h - towerBase,
      rearDepth,
    );
    // Vertical terracotta sun-breaker ribs on the modern upper block.
    for (let i = -4; i <= 4; i++) {
      const rx = (i * (w - 1.8)) / 8;
      mass(k, paint('#795348'), rx, towerBase, rearZ + rearDepth / 2 + 0.08, 0.28, h - towerBase, 0.24);
    }
    // Roofline parapet & mechanical penthouse on the rear tower.
    mass(k, paint('#795348'), 0, h, rearZ, w - 0.2, 0.9, rearDepth + 0.4);
    mass(k, lightGranite, 0, h + 0.9, rearZ, w * 0.45, 2.8, rearDepth * 0.52);

    // Historic 1892 Baroque rusticated granite arched façade (7 bays) facing High Street (+z).
    const faceZ = d / 2 - 0.28;
    const bays = 7;
    const innerW = w - 5.2;
    const bayW = innerW / bays;
    // Lower and upper floor decks inside the colonnade.
    mass(k, lightGranite, 0, 5.2, frontZ, w + 0.1, 0.48, facadeDepth + 0.15);
    mass(k, lightGranite, 0, 10.6, frontZ, w + 0.2, 0.56, facadeDepth + 0.25);

    for (let i = 0; i <= bays; i++) {
      const px = -innerW / 2 + i * bayW;
      // Rusticated granite piers with horizontal banded blocks.
      mass(k, granite, px, 1.2, faceZ, 0.72, 9.4, 0.68);
      for (let b = 0; b < 6; b++) {
        mass(k, lightGranite, px, 1.6 + b * 1.45, faceZ + 0.06, 0.8, 0.24, 0.74);
      }
      if (i < bays) {
        const cx = px + bayW / 2;
        // Ground-floor arched spandrel & keystone.
        mass(k, granite, cx, 4.1, faceZ, bayW - 0.64, 1.15, 0.56);
        mass(k, lightGranite, cx, 4.05, faceZ + 0.14, 0.42, 0.62, 0.58);
        // 1/F arched spandrel, keystone & balustrade along the gallery.
        mass(k, granite, cx, 9.45, faceZ, bayW - 0.64, 1.15, 0.56);
        mass(k, lightGranite, cx, 9.4, faceZ + 0.14, 0.42, 0.62, 0.58);
        balustrade(k, cx - bayW / 2 + 0.4, cx + bayW / 2 - 0.4, 5.68, faceZ + 0.04, 0.46);
        // Shaded archway glazing / recessed timber doors.
        k.box(i === 3 ? warm : glass, cx, 1.4, faceZ - 1.2, bayW - 0.9, 3.4, 0.12);
        k.box(glass, cx, 5.8, faceZ - 1.2, bayW - 0.9, 3.4, 0.12);
      }
    }
    // Central entrance pediment above the middle bay.
    for (let j = 0; j < 5; j++) {
      mass(k, lightGranite, 0, 11.16 + j * 0.28, faceZ + 0.1, bayW * 1.35 - j * 0.7, 0.28, 0.52);
    }
    // Twin corner granite pavilions with rusticated quoins and pitched hip caps.
    for (const s of [-1, 1]) {
      const tx = s * (w / 2 - 1.3);
      mass(k, granite, tx, 1.2, frontZ + 0.12, 2.7, 10.6, facadeDepth + 0.25);
      for (let q = 0; q < 7; q++) {
        mass(k, lightGranite, tx, 1.5 + q * 1.4, frontZ + 0.18, 2.86, 0.24, facadeDepth + 0.36);
      }
      mass(k, lightGranite, tx, 11.8, frontZ + 0.12, 3.0, 0.38, facadeDepth + 0.42);
      hipRoof(k, tx - 1.5, tx + 1.5, frontZ - facadeDepth / 2 - 0.1, frontZ + facadeDepth / 2 + 0.3, 12.18, 1.45);
    }
    // Short front approach steps climbing from High Street (+z) up to the granite verandah floor.
    k.at(0, 0, d / 2 + 2.0, 0, () => steps(k, 4.4, 1.2, 2.0, STONE));
    nameBoard(k, '西營盤社區綜合大樓', 0, 5.1, d / 2 + 0.18, 8.6, 1.05);
  });
  addLight(fx, fz, 9, '#ffdf9e', 0.85, undefined, base + 4.4);
}

/** Queen's Terrace towers 1, 2, 3 (`帝后華庭一座/二座/三座`) with granite podium and cruciform champagne shafts. */
export function queensTerrace(k: GeometryBuilder, site: Plot) {
  const [name, , h, levels, x, z, w, d, ry] = site;
  const fx = x + (Math.sin(ry) * d) / 2;
  const fz = z + (Math.cos(ry) * d) / 2;
  const base = groundY(fx, fz);
  const isOne = name === '帝后華庭一座';
  const tile = paint('#847161');
  const champagne = paint('#dbcdb8');
  const bayGlass = hex('#5b6e78');
  const podiumH = 8.4;
  k.at(x, base, z, ry, () => {
    // Solid granite residential podium down below street grade.
    mass(k, lightGranite, 0, -14, 0, w, 14 + podiumH, d);
    mass(k, tile, 0, podiumH - 0.45, 0, w + 0.25, 0.45, d + 0.25);
    mass(k, granite, 0, 4.2, 0, w + 0.18, 0.35, d + 0.18);
    // Recessed glazed lobby bays along front & rear podium elevations.
    for (const s of [-1, 1]) {
      const fzLocal = s * (d / 2 + 0.04);
      k.box(glass, 0, 0.3, fzLocal, Math.min(w - 1.6, 8.4), 3.6, 0.12);
      k.box(glass, 0, 4.8, fzLocal, w - 1.2, 3.0, 0.12);
      for (let m = -2; m <= 2; m++) {
        const mx = (m * (w - 1.6)) / 5;
        if (isOne && s === 1 && Math.abs(mx) < 3.4) continue;
        k.box(bronze, mx, 0.3, fzLocal + s * 0.06, 0.12, 7.6, 0.1);
      }
    }
    if (isOne) {
      // Verified 7-Eleven branch facing Queen Street (+z).
      const [px, py, pz] = k.world(0, 0, d / 2 + 0.14);
      const localFloor = groundY(px, pz) - py;
      k.at(0, localFloor, d / 2 + 0.14, 0, () => {
        fixedShop(k, Math.min(6.2, w - 1.2), {
          name: '7-Eleven 皇后街',
          brand: '7-Eleven',
          robbable: true,
          category: 'convenience',
          awning: '#0d7042',
          road: 'QST',
          side: 1,
        });
      });
      mass(k, tile, 0, 4.5, d / 2 + 0.45, w - 0.4, 0.32, 0.95);
      k.box(warm, 0, 4.44, d / 2 + 0.65, w - 1.2, 0.07, 0.14);
      nameBoard(k, '帝后華庭', 0, 6.0, d / 2 + 0.18, 6.2, 1.05);
    }

    // Cruciform champagne/taupe residential tower shaft.
    const shaftH = h - podiumH;
    const pitch = shaftH / Math.max(10, levels - 2);
    const coreW = w * 0.88;
    const coreD = d * 0.88;
    mass(k, fac(hex('#dbcdb8'), 0.29, 0.66, 0, 2.2, pitch, 1.55, pitch * 0.56), 0, podiumH, 0, coreW, shaftH, coreD);
    // Projecting bay wings forming the estate's cruciform profile.
    mass(k, fac(bayGlass, 0.41, 0.62, 1, 2.0, pitch, 1.62, pitch * 0.64), 0, podiumH, 0, w * 0.52, shaftH, d - 0.2);
    mass(k, fac(bayGlass, 0.63, 0.62, 1, 2.0, pitch, 1.62, pitch * 0.64), 0, podiumH, 0, w - 0.2, shaftH, d * 0.52);
    // Vertical terracotta corner fins & periodic horizontal bands.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mass(k, tile, sx * (coreW / 2 - 0.15), podiumH, sz * (coreD / 2 - 0.15), 0.55, shaftH, 0.55);
      }
    }
    for (let y = podiumH + 12; y < h; y += 15) {
      mass(k, champagne, 0, y, 0, w, 0.35, d * 0.54);
      mass(k, champagne, 0, y, 0, w * 0.54, 0.35, d);
    }
    // Crown parapet frame & rooftop lift overrun penthouse.
    mass(k, tile, 0, h, 0, w, 1.8, d * 0.58);
    mass(k, tile, 0, h, 0, w * 0.58, 1.8, d);
    mass(k, lightGranite, 0, h + 1.8, 0, coreW * 0.48, 3.6, coreD * 0.48);
  });
}

/** Queen Street Cooked Food Market (`皇后街熟食市場`). */
export function queenStreetMarket(k: GeometryBuilder, site: Plot) {
  const [, , h, , x, z, w, d, ry] = site;
  const fx = x + (Math.sin(ry) * d) / 2;
  const fz = z + (Math.cos(ry) * d) / 2;
  const base = groundY(fx, fz);
  k.at(x, base, z, ry, () => {
    mass(k, paint('#e2d4be'), 0, -12, 0, w, h + 12, d);
    mass(k, paint('#766e64'), 0, 4.4, 0, w + 0.28, 0.38, d + 0.28);
    mass(k, paint('#766e64'), 0, h, 0, w + 0.35, 0.55, d + 0.35);
    // Illuminated ground entrance & louvred upper dining hall windows.
    k.box(glass, 0, 0.1, d / 2 + 0.04, w - 0.9, 3.8, 0.12);
    k.box(warm, 0, 4.35, d / 2 + 0.45, w - 0.6, 0.08, 0.14);
    mass(k, paint('#9b3526'), 0, 4.4, d / 2 + 0.42, w + 0.2, 0.3, 0.9);
    for (let y = 5.6; y < h - 1.2; y += 2.2) {
      k.box(glass, 0, y, d / 2 + 0.04, w - 1.0, 1.4, 0.12);
      k.box(steel, 0, y + 0.7, d / 2 + 0.09, w - 0.95, 0.09, 0.1);
    }
    nameBoard(k, '皇后街熟食市場', 0, 4.9, d / 2 + 0.18, Math.min(w - 0.4, 4.8), 0.92);
  });
}

/** Sheung Wan Municipal Services Building (`上環市政大廈`) & Civic Centre (1989 salmon-terracotta ribbed complex). */
export function sheungWanMunicipal(k: GeometryBuilder, site: Plot) {
  const [, , h, , x, z, w, d, ry] = site;
  const fx = x + (Math.sin(ry) * d) / 2;
  const fz = z + (Math.cos(ry) * d) / 2;
  const base = groundY(fx, fz);
  k.at(x, base, z, ry, () => {
    const podiumH = 12.6;
    // Solid salmon-terracotta foundation & podium down below QRC pavement.
    mass(k, terracotta, 0, -14, 0, w, 14 + podiumH, d);
    // Ground-floor wet market colonnade & overhang canopy facing Queen's Road Central (+z).
    const bays = 6;
    const bayW = (w - 1.4) / bays;
    for (let i = 0; i <= bays; i++) {
      const px = -(w - 1.4) / 2 + i * bayW;
      mass(k, deepBrick, px, -1, d / 2 + 0.22, 0.56, 5.6, 0.64);
    }
    for (let i = 0; i < bays; i++) {
      const cx = -(w - 1.4) / 2 + (i + 0.5) * bayW;
      k.box(glass, cx, 0.15, d / 2 + 0.04, bayW - 0.65, 3.8, 0.12);
      // Market awning slats and produce stalls inside the arcade.
      k.box(i % 2 === 0 ? paint('#2c6a53') : paint('#a9452e'), cx, 3.35, d / 2 + 0.22, bayW - 0.72, 0.45, 0.36);
      if (i > 0 && i < bays - 1) {
        mass(k, paint('#8a5c3c'), cx, 0, d / 2 + 0.42, bayW * 0.55, 0.75, 0.48);
      }
    }
    // Overhanging podium canopy with warm soffit lighting strips.
    mass(k, lightGranite, 0, 4.55, d / 2 + 0.48, w + 0.4, 0.46, 1.35);
    k.box(warm, 0, 4.49, d / 2 + 0.72, w - 1.2, 0.07, 0.18);

    // Double-height glazed Civic Centre foyer band on the upper podium.
    k.box(glass, 0, 5.3, d / 2 + 0.04, w - 1.6, 6.8, 0.14);
    for (let j = -7; j <= 7; j++) {
      k.box(steel, (j * (w - 1.8)) / 14, 5.3, d / 2 + 0.12, 0.1, 6.8, 0.12);
    }
    mass(k, deepBrick, 0, podiumH - 0.5, 0, w + 0.35, 0.55, d + 0.35);

    // Upper ribbed salmon-terracotta sports & cultural tower.
    const towerH = h - podiumH;
    mass(k, fac(hex('#c58067'), 0.48, 0.68, 0, 2.1, 3.3, 1.45, 1.4), 0, podiumH, 0, w - 0.6, towerH, d - 0.8);
    // Bold vertical deep-brick structural ribs along front and rear.
    for (const side of [-1, 1]) {
      const fzLocal = side * ((d - 0.8) / 2 + 0.18);
      for (let i = -5; i <= 5; i++) {
        mass(k, deepBrick, (i * (w - 1.8)) / 10, podiumH, fzLocal, 0.48, towerH, 0.42);
      }
      // Horizontal floor spandrels every 3 storeys.
      for (let y = podiumH + 9.9; y < h; y += 9.9) {
        mass(k, lightGranite, 0, y, fzLocal, w - 0.2, 0.42, 0.48);
      }
    }
    // Corner setbacks, crown parapet, and rooftop sports-centre clerestory.
    mass(k, deepBrick, 0, h, 0, w, 1.3, d);
    mass(k, lightGranite, 0, h + 1.3, 0, w * 0.68, 3.2, d * 0.58);
    k.box(glass, 0, h + 2.2, (d * 0.58) / 2 + 0.04, w * 0.6, 1.6, 0.12);

    nameBoard(k, '上環市政大廈', -4.6, 5.15, d / 2 + 0.45, 8.2, 1.15);
    nameBoard(k, '上環文娛中心', 6.4, 5.15, d / 2 + 0.45, 7.2, 1.05);
  });
  addLight(fx, fz, 11, '#ffd9a0', 0.9, undefined, base + 4.4);
}

/** Man Mo Temple (`文武廟`) and companion Lit Shing Kung (`善德宮`) — AMO Declared Monument (1847). */
export function manMoTemple(k: GeometryBuilder, site: Plot) {
  const [name, , , , x, z, w, d, ry] = site;
  const fx = x + (Math.sin(ry) * d) / 2;
  const fz = z + (Math.cos(ry) * d) / 2;
  const base = groundY(fx, fz);
  const brick: Style = { mat: 'rubble', c: hex('#cfc5b0') };
  const isManMo = name === '文武廟';
  k.at(x, base, z, ry, () => {
    // Solid granite retaining plinth extending deep into the Hollywood Road slope.
    mass(k, STONE, 0, -12, -0.4, w, 12 + 0.85, d + 0.8);
    // Grey-brick and lime-plaster compound base.
    mass(k, cream, 0, 0.85, -0.2, w - 0.1, 3.6, d - 0.4);
    // Two-hall pitched emerald-green glazed ceramic roofs separated by a skylight courtyard (`天井`).
    for (const hall of [-1, 1]) {
      const hallZ = hall * (d * 0.27);
      const lift = hall > 0 ? 0 : 1.55;
      const hallD = d * 0.36;
      mass(k, brick, 0, 4.45, hallZ, w, 0.9 + lift, hallD);
      // Raised stepped Lingnan fire-wall gables (`山牆`) at ±w/2.
      for (const s of [-1, 1]) {
        for (let g = 0; g < 5; g++) {
          mass(k, cream, s * (w / 2 - 0.2), 5.35 + lift + g * 0.44, hallZ, 0.44, 0.44, hallD - g * (hallD / 5.6));
        }
        // Stepped emerald-green glazed tile slopes (all solid `mass` so zero holes/uneven).
        for (let i = 0; i < 8; i++) {
          const rz = hallZ + s * (i + 0.5) * (hallD / 16);
          const ryTile = 7.25 + lift - i * 0.22;
          mass(k, i % 2 === 0 ? greenTile : jadeTile, 0, ryTile, rz, w - 0.35, 0.26, hallD / 14);
        }
        // Upturned Shiwan ceramic ridge finials at both gable ends.
        for (let f = 0; f < 3; f++) {
          mass(k, gold, s * (w / 2 - 0.45 - f * 0.45), 7.55 + lift + (2 - f) * 0.2, hallZ, 0.42, 0.35, 0.34);
        }
      }
      // Ornate red-and-gold Shiwan ceramic ridge beam with figurines along the crest.
      mass(k, redLacquer, 0, 7.52 + lift, hallZ, w - 1.2, 0.46, 0.44);
      for (let j = -3; j <= 3; j++) {
        mass(k, j % 2 === 0 ? gold : jadeTile, j * 0.68, 7.98 + lift, hallZ, 0.28, 0.32, 0.26);
      }
    }
    // Recessed front temple entrance facing Hollywood Road (+z).
    const frontZ = d / 2 - 0.12;
    mass(k, greenTile, 0, 4.75, frontZ + 0.42, w + 0.4, 0.36, 1.35);
    mass(k, STONE, 0, 0.85, frontZ, 3.6, 3.9, 0.28);
    // Granite door jambs, threshold steps & paired vermilion timber doors with brass rings.
    for (const s of [-1, 1]) {
      mass(k, STONE, s * 1.48, 0.85, frontZ + 0.16, 0.34, 3.85, 0.46);
      mass(k, redLacquer, s * 0.64, 0.9, frontZ + 0.1, 1.18, 2.95, 0.12);
      k.box(gold, s * 0.26, 2.1, frontZ + 0.18, 0.16, 0.24, 0.06);
      // Carved stone drum plinths flanking the doorway.
      mass(k, lightGranite, s * 2.25, 0.85, frontZ + 0.42, 0.56, 0.95, 0.56);
    }
    // Front granite threshold steps to meet Hollywood Road grade.
    for (let i = 0; i < 4; i++) {
      mass(k, STONE, 0, 0.0 + i * 0.21, frontZ + 0.48 + (3 - i) * 0.28, 3.4, 0.22, 0.3);
    }
    // Compact bronze/granite incense burner pedestal (`香爐`) outside the door.
    mass(k, STONE, 0, 0.85, frontZ + 0.88, 0.72, 0.65, 0.52);
    mass(k, bronze, 0, 1.5, frontZ + 0.88, 0.52, 0.42, 0.38);
    // Red-and-gold lanterns flanking the plaque beneath the entrance eave.
    for (const lx of [-2.95, -2.25, 2.25, 2.95]) {
      k.box(redLacquer, lx, 4.22, frontZ + 0.56, 0.28, 0.38, 0.28);
      k.box(warm, lx, 4.28, frontZ + 0.56, 0.2, 0.24, 0.3);
    }
    nameBoard(k, isManMo ? '文武廟' : '善德宮', 0, 3.9, frontZ + 0.32, isManMo ? 3.8 : 3.6, 0.76);
  });
  addLight(fx, fz, 7, '#ffcf64', 0.82, undefined, base + 4.1);
  // The two temples' paving overlaps, so one lies a little higher.
  forecourt(k, x, z, d / 2, ry, isManMo ? 0.07 : 0.05);
}

const onStreet = ([x, , z]: V3) => roadsNear(x, z, 16).some((n) => n.d < verge(n.road));

/** Paves the slope from the temple steps down to the edge of the pavement. */
function forecourt(k: GeometryBuilder, x: number, z: number, front: number, ry: number, up: number) {
  const at = (u: number, v: number): V3 => {
    const px = x + u * Math.cos(ry) + v * Math.sin(ry);
    const pz = z - u * Math.sin(ry) + v * Math.cos(ry);
    return [px, terrainY(px, pz) + up, pz];
  };
  const ends = Array.from({ length: 17 }, (_, i) => {
    let v = front;
    while (v < front + 14 && !onStreet(at(i - 8, v))) v += 0.1;
    return v;
  });
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 8; j++) {
      const p = (a: number, b: number) => at(a - 8, front - 0.4 + ((ends[a] - front + 0.4) * b) / 8);
      const corners = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)] as const;
      k.sheet({ mat: 'walk' }, ...corners);
      triQuad(...corners);
    }
}

/** ibis Hong Kong Central & Sheung Wan (`宜必思香港中上環酒店`, 28 DVR, 32 storeys). */
export function ibisHongKong(k: GeometryBuilder, site: Plot) {
  const [, , h, levels, x, z, w, d, ry] = site;
  const fx = x + (Math.sin(ry) * d) / 2;
  const fz = z + (Math.cos(ry) * d) / 2;
  const base = groundY(fx, fz);
  const crispWhite = paint('#f0eee8', 0.78, 0.04);
  const ibisRed = paint('#c81e24', 0.45, 0.12);
  k.at(x, base, z, ry, () => {
    const podH = 9.0;
    mass(k, crispWhite, 0, -14, 0, w, podH + 14, d);
    // Red canopy, lobby glazing & mezzanine windows wrapping ALL FOUR sides (DVR, Queen St, rear).
    for (const s of [-1, 1]) {
      mass(k, ibisRed, 0, 4.45, s * (d / 2 + 0.45), w + 0.35, 0.55, 1.05);
      k.box(warm, 0, 4.38, s * (d / 2 + 0.65), w - 0.8, 0.07, 0.14);
      k.box(glass, 0, 5.2, s * (d / 2 + 0.04), w - 1.0, 3.4, 0.14);
      k.box(glass, s * (w / 2 + 0.04), 0.3, 0, 0.14, 3.7, d - 1.2);
      k.box(glass, s * (w / 2 + 0.04), 5.2, 0, 0.14, 3.4, d - 1.2);
      mass(k, ibisRed, s * (w / 2 + 0.35), 4.45, 0, 0.85, 0.55, d + 0.35);
      if (s < 0) k.box(glass, 0, 0.3, -d / 2 - 0.04, w - 1.0, 3.7, 0.14);
    }
    const [px, py, pz] = k.world(0, 0, d / 2 + 0.14);
    const localFloor = groundY(px, pz) - py;
    k.at(0, localFloor, d / 2 + 0.14, 0, () => {
      fixedShop(k, Math.min(w - 0.6, 8.2), {
        name: '星巴克咖啡',
        category: 'coffee',
        awning: '#006241',
        road: 'DVR',
        side: 1,
      });
    });
    // Crisp white modular tower frame with recessed dark glazing and iconic crimson fins.
    const shaftH = h - podH;
    const pitch = shaftH / Math.max(20, levels - 3);
    mass(k, fac(hex('#ebe9e2'), 0.31, 0.64, 0, w / 4, pitch, w / 4 - 0.55, pitch * 0.58), 0, podH, 0, w, shaftH, d);
    for (const s of [-1, 1]) {
      mass(k, ibisRed, s * (w / 2 - 0.2), podH, d / 2 + 0.12, 0.48, shaftH + 1.4, 0.32);
      mass(k, ibisRed, s * (w / 2 - 0.2), podH, -d / 2 - 0.12, 0.48, shaftH + 1.4, 0.32);
    }
    mass(k, ibisRed, 0, h, 0, w + 0.3, 1.5, d + 0.3);
    mass(k, crispWhite, 0, h + 1.5, 0, w * 0.56, 3.6, d * 0.54);
    nameBoard(k, '宜必思香港中上環酒店', 0, 6.2, d / 2 + 0.22, w - 0.6, 1.45);
  });
  addLight(fx, fz, 10, '#ffe0ba', 0.85, undefined, base + 4.2);
}

/** Midland Plaza (`中源廣場`, 328 QRC, 33 storeys) — stepped granite & teal curtain-glass complex. */
export function midlandPlaza(k: GeometryBuilder, site: Plot) {
  const [, , h, levels, x, z, w, d, ry] = site;
  const fx = x + (Math.sin(ry) * d) / 2;
  const fz = z + (Math.cos(ry) * d) / 2;
  const base = groundY(fx, fz);
  const tealTrim = paint('#2e5d64', 0.42, 0.32);
  const champ = paint('#d9d2c2', 0.72, 0.08);
  k.at(x, base, z, ry, () => {
    const podH = 11.2;
    mass(k, champ, 0, -14, 0, w, podH + 14, d);
    mass(k, tealTrim, 0, podH - 0.5, 0, w + 0.35, 0.55, d + 0.35);
    k.box(glass, 0, 0.2, d / 2 + 0.06, w - 1.2, 4.2, 0.14);
    k.box(glass, 0, 5.2, d / 2 + 0.06, w - 1.4, 5.0, 0.14);
    mass(k, champ, 0, 4.5, d / 2 + 0.5, w + 0.25, 0.36, 1.1);
    const shaftH = h - podH;
    const pitch = shaftH / Math.max(22, levels - 3);
    mass(k, fac(hex('#6d9ba0'), 0.43, 0.66, 1, 2.2, pitch, 1.85, pitch * 0.68), 0, podH, 0, w - 1.0, shaftH, d - 0.6);
    for (let i = -3; i <= 3; i++) {
      mass(k, champ, (i * (w - 1.2)) / 6, podH, d / 2 - 0.2, 0.38, shaftH, 0.42);
      mass(k, champ, (i * (w - 1.2)) / 6, podH, -d / 2 + 0.2, 0.38, shaftH, 0.42);
    }
    mass(k, tealTrim, 0, h, 0, w - 0.4, 1.9, d);
    mass(k, champ, 0, h + 1.9, 0, w * 0.46, 4.2, d * 0.62);
    nameBoard(k, '中源廣場', 0, 5.4, d / 2 + 0.24, Math.min(w - 2.0, 9.8), 1.45);
  });
}

/** Motto by Hilton Hong Kong SoHo (`香港蘇豪希爾頓摩庭酒店`, 38 storeys). */
export function mottoSoHo(k: GeometryBuilder, site: Plot) {
  const [, , h, levels, x, z, w, d, ry] = site;
  const fx = x + (Math.sin(ry) * d) / 2;
  const fz = z + (Math.cos(ry) * d) / 2;
  const base = groundY(fx, fz);
  const darkMetal = metal('#322c2b', 0.45, 0.55);
  const warmBronze = paint('#b99479', 0.52, 0.22);
  k.at(x, base, z, ry, () => {
    const podH = 9.2;
    mass(k, darkMetal, 0, -14, 0, w, podH + 14, d);
    k.box(glass, 0, 0.2, d / 2 + 0.05, w - 1.4, 7.6, 0.14);
    mass(k, warmBronze, 0, 4.5, d / 2 + 0.45, w + 0.3, 0.32, 1.0);
    const shaftH = h - podH;
    const pitch = shaftH / Math.max(24, levels - 3);
    mass(
      k,
      fac(hex('#b99479'), 0.35, 0.65, 1, w / 4, pitch, w / 4 - 0.35, pitch * 0.66),
      0,
      podH,
      0,
      w - 0.3,
      shaftH,
      d - 0.3,
    );
    for (let y = podH + 9; y < h; y += 12) {
      mass(k, darkMetal, 0, y, 0, w + 0.15, 0.34, d + 0.15);
    }
    mass(k, darkMetal, 0, h, 0, w + 0.2, 1.8, d + 0.2);
    mass(k, warmBronze, 0, h + 1.8, 0, w * 0.52, 3.8, d * 0.52);
    nameBoard(k, '香港蘇豪希爾頓摩庭酒店', 0, 5.2, d / 2 + 0.22, Math.min(w - 0.6, 10.6), 1.35);
  });
}

/** Wui Tat Centre (`會達中心`, 55 CRW, 25 storeys) — chamfered teal glass tower at Queen St × CRW. */
export function wuiTatCentre(k: GeometryBuilder, site: Plot) {
  const [, , h, levels, x, z, w, d, ry] = site;
  const fx = x + (Math.sin(ry) * d) / 2;
  const fz = z + (Math.cos(ry) * d) / 2;
  const base = groundY(fx, fz);
  const teal = paint('#1f4b57', 0.35, 0.38);
  const silver = metal('#adb8bc', 0.38, 0.66);
  k.at(x, base, z, ry, () => {
    const podH = 8.4;
    mass(k, teal, 0, -10, 0, w, podH + 10, d);
    mass(k, silver, 0, 4.45, d / 2 + 0.4, w + 0.25, 0.34, 0.9);
    const [px, py, pz] = k.world(0, 0, d / 2 + 0.14);
    const localFloor = groundY(px, pz) - py;
    k.at(0, localFloor, d / 2 + 0.14, 0, () => {
      fixedShop(k, Math.min(w - 0.4, 8.6), {
        name: '恒昌海味',
        category: 'seafood',
        awning: '#9e2420',
        road: 'DVR',
        side: -1,
      });
      driedGoods(k, Math.min(w - 0.4, 8.6), 'seafood', 71);
    });
    const shaftH = h - podH;
    const pitch = shaftH / Math.max(18, levels - 2);
    mass(k, fac(hex('#6d9eab'), 0.44, 0.64, 1, 2.0, pitch, 1.7, pitch * 0.68), 0, podH, 0, w - 0.2, shaftH, d - 0.2);
    for (let y = podH + 8; y < h; y += 10) {
      mass(k, silver, 0, y, 0, w + 0.1, 0.32, d + 0.1);
    }
    mass(k, teal, 0, h, 0, w + 0.2, 1.5, d + 0.2);
    mass(k, silver, 0, h + 1.5, 0, w * 0.56, 3.2, d * 0.56);
    nameBoard(k, '會達中心', 0, 5.2, d / 2 + 0.18, Math.min(w - 0.4, 8.0), 1.3);
  });
}

/** Wayland C&I Building (`匯倫工商業大廈`, 131–132 CRW, 20 storeys) with ground-floor dried seafood shops. */
export function waylandBuilding(k: GeometryBuilder, site: Plot) {
  const [, , h, levels, x, z, w, d, ry] = site;
  const fx = x + (Math.sin(ry) * d) / 2;
  const fz = z + (Math.cos(ry) * d) / 2;
  const base = groundY(fx, fz);
  const beige = paint('#d9c8ac', 0.78, 0.04);
  const brown = paint('#6f4c3c', 0.74, 0.08);
  k.at(x, base, z, ry, () => {
    const podH = 6.2;
    mass(k, beige, 0, -10, 0, w, podH + 10, d);
    mass(k, brown, 0, 4.42, d / 2 + 0.42, w + 0.2, 0.32, 0.92);
    const shops = [
      { name: '友棧海味', category: 'seafood', variant: 0, awning: '#1a4b3c', road: 'DVR' as const, side: -1 },
      { name: '華興海味', category: 'seafood', variant: 1, awning: '#a32b22', road: 'DVR' as const, side: -1 },
    ];
    const span = w / shops.length;
    for (let i = 0; i < shops.length; i++) {
      const u = (i + 0.5) * span - w / 2;
      const [px, py, pz] = k.world(u, 0, d / 2 + 0.12);
      const localFloor = groundY(px, pz) - py;
      k.at(u, localFloor, d / 2 + 0.12, 0, () => {
        fixedShop(k, span, shops[i]);
        driedGoods(k, span, 'seafood', 80 + i);
      });
    }
    const shaftH = h - podH;
    const pitch = shaftH / Math.max(14, levels - 2);
    mass(k, fac(hex('#d9c8ac'), 0.29, 0.66, 0, w / 5, pitch, w / 5 - 0.5, pitch * 0.55), 0, podH, 0, w, shaftH, d);
    // Rear Connaught Road West (-z) glazed lobby & entrance canopy so the wider block has two real street fronts.
    k.at(0, 0, -d / 2, Math.PI, () => {
      k.box(glass, 0, 0.15, 0.06, w - 1.6, 4.1, 0.12);
      for (let mx = -w / 2 + 1.8; mx <= w / 2 - 1.8; mx += 2.8) {
        k.box(metal('#5a463a'), mx, 0.15, 0.12, 0.14, 4.1, 0.12);
      }
      mass(k, brown, 0, 4.42, 0.42, w + 0.2, 0.32, 0.92);
      k.box(warm, 0, 4.35, 0.62, w - 1.4, 0.07, 0.12);
    });
    for (let y = podH; y < h; y += pitch * 2) {
      mass(k, brown, 0, y, 0, w + 0.12, 0.24, d + 0.12);
    }
    mass(k, brown, 0, h, 0, w + 0.2, 1.0, d + 0.2);
    nameBoard(k, '匯倫工商業大廈', 0, 4.8, d / 2 + 0.16, Math.min(w - 0.6, 10.2), 1.15);
  });
}

/** Upper Lascar Row (`摩羅上街`) / Cat Street Market (`摩羅街市場`) antique stalls beside Man Mo Temple. */
export function catStreetMarket(k: GeometryBuilder, site: Plot) {
  const [, , h, , x, z, w, d, ry] = site;
  const fx = x + (Math.sin(ry) * d) / 2;
  const fz = z + (Math.cos(ry) * d) / 2;
  const base = groundY(fx, fz);
  const greenCanopy = paint('#245a44', 0.72, 0.08);
  const wood = paint('#7a4e2f', 0.85, 0.02);
  const brassCurio = metal('#c89c3e', 0.35, 0.75);
  k.at(x, base, z, ry, () => {
    mass(k, cream, 0, -10, 0, w, h + 10, d);
    mass(k, greenCanopy, 0, 4.4, 0, w + 0.35, 0.4, d + 0.35);
    mass(k, greenCanopy, 0, h, 0, w + 0.4, 0.55, d + 0.4);
    // Shuttered upper heritage windows on both front and rear walls.
    for (const s of [-1, 1]) {
      for (let ix = -2; ix <= 2; ix++) {
        k.box(greenTile, ix * 1.9, 5.4, s * (d / 2 + 0.06), 1.1, 2.0, 0.12);
      }
      if (s < 0) {
        k.box(glass, 0, 0.3, -d / 2 - 0.05, w - 1.4, 3.6, 0.12);
        for (let ix = -2; ix <= 2; ix++) k.box(steel, ix * 1.8, 0.3, -d / 2 - 0.1, 0.12, 3.6, 0.12);
      }
    }
    const [px, py, pz] = k.world(0, 0, d / 2 + 0.12);
    const localFloor = groundY(px, pz) - py;
    k.at(0, localFloor, d / 2 + 0.12, 0, () => {
      fixedShop(k, Math.min(w - 0.6, 8.6), {
        name: '摩羅街古玩行',
        category: 'general',
        awning: '#245a44',
        road: 'HOLLY',
        side: 1,
      });
    });
    // Row of green-canopy Cat Street antique display tables flanking the storefront.
    for (const sx of [-w / 2 - 1.3, w / 2 + 1.3]) {
      const [tx, , tz] = k.world(sx, 0, d / 2 - 0.6);
      k.at(sx, groundY(tx, tz) - base, d / 2 - 0.6, 0, () => {
        mass(k, wood, 0, 0, 0, 1.8, 0.78, 1.0);
        k.box(brassCurio, -0.4, 0.78, 0, 0.32, 0.42, 0.32);
        k.box(cream, 0.35, 0.78, 0, 0.28, 0.36, 0.28);
        mass(k, greenCanopy, 0, 2.45, 0, 2.2, 0.18, 1.6);
        k.box(steel, -0.9, 0, 0, 0.06, 2.45, 0.06);
        k.box(steel, 0.9, 0, 0, 0.06, 2.45, 0.06);
      });
    }
    nameBoard(k, '摩羅上街', 0, 4.9, d / 2 + 0.22, Math.min(w - 0.6, 6.2), 1.0);
  });
}
