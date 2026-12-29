/** The narrow blocks between Praya and Belcher's Street. As the two roads
 * converge, the shop podiums become shallower towards Queen's Road West. */
import { type GeometryBuilder, hex } from '../../core/geometry/geometry-builder';
import { solid } from '../colliders';
import { KERB } from '../layout';
import { paint } from './arch';
import type { Footprint } from './city';
import { metal } from './facade';
import { nameBoard } from './name-board';
import { apartments } from './praya-buildings';
import { fixedShop } from './shopfronts';

const ry = Math.atan2(32.5, 17);
const glass = paint('#345260', 0.3, 0.35);
const steel = metal('#889797');
const chalk = paint('#e3e0d2');
const light = paint('#ffe6a1', 0.6, 0, 1.26);

interface Site {
  name: string;
  left: number;
  right: number;
  front: number;
  rear: number;
  podium: number;
  height: number;
  floors: number;
  paint: string;
  trim: string;
  id: string;
}
const sites: Site[] = [
  {
    name: '益豐花園',
    left: -21.64,
    right: -5.45,
    front: 13.08,
    rear: 29.75,
    podium: 10.8,
    height: 97.4,
    floors: 31,
    paint: '#d6d2c7',
    trim: '#ad6a4c',
    id: '3164316308T20050430',
  },
  {
    name: '大新閣',
    left: 6.28,
    right: 15.1,
    front: 13.43,
    rear: 26.7,
    podium: 14.4,
    height: 75.3,
    floors: 23,
    paint: '#d2d8cf',
    trim: '#73918e',
    id: '3166816335T20050430',
  },
  {
    name: '曉暉大廈',
    left: 15.1,
    right: 28.95,
    front: 13.48,
    rear: 24.8,
    podium: 5.7,
    height: 78.2,
    floors: 24,
    paint: '#e3cbb9',
    trim: '#c17866',
    id: '3167416359T20050430',
  },
  {
    name: '澤安閣',
    left: 28.95,
    right: 43.3,
    front: 13.3,
    rear: 22.64,
    podium: 5.4,
    height: 71.7,
    floors: 23,
    paint: '#d6d4c7',
    trim: '#537481',
    id: '3168516378T20050430',
  },
  {
    name: '三匯大廈',
    left: 43.3,
    right: 52.35,
    front: 13.2,
    rear: 20.7,
    podium: 5.6,
    height: 76,
    floors: 19,
    paint: '#e3c7a4',
    trim: '#99564e',
    id: '3168416404T20050430',
  },
  {
    name: '新城大樓',
    left: 37.3,
    right: 48.8,
    front: 38.9,
    rear: 45.6,
    podium: 4.9,
    height: 69.6,
    floors: 22,
    paint: '#d5d5c9',
    trim: '#928263',
    id: '3172316376T20050430',
  },
];

function shopRow(k: GeometryBuilder, site: Site, w: number, main: boolean, agency = false) {
  const n = Math.max(2, Math.round(w / 4.25)),
    span = (w - 0.18) / n;
  const trim = paint(site.trim);
  k.box(trim, 0, 4.48, 0.51, w, 0.32, 1.17);
  solid(k, 0, 4.48, 0.51, w, 0.32, 1.17);
  k.box(light, 0, 4.41, 0.89, w - 0.4, 0.06, 0.12);
  for (let i = 0; i < n; i++) {
    k.at((i - (n - 1) / 2) * span, 0, 0.055, 0, () => {
      if (agency && i === 0) {
        fixedShop(k, span, {
          name: '中原地產 西寶城分行',
          brand: 'Centaline Property',
          category: 'estate-agent',
          road: 'BEL',
          side: -1,
        });
        return;
      }
      const entry = main && i === n - 1;
      const closed = !entry && i === 1 && n > 2 && site.name !== '益豐花園';
      k.box(closed ? steel : glass, 0, -0.3, 0.055, span - 0.2, 4.63, 0.11);
      solid(k, 0, -0.3, 0.055, span - 0.2, 4.63, 0.11);
      if (entry) nameBoard(k, site.name, 0, 3.25, 0.17, span - 0.22, 1.09);
      else if (main && site.name === '益豐花園' && i === 0)
        nameBoard(k, '英藝幼稚園', 0, 3.25, 0.17, span - 0.22, 1.09);
      else k.box(i === 0 ? trim : chalk, 0, 3.27, 0.19, span - 0.18, 1.04, 0.22);
      if (closed) {
        for (let j = 0; j < 16; j++) k.box(metal('#505f60'), 0, 0.18 * j, 0.12, span - 0.24, 0.06, 0.048);
      } else {
        for (const x of [-0.47, 0, 0.47]) k.box(steel, x * span, 0, 0.15, 0.065, 3.27, 0.09);
        for (const s of [-1, 1]) k.box(chalk, s * 0.12, 0.85, 0.23, 0.043, 0.68, 0.064);
        if (!entry) {
          const design = (i + site.name.charCodeAt(0)) % 3;
          if (design === 0) {
            // Glazed display cases with individual shelves and lit headers.
            for (const s of [-1, 1]) {
              const dx = s * span * 0.275;
              k.box(steel, dx, 0.14, 0.2, span * 0.34, 0.53, 0.27);
              for (let j = 0; j < 3; j++) {
                const y = 0.67 + j * 0.48;
                k.box(chalk, dx, y, 0.21, span * 0.34, 0.048, 0.29);
                for (let t = -2; t <= 2; t++)
                  k.box(
                    [light, trim, chalk][(t + j + 3) % 3],
                    dx + t * span * 0.06,
                    y + 0.05,
                    0.24,
                    span * 0.047,
                    0.17 + 0.04 * ((t + j + 2) % 4),
                    0.12,
                  );
              }
              k.box(light, dx, 2.37, 0.17, span * 0.36, 0.079, 0.16);
            }
          } else if (design === 1) {
            for (let j = 0; j < 4; j++) {
              const x = (span * (j - 1.5)) / 4.6;
              k.box(chalk, x, 1.3, 0.13, span / 5.8, 0.61, 0.035);
              k.box(j % 2 ? trim : steel, x, 1.55, 0.16, span / 6.7, 0.27, 0.03);
            }
          } else {
            k.box(trim, 0, 0.09, 0.18, span - 0.18, 0.61, 0.17);
            k.box(chalk, 0, 2.39, 0.21, span - 0.16, 0.14, 0.18);
            for (let j = 0; j < 8; j++)
              k.box(
                j % 2 ? trim : chalk,
                ((j - 3.5) * (span - 0.22)) / 8,
                2.6,
                0.46,
                (span - 0.22) / 8,
                0.38,
                0.87,
                'ew',
              );
            solid(k, 0, 2.6, 0.46, span - 0.22, 0.38, 0.87);
          }
        }
      }
    });
  }
  for (let y = 5; y < site.podium - 2.2; y += 2.82) {
    k.box(glass, 0, y, 0.045, w - 0.42, 1.88, 0.12);
    for (let i = -n; i <= n; i++) k.box(steel, (i * (w - 0.58)) / (2 * n), y, 0.136, 0.07, 1.89, 0.11);
    k.box(trim, 0, y + 1.9, 0.19, w, 0.24, 0.45);
  }
}

export function collinsonStreet(k: GeometryBuilder, plots: Footprint[]) {
  k.at(-358, 4.4 + KERB, -156, ry, () => {
    for (const p of sites) {
      const u = (p.left + p.right) / 2,
        v = (p.front + p.rear) / 2;
      const w = p.right - p.left - 0.12,
        d = p.rear - p.front;
      k.at(u, 0, v, 0, () => {
        k.box({ mat: 'concrete', c: hex(p.paint) }, 0, -1.7, 0, w, p.podium + 1.7, d, 'b');
        solid(k, 0, -1.7, 0, w, p.podium + 1.7, d);
        k.at(0, 0, -d / 2, Math.PI, () => shopRow(k, p, w, true));
        if (p.front < 30) k.at(0, 0.16, d / 2, 0, () => shopRow(k, p, w, false, p.name === '大新閣'));
        if (p.name === '大新閣' || p.name === '益豐花園') {
          const side = p.name === '大新閣' ? -1 : 1;
          k.at((side * w) / 2, 0.07, 0, (side * Math.PI) / 2, () => shopRow(k, p, d - 0.4, false));
        }
        const rise = (id: string, x: number, z: number, width: number, depth: number) => {
          const [px, , pz] = k.world(x, 0, z);
          plots.push({ surveyId: id, x: px, z: pz, ry, w: width, d: depth, h: p.height });
          k.at(x, 0, z, 0, () => apartments(k, { ...p, id }, p.podium, width, depth));
        };
        if (p.name === '益豐花園') {
          rise(p.id, -2.95, -3.94, 9.08, 7.08);
          rise('3167116307T20050430', 2.95, 3.94, 9.08, 7.08);
        } else rise(p.id, 0, 0, w - 0.92, d - 1.65);
      });
    }
  });
}
