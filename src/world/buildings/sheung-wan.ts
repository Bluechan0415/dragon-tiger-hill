/** Procedural buildings for Sheung Wan east of Eastern Street to Western Market.
 * Dispatches bespoke landmarks (High Street granite arcade, Queen's Terrace,
 * Queen Street Cooked Food Market, Sheung Wan Municipal Services Building,
 * Man Mo Temple & Lit Shing Kung, ibis HK Central & Sheung Wan, Midland Plaza,
 * Motto by Hilton SoHo, Wui Tat Centre, Wayland C&I Building, Upper Lascar Row),
 * builds Shun Tak Centre / HK–Macau Ferry Terminal / Infinitus Plaza, and dresses
 * street-level shopfronts with 3D dried seafood & apothecary displays.
 * Footprints use © OpenStreetMap contributors (ODbL 1.0). */
import { type GeometryBuilder, hex } from '../../core/geometry/geometry-builder';
import { solid } from '../colliders';
import { groundY, terrainY } from '../layout';
import { paint } from './arch';
import type { Footprint } from './city';
import { driedGoods } from './dried-goods';
import { fac, metal } from './facade';
import {
  catStreetMarket,
  highStreetComplex,
  ibisHongKong,
  manMoTemple,
  midlandPlaza,
  mottoSoHo,
  queenStreetMarket,
  queensTerrace,
  sheungWanMunicipal,
  waylandBuilding,
  wuiTatCentre,
} from './sheung-wan-landmarks';
import { SHEUNG_WAN } from './sheung-wan-sites';
import { fixedShop, type FixedShop } from './shopfronts';
import { shunTak } from './shun-tak';
import { mass } from './western-civic';
import type { Plot } from './western-sites';

const glass = paint('#203f50', 0.25, 0.4);
const warmGlass = paint('#c7a774', 0.45, 0.12, 0.55);
const shutter = metal('#7c8582', 0.55, 0.42);
const rail = metal('#8e9792');
const stoneCap = paint('#a99f8a');
const light = paint('#ffe5b3', 0.5, 0, 1.4);

const AWNING_PALETTE = ['#9b221d', '#1d4c3b', '#164b7d', '#8c4b23', '#2d5c4e', '#7f241c'];

const LANDMARK_NAMES = new Set([
  '西營盤社區綜合大樓',
  '帝后華庭一座',
  '帝后華庭二座',
  '帝后華庭三座',
  '皇后街熟食市場',
  '上環市政大廈',
  '文武廟',
  '善德宮',
  '宜必思香港中上環酒店',
  '中源廣場',
  '香港蘇豪希爾頓摩庭酒店',
  '會達中心',
  '匯倫工商業大廈',
  '摩羅街市場',
]);

type SheungWanRoad = NonNullable<FixedShop['road']>;

/** Verified Sheung Wan shopfronts keyed by building name (each sign rendered strictly once). */
const SHEUNG_WAN_SHOPS: Record<string, (FixedShop & { road: SheungWanRoad; side: number })[]> = {
  // Des Voeux Road West (海味街)
  同興泰記樓: [{ name: '同興泰記海味', category: 'seafood', variant: 0, awning: '#91201d', road: 'DVR', side: 1 }],
  均成大廈: [
    { name: '均成辦館', category: 'general', variant: 0, awning: '#1c4a6b', road: 'DVR', side: 1 },
    { name: '海昌號', category: 'seafood', variant: 1, awning: '#87241e', road: 'DVR', side: 1 },
  ],
  元成樓: [{ name: '元成行', category: 'seafood', variant: 0, awning: '#6f2c1f', road: 'DVR', side: 1 }],
  海昌樓: [
    { name: '同德海味', category: 'seafood', variant: 1, awning: '#244c44', road: 'DVR', side: 1 },
    { name: '裕和臘味', category: 'roast-meat', variant: 0, awning: '#8c1e1b', road: 'DVR', side: 1 },
  ],
  普頓臺: [
    { name: '惠康 普頓臺', category: 'supermarket', variant: 0, awning: '#c8102e', road: 'DVR', side: 1 },
    { name: '上海商業銀行 上環', category: 'bank', variant: 0, awning: '#164b7d', road: 'DVR', side: 1 },
  ],
  永勝大廈: [
    { name: '林奇苑茶行', category: 'chinese-medicine', variant: 0, awning: '#1d4c3b', road: 'DVR', side: 1 },
    { name: '裕生海味', category: 'seafood', variant: 0, awning: '#9b221d', road: 'DVR', side: 1 },
  ],
  干諾中心: [{ name: '海安咖啡室', category: 'cha-chaan-teng', variant: 0, awning: '#1b473a', road: 'DVR', side: -1 }],
  西區商業大廈: [
    { name: '中國銀行(香港) 皇后大道西', category: 'bank', variant: 1, awning: '#9e1b28', road: 'DVR', side: -1 },
  ],
  // Ko Shing Street (藥材街)
  泰發大廈: [
    { name: '源吉林甘和茶', category: 'chinese-medicine', variant: 1, awning: '#1d4b37', road: 'KOS', side: 1 },
  ],
  恆昌泰大廈: [
    { name: '高陞藥材行', category: 'chinese-medicine', variant: 0, awning: '#9c1f1c', road: 'KOS', side: 1 },
  ],
  立寶大廈: [
    { name: '位元堂 上環', category: 'chinese-medicine', variant: 0, awning: '#7b1c1a', road: 'KOS', side: -1 },
  ],
  陞寶大廈: [{ name: '余仁生 上環', category: 'pharmacy', variant: 1, awning: '#8f201d', road: 'KOS', side: -1 }],
  // Bonham Strand West & Wing Lok Street (參茸燕窩街)
  金日集團中心: [
    { name: '恆昌隆參茸行', category: 'chinese-medicine', variant: 0, awning: '#234739', road: 'BSW', side: -1 },
  ],
  南北行商業中心: [
    { name: '生記粥品專家', category: 'cha-chaan-teng', variant: 1, awning: '#a6201c', road: 'BSW', side: -1 },
  ],
  盤谷銀行大廈: [{ name: '蓮香居', category: 'restaurant', variant: 0, awning: '#7a221c', road: 'BSW', side: 1 }],
  永德商業中心: [{ name: '永利威', category: 'general', variant: 1, awning: '#6e1e1c', road: 'BSW', side: -1 }],
  永富商業大廈: [
    { name: '永合成茶餐廳', category: 'cha-chaan-teng', variant: 0, awning: '#b02420', road: 'WILK', side: -1 },
  ],
  喜利商業大廈: [{ name: '瑞記咖啡', category: 'coffee', variant: 1, awning: '#1e523f', road: 'WLE', side: -1 }],
  // Queen's Road W / C & Hollywood Road (古董街)
  和富樓: [{ name: '平記餐廳', category: 'cha-chaan-teng', variant: 0, awning: '#23684a', road: 'QRW', side: -1 }],
  新成大廈: [
    { name: '海味街參茸行', category: 'seafood', variant: 0, awning: '#7f241c', road: 'QRW', side: -1 },
    { name: '文華藥行', category: 'pharmacy', variant: 0, awning: '#1e694d', road: 'QRW', side: -1 },
  ],
  大皇大廈: [{ name: '南貨雜貨號', category: 'general', variant: 0, awning: '#28453d', road: 'QRW', side: -1 }],
  偉利大廈: [
    { name: '恒生銀行 上環', category: 'bank', variant: 0, awning: '#0c6b4d', road: 'QRC', side: 1 },
    { name: '滙豐銀行 上環', category: 'bank', variant: 1, awning: '#b81d24', road: 'QRC', side: 1 },
  ],
  荷李活商業中心: [
    { name: '荷李活古董坊', category: 'general', variant: 1, awning: '#2c3734', road: 'HOLLY', side: -1 },
  ],
};

function dispatchLandmark(k: GeometryBuilder, site: Plot) {
  const name = site[0];
  if (name === '西營盤社區綜合大樓') highStreetComplex(k, site);
  else if (name.startsWith('帝后華庭')) queensTerrace(k, site);
  else if (name === '皇后街熟食市場') queenStreetMarket(k, site);
  else if (name === '上環市政大廈') sheungWanMunicipal(k, site);
  else if (name === '宜必思香港中上環酒店') ibisHongKong(k, site);
  else if (name === '中源廣場') midlandPlaza(k, site);
  else if (name === '香港蘇豪希爾頓摩庭酒店') mottoSoHo(k, site);
  else if (name === '會達中心') wuiTatCentre(k, site);
  else if (name === '匯倫工商業大廈') waylandBuilding(k, site);
  else if (name === '摩羅街市場') catStreetMarket(k, site);
  else manMoTemple(k, site);
}

/** True for heritage/school/hospital/Mid-Levels residential blocks that should have lobby bays, not shophouses. */
function isInstitutional(name: string) {
  return /醫院|學校|小學|康復中心|會所|教堂|聖馬太|羅便臣道|柏道|寶恒苑|嘉威花園|yoo 18|應彪大廈|豫苑|徐大統|余李慕芬|李曹秀群|李兆忠|楊國璋|鶴堅士|百週年|東華/.test(
    name,
  );
}

function groundFrontage(k: GeometryBuilder, site: Plot, h: number, seed: number) {
  const [name, , , , x, z, w, , , , , tile] = site;
  const trim = paint(tile);
  const shops = SHEUNG_WAN_SHOPS[name];
  if (shops) {
    const span = w / shops.length;
    for (let i = 0; i < shops.length; i++) {
      const u = (i + 0.5) * span - w / 2;
      // Use the highest ground point across the bay width so sill clearance stays above pavement.
      const left = k.world(u - span * 0.45, 0, 0.2);
      const mid = k.world(u, 0, 0.2);
      const right = k.world(u + span * 0.45, 0, 0.2);
      const floor = Math.max(groundY(left[0], left[2]), groundY(mid[0], mid[2]), groundY(right[0], right[2])) - mid[1];
      const shop = shops[i];
      k.at(u, floor, 0.14, 0, () => {
        mass(k, paint('#e5dcc8'), 0, -0.8, -0.16, span, 5.1, 0.16);
        fixedShop(k, span, shop);
        if (shop.category === 'seafood' || shop.category === 'chinese-medicine') {
          driedGoods(k, span, shop.category, seed + i * 7);
        }
        mass(k, stoneCap, 0, 4.46, 0.44, span, 0.24, 1.05);
        k.box(light, 0, 4.39, 0.72, span - 0.24, 0.08, 0.08);
      });
    }
    return;
  }

  // Upgrade commercial/tenement ground floors in Sheung Wan to lively HK shophouses (awnings,
  // ceramic piers, warm lit displays, roller shutters & dried seafood / apothecary street displays).
  const isStreetCommercial = !isInstitutional(name) && z < -60;
  const count = Math.max(1, Math.round(w / 4.2));
  const span = w / count;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * span - w / 2;
    const [wx, wy, wz] = k.world(u, 0, 0.09);
    const floor = groundY(wx, wz) - wy;
    const width = Math.max(1.2, Math.min(4.6, span - 0.34));
    if (isStreetCommercial) {
      const bayClosed = (seed + i) % 5 === 4;
      mass(
        k,
        bayClosed ? shutter : (seed + i) % 2 === 0 ? warmGlass : glass,
        u,
        floor - 0.25,
        0.068,
        width,
        3.65,
        0.14,
      );
      for (const j of [-0.48, 0.48]) k.box(trim, u + width * j, floor, 0.14, 0.16, 3.65, 0.14);
      if (bayClosed) {
        for (let sy = 0.3; sy < 3.2; sy += 0.35) k.box(rail, u, floor + sy, 0.15, width - 0.1, 0.035, 0.04);
      } else {
        const awning = paint(AWNING_PALETTE[(seed + i) % AWNING_PALETTE.length], 0.72, 0.04);
        k.sheet(
          awning,
          [u - width * 0.48, floor + 2.8, 0.92],
          [u + width * 0.48, floor + 2.8, 0.92],
          [u + width * 0.48, floor + 3.28, 0.14],
          [u - width * 0.48, floor + 3.28, 0.14],
        );
        // Add real 3D dried seafood / apothecary crates in the core Sheung Wan trade corridor.
        if (x >= 366 && x <= 740 && z >= -298 && z <= -185 && (seed + i) % 3 === 0) {
          k.at(u, floor, 0.14, 0, () => {
            driedGoods(k, width, (seed + i) % 2 === 0 ? 'seafood' : 'chinese-medicine', seed + i * 3);
          });
        }
      }
      mass(k, trim, u, floor + 3.35, 0.16, width + 0.1, 0.75, 0.24);
      k.box(light, u, floor + 3.28, 0.19, Math.max(0.8, width - 0.14), 0.055, 0.11);
    } else {
      mass(k, glass, u, floor - 0.25, 0.068, width, 3.65, 0.14);
      for (const j of [-0.46, -0.22, 0, 0.22, 0.46]) k.box(rail, u + width * j, floor, 0.14, 0.072, 3.45, 0.08);
      mass(k, trim, u, floor + 3.35, 0.16, width, 0.75, 0.24);
      k.box(light, u, floor + 3.28, 0.19, Math.max(0.8, width - 0.14), 0.055, 0.11);
    }
  }
  if (h > 6.5) {
    k.box(glass, 0, 4.83, 0.08, Math.max(1.0, w - 0.44), h - 5, 0.18);
    for (let lx = 0.65 - w / 2; lx < w / 2; lx += 1.45) k.box(rail, lx, 4.8, 0.22, 0.09, h - 4.8, 0.18);
  }
  mass(k, trim, 0, 4.53, 0.44, w, 0.27, 0.98);
  k.box(light, 0, 4.47, 0.72, Math.max(0.8, w - 0.46), 0.075, 0.12);
}

function buildLot(k: GeometryBuilder, site: Plot, plots: Footprint[], seed: number) {
  const [name, surveyId, h, levels, x, z, w, d, ry, kind, wall, tile] = site;
  plots.push({ x, z, w, d, ry, h, surveyId });
  if (LANDMARK_NAMES.has(name)) {
    dispatchLandmark(k, site);
    return;
  }
  const fx = x + (Math.sin(ry) * d) / 2;
  const fz = z + (Math.cos(ry) * d) / 2;
  const base = groundY(fx, fz);
  k.at(x, base, z, ry, () => {
    const stone = paint(wall);
    const trim = paint(tile);
    const office = kind === 'office' || kind === 'blade';
    const old = kind === 'walk' || kind === 'band';
    const open = kind === 'balcony';
    const plinth = office ? 9.0 : SHEUNG_WAN_SHOPS[name] ? 5.2 : 4.8;
    let lift = Math.max(0, terrainY(x, z) - base);
    for (const dx of [-w / 2, w / 2])
      for (const dz of [-d / 2, d / 2]) {
        const [a, , b] = k.world(dx, 0, dz);
        lift = Math.max(lift, terrainY(a, b) - base);
      }
    const rise = Math.min(h - 3.6, Math.max(plinth, lift + 1));
    const floors = Math.max(1, levels - Math.round(rise / Math.max(2.6, h / levels)));
    const pitch = (h - rise) / floors;

    mass(k, { mat: 'concrete', c: hex(wall) }, 0, -16, 0, w, rise + 16, d);
    k.at(0, 0, d / 2, 0, () => groundFrontage(k, site, rise, seed));
    // Dress side and rear ground-floor walls so corners never show blank grey concrete slabs.
    if (d >= 6) {
      for (const s of [-1, 1]) {
        k.box(glass, s * (w / 2 + 0.04), 0.25, 0, 0.12, Math.min(3.5, rise - 0.6), d - 1.2);
        for (let zOff = -d / 2 + 2.2; zOff < d / 2 - 1.2; zOff += 3.2) {
          k.box(rail, s * (w / 2 + 0.08), 0.25, zOff, 0.08, Math.min(3.5, rise - 0.6), 0.1);
        }
        mass(k, trim, s * (w / 2 + 0.12), Math.min(4.2, rise - 0.2), 0, 0.24, 0.28, d);
      }
    }
    if (w >= 5) {
      k.box(glass, 0, 0.25, -d / 2 - 0.04, w - 1.2, Math.min(3.5, rise - 0.6), 0.12);
      mass(k, trim, 0, Math.min(4.2, rise - 0.2), -d / 2 - 0.12, w, 0.28, 0.24);
    }

    const columns = Math.max(2, Math.round(w / (office ? 1.7 : old ? 2.4 : 2.8)));
    const cell = w / columns;
    mass(
      k,
      fac(
        hex(wall),
        0.27,
        0.72,
        0,
        cell,
        pitch,
        cell * (office ? 0.92 : old ? 0.8 : 0.68),
        pitch * (office ? 0.74 : 0.52),
      ),
      0,
      rise,
      0,
      w,
      h - rise,
      d,
    );
    for (const side of [-1, 1]) {
      k.at(0, rise, (side * d) / 2, side < 0 ? Math.PI : 0, () => {
        if (office || kind === 'rib') {
          for (let j = 0; j <= columns; j++) {
            k.box(
              trim,
              ((j - columns / 2) * (w - 0.24)) / columns,
              0,
              0.08,
              office ? 0.11 : 0.21,
              h - rise,
              kind === 'blade' ? 0.48 : 0.21,
            );
          }
        }
        if (kind === 'bay' && w >= 6) {
          for (const s of [-1, 1]) {
            const dx = s * w * 0.26;
            const span = w * 0.3;
            mass(
              k,
              fac(hex(wall), 0.31, 0.64, 0, span / 2, pitch, span * 0.42, pitch * 0.6),
              dx,
              0,
              0.2,
              span,
              h - rise,
              0.46,
            );
            k.box(trim, dx - s * span * 0.48, 0, 0.45, 0.11, h - rise, 0.12);
          }
        }
        for (let i = 0; i < floors; i++) {
          const y = i * pitch;
          if (open && w >= 4.2) {
            const reach = levels <= 5 ? 0.68 : 0.54;
            k.box(stone, 0, y, reach / 2, w - 0.38, 0.18, reach, 'n');
            k.box(trim, 0, y + 0.18, reach - 0.04, w - 0.46, 0.62, 0.1, 'n');
            k.box(rail, 0, y + 0.88, reach - 0.03, w - 0.44, 0.06, 0.1);
            if (i === 0) solid(k, 0, y, reach / 2, w - 0.38, 0.18, reach);
          } else if (old || i % 4 === 0) {
            k.box(i % 3 === 0 ? trim : stone, 0, y, 0.1, w, 0.18, kind === 'bay' ? 0.68 : 0.28, 'n');
          }
          if (!office && !open && i < 11 && w >= 4.6) {
            const a = ((i % columns) - (columns - 1) / 2) * cell;
            k.box(rail, a, y + 0.24, 0.25, 0.72, 0.42, 0.4, 'n');
            if (i === 0) solid(k, a, y + 0.24, 0.25, 0.72, 0.42, 0.4);
            k.box(trim, a, y + 0.31, 0.46, 0.6, 0.28, 0.04, 'nb');
          }
        }
        if (old) for (const s of [-1, 1]) k.box(rail, s * (w / 2 - 0.22), 0, 0.16, 0.1, h - rise, 0.13);
      });
    }
    mass(k, trim, 0, h, 0, w + 0.3, 0.42, d + 0.3);
    mass(k, stone, 0, h + 0.42, 0, Math.min(6.4, w * 0.38), old ? 1.6 : 2.4, d * 0.44);
  });
}

export function sheungWan(k: GeometryBuilder, plots: Footprint[]) {
  shunTak(k, plots);
  for (let i = 0; i < SHEUNG_WAN.length; i++) buildLot(k, SHEUNG_WAN[i], plots, i + 1);
}
