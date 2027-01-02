import { type GeometryBuilder, hex } from '../../core/geometry/geometry-builder';
import { along, clearOfStory } from '../../logic/shops';
import { solid } from '../colliders';
import { groundY, roadName, roadsNear, terrainY } from '../layout';
import { paint, steps } from './arch';
import type { Footprint } from './city';
import { fac, metal } from './facade';
import { nameBoard } from './name-board';
import { bays, fixedShop, type FixedShop } from './shopfronts';
import { civic, mass } from './western-civic';
import { STREET_SITES, type Plot } from './western-sites';

const stoneCap = paint('#a99f8a');
const glass = paint('#203f50', 0.25, 0.4);
const rail = metal('#8e9792');
const light = paint('#ffe5b3', 0.5, 0, 1.4);
// Ground-floor order along the descending bend, from the survey on
// Hill Road and the shop addresses at 25 and 27-37 Hill Road.
const hillShops: Record<string, FixedShop[]> = {
  新安大樓: [
    { name: '山道冰室', category: 'cha-chaan-teng', awning: '#134636' },
    { name: '759阿信屋', category: 'convenience' },
    { name: '東海堂', category: 'bakery' },
  ],
  兆禧閣: [
    { name: '暢和麵家', category: 'cha-chaan-teng', awning: '#9e2027' },
    { name: 'SoulFree', category: 'coffee' },
  ],
  豐林大廈: [
    { name: 'Paper Max', category: 'general' },
    { name: 'Yan Ngai', category: 'general', variant: 1 },
  ],
};
const entryNames: Record<string, string> = {
  香港商業中心: '香港商業中心',
  曉譽: '曉譽',
  景輝大廈第一座: '景輝大廈',
  太平洋廣場: '太平洋廣場',
  維壹: '維壹',
  翰林峰: '翰林峰',
  '山景園第１－４座': '山景園',
  學士臺第２座: '學士臺',
  翰林軒第１座: '翰林軒',
  羲皇臺第一座: '羲皇臺',
  香港JEN酒店: '香港JEN酒店',
  廣豐臺第一座: '廣豐臺',
  學林雅軒: '學林雅軒',
  怡景花園第1座: '怡景花園',
  聖士提反堂: '聖士提反堂',
  尚瓏: '尚瓏',
};

function podium(k: GeometryBuilder, site: Plot, h: number) {
  const [name, , , , , , w, , ry, , , tile, street, side] = site;
  const trim = paint(tile),
    sign = entryNames[name];
  const row = hillShops[name];
  const count = row?.length ?? (street ? Math.max(1, Math.round(w / 4.12)) : 1);
  const span = w / count;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * span - w / 2;
    const left = k.world(u - span * 0.45, 0, 0.09);
    const [x, y, z] = k.world(u, 0, 0.09);
    const right = k.world(u + span * 0.45, 0, 0.09);
    const floor = Math.max(groundY(left[0], left[2]), groundY(x, z), groundY(right[0], right[2])) - y;
    const n = street && roadsNear(x, z, 18).find((p) => roadName(p.road, p.i).id === street);
    if (row) {
      k.at(u, floor, 0.16, 0, () => {
        const shop = row[i];
        const fromHill = name !== '豐林大廈';
        const surround = paint(i === 0 ? '#ece0c3' : '#505654');
        mass(k, surround, 0, -0.86, -0.13, span, 5.32, 0.23);
        fixedShop(k, span, { ...shop, road: fromHill ? 'HUP' : 'PFN', side: -1 });
        if (fromHill) {
          // The uphill jamb meets the paving. Step the sill back down towards the lower shop.
          const [px, py, pz] = k.world(-span / 2 + 0.3, 0, 0.4);
          const top = Math.max(0.1, groundY(px, pz) - py);
          const risers = Math.max(2, Math.ceil(top / 0.18) + 1);
          for (let j = 0; j < risers; j++) {
            const end = top - 0.177 * j,
              width = span - 0.25 - j * 0.24;
            mass(k, paint('#a29d93'), 0, -1.46, 0.325 + j * 0.25, width, 1.46 + end, 0.25);
            k.box(metal('#685f50'), 0, end - 0.04, 0.452 + j * 0.25, width - 0.1, 0.024, 0.014, 'nb');
          }
          // Stainless frames, transom, pull handles, and the recessed return at the entrance.
          const door = span * 0.19;
          for (const dx of [door - 0.68, door + 0.68]) {
            k.box(rail, dx, top, 0.039, 0.059, 3.26 - top, 0.088);
            k.box(rail, dx, top + 0.86, 0.097, 0.033, 0.56, 0.088);
          }
          k.box(rail, door, Math.min(top + 2.14, 3.07), 0.046, 1.36, 0.065, 0.073);
          if (name === '兆禧閣') {
            const ink = paint(i === 0 ? '#94291c' : '#3d484b');
            for (let m = 0; m < 3; m++) k.box(ink, -span * 0.34 + 0.56 * m, top + 0.51, 0.061, 0.5, 0.7, 0.09);
            for (let m = 0; m < 3; m++)
              for (let q = 0; q < 4; q++)
                k.box(stoneCap, -span * 0.34 + 0.56 * m, top + 0.65 + q * 0.125, 0.113, 0.34, 0.037, 0.02, 'nb');
          }
        }
        for (const s of [-1, 1]) {
          mass(k, trim, s * (span / 2 - 0.11), -0.49, 0.12, 0.22, 5.12, 0.33);
          for (let j = 0; j < 4; j++) k.box(rail, s * (span / 2 - 0.11), 0.22 + j * 0.2, 0.3, 0.19, 0.028, 0.03);
        }
        mass(k, stoneCap, 0, 4.46, 0.48, span, 0.24, 1.24);
        k.box(light, 0, 4.39, 0.87, span - 0.23, 0.085, 0.069);
        if (i === 0) for (let j = 0; j < 4; j++) k.box(rail, -span * 0.31, 4.81 + j * 0.146, 0.18, 2, 0.06, 0.08);
      });
    } else if (
      street &&
      n &&
      side &&
      n.side === side &&
      (street === 'PFL' || clearOfStory(x, z)) &&
      Math.abs(floor) < 1.5
    ) {
      bays.push({
        road: street,
        side,
        at: along(street, x, z),
        x,
        y: y + floor,
        z,
        ry,
        width: span,
        paint: tile,
        surveyOnly: street !== 'WAT',
        awning: i % 2 ? tile : undefined,
      });
    } else {
      const width = Math.min(4.8, span - 0.32);
      mass(k, glass, u, floor - 0.25, 0.068, width, 3.68, 0.14);
      for (const j of [-0.48, -0.23, 0, 0.23, 0.48]) k.box(rail, u + width * j, floor, 0.14, 0.076, 3.47, 0.08);
      mass(k, trim, u, floor + 3.35, 0.16, width, 0.81, 0.25);
      k.box(light, u, floor + 3.28, 0.19, width - 0.12, 0.055, 0.11);
    }
  }
  if (h > 6.5) {
    k.box(glass, 0, 4.83, 0.081, w - 0.43, h - 5, 0.19);
    for (let x = 0.63 - w / 2; x < w / 2; x += 1.35) k.box(rail, x, 4.8, 0.23, 0.093, h - 4.8, 0.19);
    if (name === '香港商業中心') {
      for (const m of [-1, 1]) k.box(metal('#2f6a5c'), m * w * 0.33, 4.89, 0.26, 0.56, h - 4.94, 0.44);
      k.box(paint('#c77b68'), 0, 0.1, 0.06, w - 0.12, 4.5, 0.12);
      nameBoard(k, '一田超市', -w * 0.28, 6.2, 0.56, 4.4, 0.86);
    }
  }
  if (street || sign) {
    mass(k, trim, 0, 4.53, 0.46, w, 0.27, 1.04);
    k.box(light, 0, 4.47, 0.76, w - 0.47, 0.08, 0.13);
    if (sign) nameBoard(k, sign, 0, street ? 5.22 : 3.39, 0.36, Math.min(w - 0.3, 8.2), 1.04);
  }
}

// Third Street 204, 206 and 208. The upper ground floor has its own
// way in from the bend. The day centre opens onto the lower pavement.
function yukMingPodium(k: GeometryBuilder, first: boolean, w: number, d: number) {
  const facing = paint('#e0d4c1'),
    green = metal('#286155'),
    tile = paint('#926353');
  const ledge = 4.8;
  const slimWindow = (x: number, y: number, z: number, width: number) => {
    mass(k, glass, x, y, z, width, 2.72, 0.17);
    for (let n = -2; n <= 2; n++) k.box(rail, x + (width * n) / 4.1, y, z + 0.095, 0.053, 2.72, 0.085);
    k.box(green, x, y + 2.12, z + 0.106, width, 0.064, 0.095);
    mass(k, facing, x, y - 0.19, z + 0.08, width + 0.17, 0.19, 0.42);
  };
  for (const side of [-1, 1]) {
    const x = side * w * 0.239;
    slimWindow(x, 0.32, 0.036, w * 0.435);
    slimWindow(x, ledge + 0.25, 0.036, w * 0.436);
    mass(k, tile, side * (w / 2 - 0.18), -1, 0.14, 0.36, 9.26, 0.38);
  }
  mass(k, tile, 0, 4.53, 0.46, w, 0.27, 1.04);
  k.box(light, 0, 4.47, 0.69, w - 0.3, 0.075, 0.16);
  mass(k, facing, 0, 7.54, 0.35, w, 0.89, 0.87);
  mass(k, tile, 0, 8.43, 0.38, w, 0.16, 1);
  // The gallery turns the west corner above the rising road.
  if (first) {
    k.at(w / 2, 0, -d / 2, Math.PI / 2, () => {
      for (const x of [-2.93, 2.93]) slimWindow(x, 5.41, 0.031, 5.28);
      mass(k, facing, 0, 4.57, 0.19, d, 0.43, 0.56);
      mass(k, tile, 0, 8.28, 0.2, d, 0.31, 0.63);
      nameBoard(k, '香港西區浸信會長者鄰里中心', 0, 7.73, 0.53, 9.1, 1.03);
      for (let i = 0; i < 6; i++) mass(k, green, 3.5, 3.55 + i * 0.115, 0.12, 3.69, 0.062, 0.24);
    });
    nameBoard(k, '明愛賽馬會石塘咀青少年綜合服務', -0.46, 7.44, 0.83, 10.25, 0.95);
    nameBoard(k, '毓明閣', 0, 3.39, 0.36, 6.21, 1.04);
    mass(k, stoneCap, -1.1, -1.25, 1.48, 8.67, 1.32, 3.07);
    mass(k, facing, 2.58, ledge - 0.31, 1.43, 1.72, 0.31, 2.86);
    for (const dx of [2, 3.18]) mass(k, tile, dx, -1, 1.82, 0.23, 5.51, 0.23);
    k.at(-5.3, 0.07, 1.92, -Math.PI / 2, () => {
      const run = 7.04,
        rise = ledge - 0.07;
      steps(k, 1.54, rise, run, stoneCap);
      for (let j = 0; j < 28; j++) {
        const t = (j + 0.5) / 28;
        solid(k, 0, -0.29, -t * run, 1.54, 0.23 + t * rise, run / 28);
      }
      for (const side of [-1, 1]) {
        const u = side * 0.83;
        for (let j = 0; j <= 14; j++) k.box(green, u, (rise * j) / 14, (-run * j) / 14, 0.055, 1.09, 0.063);
        for (const h of [0.56, 0.96])
          k.sheet(green, [u, h, 0], [u, h + rise, -run], [u, h + rise + 0.054, -run], [u, h + 0.054, 0]);
      }
    });
    mass(k, green, 2.58, ledge, 2.81, 1.72, 1.08, 0.1);
  } else {
    nameBoard(k, '譚杜佩珍日託嬰兒園', 0, 3.29, 0.45, 8.64, 1.12);
    mass(k, stoneCap, 0, -1.1, 1.31, w, 1.21, 2.7);
    for (const side of [-1, 1]) {
      mass(k, tile, side * 3.96, 0.1, 2.28, 3.75, 0.56, 0.68);
      for (let j = -3; j <= 3; j++)
        mass(
          k,
          paint(j % 2 ? '#526e39' : '#527542'),
          side * 3.96 + j * 0.49,
          0.62,
          2.28,
          0.51,
          0.29 + (j % 2) * 0.075,
          0.51,
        );
    }
  }
}

function buildSite(k: GeometryBuilder, site: Plot, plots: Footprint[]) {
  const [name, surveyId, h, levels, x, z, w, d, ry, kind, wall, tile, street] = site;
  const fx = x + (Math.sin(ry) * d) / 2,
    fz = z + (Math.cos(ry) * d) / 2;
  // The lower hall stands on the stone platform at the top of the steps.
  const base = kind === 'temple' ? 18.53 : groundY(fx, fz);
  plots.push({ x, z, w, d, ry, h, surveyId });
  k.at(x, base, z, ry, () => {
    const stone = paint(wall),
      trim = paint(tile);
    if (['school', 'market', 'church', 'paul', 'temple'].includes(kind)) {
      civic(k, site, stone, trim);
      return;
    }
    const yukMing = name.startsWith('毓明閣');
    const office = kind === 'office' || kind === 'blade',
      old = kind === 'walk' || kind === 'band',
      open = kind === 'balcony';
    const plinth = yukMing ? 8.62 : office ? 9.3 : hillShops[name] || (street && entryNames[name]) ? 7.2 : 4.83;
    // Keep the lowest window sill above the uphill shoulder, even across a corner.
    let lift = Math.max(0, terrainY(x, z) - base);
    let deep = 16;
    for (const dx of [-w / 2, w / 2])
      for (const dz of [-d / 2, d / 2]) {
        const [a, , b] = k.world(dx, 0, dz);
        lift = Math.max(lift, terrainY(a, b) - base);
        deep = Math.max(deep, base - terrainY(a, b) + 2);
      }
    const rise = Math.min(h - 4, Math.max(plinth, lift + 1));
    const floors = Math.max(1, levels - Math.round(rise / (h / levels)));
    const pitch = (h - rise) / floors;
    mass(k, { mat: 'concrete', c: hex(wall) }, 0, -deep, 0, w, rise + deep, d);
    k.at(0, 0, d / 2, 0, () => (yukMing ? yukMingPodium(k, name === '毓明閣第一座', w, d) : podium(k, site, rise)));
    const columns = Math.max(2, Math.round(w / (office ? 1.64 : old ? 2.33 : 2.76))),
      cell = w / columns;
    mass(
      k,
      fac(
        hex(wall),
        0.24,
        0.72,
        0,
        cell,
        pitch,
        cell * (office ? 0.94 : old ? 0.81 : 0.68),
        pitch * (office ? 0.76 : 0.52),
      ),
      0,
      rise,
      0,
      w,
      h - rise,
      d,
    );
    for (const side of [-1, 1])
      k.at(0, rise, (side * d) / 2, side < 0 ? Math.PI : 0, () => {
        if (office || kind === 'rib') {
          for (let j = 0; j <= columns; j++)
            k.box(
              trim,
              ((j - columns / 2) * (w - 0.26)) / columns,
              0,
              0.09,
              office ? 0.11 : 0.23,
              h - rise,
              kind === 'blade' ? 0.55 : 0.23,
            );
        }
        if (kind === 'bay') {
          for (const s of [-1, 1]) {
            const dx = s * w * 0.26,
              span = w * 0.31;
            mass(
              k,
              fac(hex(wall), 0.26, 0.64, 0, span / 2, pitch, span * 0.42, pitch * 0.61),
              dx,
              0,
              0.23,
              span,
              h - rise,
              0.56,
            );
            k.box(trim, dx - s * span * 0.48, 0, 0.55, 0.12, h - rise, 0.13);
          }
        }
        for (let i = 0; i < floors; i++) {
          const y = i * pitch;
          if (yukMing) {
            for (const s of [-1, 1]) {
              const dx = s * w * 0.26;
              k.box(stone, dx, y, 0.36, w * 0.35, 0.19, 0.81, 'n');
              k.box(trim, dx, y + 0.19, 0.63, w * 0.32, 0.13, 0.24, 'n');
              if (i < 12) {
                k.box(rail, dx + s * 0.92, y + 0.34, 0.74, 0.79, 0.46, 0.52, 'n');
                if (i === 0) solid(k, dx + s * 0.92, y + 0.34, 0.74, 0.79, 0.46, 0.52);
                k.box(glass, dx + s * 0.92, y + 0.38, 1.01, 0.61, 0.34, 0.04, 'n');
              }
            }
          } else if (open) {
            const reach = levels <= 5 ? 0.79 : 0.62;
            k.box(stone, 0, y, reach / 2, w - 0.4, 0.18, reach, 'n');
            k.box(trim, 0, y + 0.18, reach - 0.04, w - 0.49, 0.64, 0.11, 'n');
            k.box(rail, 0, y + 0.92, reach - 0.03, w - 0.47, 0.066, 0.11);
            if (i === 0) solid(k, 0, y, reach / 2, w - 0.4, 0.18, reach);
          } else if (old || i % 4 === 0)
            k.box(i % 3 === 0 ? trim : stone, 0, y, 0.12, w, 0.19, kind === 'bay' ? 0.83 : 0.32, 'n');
          if (!office && !open && !yukMing && i < 11) {
            const a = ((i % columns) - (columns - 1) / 2) * cell;
            k.box(rail, a, y + 0.24, 0.27, 0.76, 0.44, 0.44, 'n');
            if (i === 0) solid(k, a, y + 0.24, 0.27, 0.76, 0.44, 0.44);
            k.box(trim, a, y + 0.32, 0.501, 0.63, 0.29, 0.04, 'nb');
          }
        }
        if (old) for (const s of [-1, 1]) k.box(rail, s * (w / 2 - 0.25), 0, 0.18, 0.11, h - rise, 0.14);
      });
    mass(k, trim, 0, h, 0, w + 0.35, 0.44, d + 0.36);
    mass(k, stone, 0, h + 0.44, 0, Math.min(7, w * 0.39), old ? 1.8 : 2.6, d * 0.45);
    if (yukMing) {
      for (const s of [-1, 1]) {
        mass(k, stone, s * w * 0.26, h + 0.44, 0, w * 0.31, 1.34, d * 0.71);
        mass(k, trim, s * w * 0.26, h + 1.78, 0, w * 0.31 + 0.17, 0.26, d * 0.76);
      }
    }
    if (name === '維港峰' || name === '維壹')
      for (const s of [-1, 1]) mass(k, trim, w * 0.37 * s, h + 0.44, 0, 0.38, 4.6, d * 0.82);
  });
}
/** Compact MTR entrance pavilions for HKU Station Exits B1 (Whitty St) and B2 (Hill Rd).
 * Built inside westernDistrict so buildStations() keeps its exact transit.test.ts sign contract. */
function hkuExitsB(k: GeometryBuilder) {
  const terracotta = paint('#d58660');
  const grey = paint('#949e9e');
  const trim = metal('#343f47', 0.4, 0.6);
  const glazing = paint('#98c9cf', 0.25, 0.42);
  for (const [sign, x, z, ry] of [
    ['香港大學站 B1', -66.0, -135.5, Math.PI + 0.1],
    ['香港大學站 B2', -164.0, -149.5, Math.PI + 0.25],
  ] as const) {
    const base = groundY(x, z);
    k.at(x, base, z, ry, () => {
      mass(k, grey, 0, -2.5, 0, 4.6, 5.2, 2.8);
      mass(k, terracotta, 0, 2.7, 0, 4.6, 1.8, 2.8);
      mass(k, trim, 0, 4.5, 0, 4.8, 0.22, 3.0);
      k.box(glazing, 0, 0.1, 1.44, 3.6, 2.4, 0.12);
      k.box(trim, 0, 2.72, 1.95, 4.7, 0.16, 1.0);
      nameBoard(k, sign, 0, 3.15, 1.52, 4.3, 0.88);
    });
  }
}

export function westernDistrict(k: GeometryBuilder, plots: Footprint[]) {
  for (const site of STREET_SITES) buildSite(k, site, plots);
  hkuExitsB(k);
}
