/** From Shing Sai Road east through the Western Wholesale Food Market (西區副食品批發市場),
 * Fung Mat Road (豐物道), waterfront Whitty Street Tram Depot shed & track fan,
 * St. Barnabas' Society and Home, and the 4 finger piers calibrated to Google Maps. */
import { CylinderGeometry, Matrix4 } from 'three/webgpu';

import { hex, type GeometryBuilder, type Style } from '../../core/geometry/geometry-builder';
import { addLight } from '../atmosphere/lightmap';
import { solid, triQuad } from '../colliders';
import { sunYatSenPark } from '../landscape/sun-yat-sen-park';
import { coastZ, K_FARM, KERB, MARKET_PIERS, SEA_Y } from '../layout';
import { parkedTram } from '../streets/transit';
import { paint } from './arch';
import { metal } from './facade';
import { nameBoard } from './name-board';
import { mass } from './western-civic';
import { westernHarbourCrossing } from './western-harbour-crossing';

const timber = paint('#ac7652'),
  wood = paint('#cc9964'),
  white = paint('#dddcca'),
  grey = paint('#918f84'),
  asphalt = paint('#383d3f', 0.9, 0),
  dashWhite = paint('#ebe9df', 0.8, 0),
  shedWall = paint('#c9d1d4', 0.6, 0.35),
  shedRoof = paint('#8fa1aa', 0.55, 0.45),
  redTrim = paint('#944d3b', 0.6, 0.1),
  iron = metal('#4b585b'),
  blue = metal('#357688'),
  glass = paint('#224755', 0.18, 0.45),
  orange = paint('#d67834'),
  yellow = paint('#fbbd3c'),
  green = paint('#50864c'),
  lamp = paint('#ffe2ae', 0.35, 0, 1.6);
const floor = 3.24;

function shade(k: GeometryBuilder, length: number, depth: number) {
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      mass(k, iron, s * (length / 2 - 0.42), 0, t * (depth / 2 - 0.4), 0.14, 3.14, 0.14);
    }
  for (const s of [-1, 1]) {
    mass(k, iron, 0, 3.08, s * (depth / 2 - 0.4), length, 0.18, 0.16);
    k.box(lamp, 0, 3.03, s * (depth / 2 - 0.4), length - 1, 0.055, 0.1);
  }
  for (let x = 0.06 - length / 2; x < length / 2; x += 0.31) mass(k, wood, x, 3.26, 0, 0.168, 0.13, depth);
}
function bench(k: GeometryBuilder, x: number, z: number, w: number) {
  mass(k, iron, x, 0, z, w - 0.26, 0.37, 0.5);
  mass(k, timber, x, 0.37, z, w, 0.11, 0.58);
  for (const j of [0.69, 0.86]) mass(k, wood, x, j, z + 0.24, w, 0.14, 0.07);
  for (const s of [-1, 1]) mass(k, iron, x + s * (w / 2 - 0.25), 0.46, z + 0.3, 0.06, 0.48, 0.06);
}

/** Flush asphalt strip between two (x, z) points at height `y` with optional white centre dashes. */
function roadStrip(k: GeometryBuilder, x0: number, z0: number, x1: number, z1: number, y: number, w: number) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz) || 1;
  const nx = (-dz / len) * (w / 2);
  const nz = (dx / len) * (w / 2);
  k.sheet(asphalt, [x0 - nx, y, z0 - nz], [x1 - nx, y, z1 - nz], [x1 + nx, y, z1 + nz], [x0 + nx, y, z0 + nz]);
  const dashes = Math.floor(len / 8);
  for (let i = 0; i < dashes; i++) {
    const t0 = (i + 0.18) / dashes;
    const t1 = (i + 0.62) / dashes;
    const sx = (-dz / len) * 0.09;
    const sz = (dx / len) * 0.09;
    const ax = x0 + dx * t0;
    const az = z0 + dz * t0;
    const bx = x0 + dx * t1;
    const bz = z0 + dz * t1;
    k.sheet(
      dashWhite,
      [ax - sx, y + 0.005, az - sz],
      [bx - sx, y + 0.005, bz - sz],
      [bx + sx, y + 0.005, bz + sz],
      [ax + sx, y + 0.005, az + sz],
    );
  }
}

function belcherBay(k: GeometryBuilder) {
  const { x: origin, angle, rows, inset } = K_FARM;
  k.at(origin, 3.65, coastZ(origin), angle, () => {
    for (let i = -7; i <= 7; i++) {
      k.at(i * 9, 0, 0, 0, () => {
        mass(k, i % 2 ? wood : timber, 0, -0.35, 3.88, 9, 0.49, 7.4);
        for (let x = -4.3; x < 4.5; x += 0.43) k.box(timber, x, 0.14, 3.9, 0.024, 0.009, 7.21);
        const colors = [yellow, orange, white, blue];
        for (let j = 0; j < 7; j++) {
          const mat = colors[(i + 9 + j) % 4];
          for (let s = 0; s < 3; s++) k.box(mat, (j - 3) * 0.43, 0.33 + s * 0.22, 0.23, 0.39, 0.17, 0.06);
        }
        if (i % 2 === 0) {
          k.at(0, 0.14, 5.13, 0, () => {
            shade(k, 6.4, 3.48);
            bench(k, 0, 0.82, 4.1);
          });
          const [x, , z] = k.world(0, 0, 4);
          addLight(x, z, 8, '#ffcf93', 0.52);
        }
      });
    }
    for (const u of rows) {
      k.at(u, 0.02, inset, 0, () => {
        if (u === -6 || u === 7) {
          for (let j = 0; j < 16; j++) {
            const a = (j * Math.PI) / 8;
            k.at(4.72 * Math.sin(a), 0, 4.72 * Math.cos(a), a, () => {
              if (j % 4 !== 0) {
                mass(k, white, 0, -0.55, 0, 1.82, 1.15, 0.98);
                mass(k, green, 0, 0.6, 0, 1.64, 0.19, 0.77);
                mass(k, white, 0, 0.64, 0.42, 0.09, 2.63, 0.09);
              }
              mass(k, white, 0, 3.25, 0, 1.94, 0.19, 1.4);
            });
          }
        } else
          for (let j = -1; j <= 1; j++) {
            mass(k, white, 3.22 * j, -0.51, 0, 1.76, 0.98, 7.25);
            mass(k, green, 3.22 * j, 0.47, 0, 1.53, 0.21, 7.02);
            for (let t = -4; t <= 4; t++)
              mass(k, paint(t % 2 ? '#829f49' : '#547337'), 3.22 * j, 0.68, t * 0.75, 1.31, 0.13, 0.41);
          }
      });
    }
    k.at(-59, 0.14, 7, Math.PI, () => {
      mass(k, blue, 0, -0.32, 0, 6.14, 1.86, 0.32);
      nameBoard(k, '卑路乍灣海濱長廊', 0, 0.36, 0.2, 5.98, 1.08);
    });
  });
}

/** Solid concrete seawall deck extending smoothly north of z=-342.5 to coastZ(x)
 * across x=-180..136 (zero stair-stepping), plus walkable ramp x=136..138 up to 3.60 m. */
function wholesaleDeck(k: GeometryBuilder) {
  const zW = coastZ(-180);
  const zE = coastZ(136);
  const zS = -342.5;
  // Smooth trapezoidal top deck + solid physics triangle mesh.
  k.sheet(grey, [-180, floor, zS], [136, floor, zS], [136, floor, zE], [-180, floor, zW]);
  triQuad([-180, floor, zS], [136, floor, zS], [136, floor, zE], [-180, floor, zW]);
  // Solid vertical concrete seawall faces closing north, west, and east edges down to seabed.
  const bot = SEA_Y - 4;
  k.sheet(grey, [-180, bot, zW], [136, bot, zE], [136, floor, zE], [-180, floor, zW]);
  triQuad([-180, bot, zW], [136, bot, zE], [136, floor, zE], [-180, floor, zW]);
  k.sheet(grey, [-180, bot, zS], [-180, bot, zW], [-180, floor, zW], [-180, floor, zS]);
  triQuad([-180, bot, zS], [-180, bot, zW], [-180, floor, zW], [-180, floor, zS]);
  // Smooth 0.36 m ramp linking Wholesale Market deck (3.24) up to WHC headlandDeck (3.60, starting at x=138).
  k.sheet(grey, [136, floor, zE], [136, floor, -323.5], [138, 3.6, -323.5], [138, 3.6, zE]);
  triQuad([136, floor, zE], [136, floor, -323.5], [138, 3.6, -323.5], [138, 3.6, zE]);
  // Fill tiny gap x=136..138 south of zS down to seabed so ramp sits solid.
  k.sheet(grey, [136, bot, zE], [138, bot, zE], [138, 3.6, zE], [136, floor, zE]);
}

/** Fung Mat Road (豐物道), Water Street North spur ramping down from CRW (3.60 -> 3.24),
 * separated Connaught Road West Eastbound (干諾道西 東行), tram exit track crossing, and
 * Fung Mat Road loading aprons. */
function fungMatRoad(k: GeometryBuilder) {
  const y = floor + 0.018;
  const darkMetal = metal('#24282b', 0.5, 0.5);
  const redSig = paint('#ff2e1f', 0.4, 0, 4.5);
  const amberSig = paint('#ffa51e', 0.4, 0, 4.0);
  const greenSig = paint('#2be06c', 0.4, 0, 4.0);

  roadStrip(k, -180, -352, -50, -356, y, 7.6);
  roadStrip(k, -50, -356, 45, -360, y, 7.6);
  roadStrip(k, 45, -360, 136, -364, y, 7.6);
  // Water Street North spur connecting CRW/pier apron (x=45) up to Fung Mat Rd (clear of Mission 5 crew).
  const watTop = 3.6 + KERB + 0.016;
  k.sheet(asphalt, [40.5, watTop, -323.0], [49.5, watTop, -323.0], [49.5, y, -326.0], [40.5, y, -326.0]);
  triQuad([40.5, watTop, -323.0], [49.5, watTop, -323.0], [49.5, y, -326.0], [40.5, y, -326.0]);
  roadStrip(k, 45, -326.0, 45, -360.0, y, 9.0);
  // Curved white directional arrow on Water St North approach + stop line before CRW EB.
  k.sheet(
    dashWhite,
    [44.75, y + 0.008, -328.8],
    [45.25, y + 0.008, -328.8],
    [45.25, y + 0.008, -331.4],
    [44.75, y + 0.008, -331.4],
  );
  k.sheet(
    dashWhite,
    [41.2, y + 0.008, -329.8],
    [48.8, y + 0.008, -329.8],
    [48.8, y + 0.008, -330.18],
    [41.2, y + 0.008, -330.18],
  );
  // Flush tram exit track crossing Water Street from the waterfront depot yard eastwards.
  for (const dz of [-0.53, 0.53]) {
    k.sheet(
      iron,
      [2, y + 0.012, -338.2 + dz - 0.06],
      [51, y + 0.012, -338.2 + dz - 0.06],
      [51, y + 0.012, -338.2 + dz + 0.06],
      [2, y + 0.012, -338.2 + dz + 0.06],
    );
  }
  // Separated 3-lane Connaught Road West Eastbound (干諾道西 東行) linking into WHC headland (138,-364).
  roadStrip(k, 14, -323.5, 28, -327.5, y, 8.8);
  roadStrip(k, 28, -327.5, 45, -334.0, y, 8.8);
  roadStrip(k, 45, -334.0, 86, -347.5, y, 8.8);
  roadStrip(k, 86, -347.5, 136, -364.0, y, 8.8);
  // Secondary lane lines along the main EB carriageway (east of Water St).
  for (const off of [-2.2, 2.2]) {
    for (let i = 0; i < 11; i++) {
      const t0 = (i + 0.15) / 11;
      const t1 = (i + 0.6) / 11;
      const ax = 49 + (134 - 49) * t0;
      const az = -335.3 + (-363.3 - -335.3) * t0 + off;
      const bx = 49 + (134 - 49) * t1;
      const bz = -335.3 + (-363.3 - -335.3) * t1 + off;
      k.sheet(
        dashWhite,
        [ax, y + 0.008, az - 0.08],
        [bx, y + 0.008, bz - 0.08],
        [bx, y + 0.008, bz + 0.08],
        [ax, y + 0.008, az + 0.08],
      );
    }
  }
  // Traffic signal poles at Water St × CRW EB & Water St × Fung Mat Rd.
  for (const [sx, sz, ry] of [
    [50.4, -338.8, -Math.PI / 2],
    [39.8, -329.4, Math.PI / 2],
    [50.4, -356.2, Math.PI],
  ] as const) {
    k.at(sx, floor, sz, ry, () => {
      mass(k, darkMetal, 0, 0, 0, 0.16, 4.4, 0.16);
      k.box(darkMetal, 0, 3.25, 0.12, 0.34, 1.0, 0.2);
      k.box(redSig, 0, 4.0, 0.23, 0.16, 0.16, 0.04);
      k.box(amberSig, 0, 3.74, 0.23, 0.16, 0.16, 0.04);
      k.box(greenSig, 0, 3.48, 0.23, 0.16, 0.16, 0.04);
    });
  }
  // Loading service roads & U-turn aprons around/between Wholesale Food Market halls.
  roadStrip(k, 8, -358, 8, -424, y, 8.2);
  roadStrip(k, 92, -362, 92, -432, y, 9.0);
  roadStrip(k, -98, -355, -98, -408, y, 7.2);
}

/** Real-life Shell Petrol & LPG Filling Station (NE corner of Water St × CRW EB),
 * Fung Mat Road Sitting-out Area (NW corner), and landscaped median under Route 4. */
function waterStreetNorthFeatures(k: GeometryBuilder) {
  const leafDark: Style = { mat: 'leaf', c: hex('#346a37'), a: [0.9, 0, 0, 0] };
  const shrubMat = paint('#245429', 0.94, 0);
  const lawn = paint('#386e39', 0.94, 0);
  const trunk = paint('#5a4332', 0.9, 0);
  const shellRed = paint('#c92a24', 0.48, 0.15);
  const shellYellow = paint('#f5c01f', 0.45, 0.12);
  const tankWhite = paint('#eaeae4', 0.6, 0.12);
  const wallWhite = paint('#e4e4dc', 0.84, 0.04);
  const darkMetal = metal('#24282b', 0.5, 0.5);

  const tree = (tx: number, tz: number, sc = 1) => {
    k.at(tx, floor, tz, 0, () => {
      k.add(
        trunk,
        new CylinderGeometry(0.18 * sc, 0.25 * sc, 2.8 * sc, 7),
        new Matrix4().makeTranslation(0, 1.4 * sc, 0),
      );
      k.add(
        leafDark,
        new CylinderGeometry(0.85 * sc, 2.4 * sc, 2.5 * sc, 9),
        new Matrix4().makeTranslation(0, 3.8 * sc, 0),
      );
      k.add(
        leafDark,
        new CylinderGeometry(0.32 * sc, 1.65 * sc, 1.8 * sc, 8),
        new Matrix4().makeTranslation(0, 5.2 * sc, 0),
      );
      solid(k, 0, 0, 0, 0.45 * sc, 2.8 * sc, 0.45 * sc);
    });
  };

  // Shell Petrol & LPG Filling Station compound (x=53..75, z=-356.8..-344.6).
  k.at(64, floor, -350.7, 0, () => {
    // Low white perimeter compound wall on west (Water St) and south-west corners.
    mass(k, wallWhite, -10.6, 0, 0.4, 0.35, 2.4, 10.6);
    mass(k, wallWhite, -6.2, 0, 5.7, 8.8, 2.4, 0.35);
    // Horizontal white cylindrical LPG storage tank + yellow manifold pipe behind the west wall.
    mass(k, grey, -6.4, 0, 2.6, 1.0, 0.9, 2.2);
    mass(k, grey, -3.2, 0, 2.6, 1.0, 0.9, 2.2);
    k.add(
      tankWhite,
      new CylinderGeometry(0.95, 0.95, 6.4, 14),
      new Matrix4().makeRotationZ(Math.PI / 2).setPosition(-4.8, 1.85, 2.6),
    );
    solid(k, -4.8, 0.9, 2.6, 6.4, 1.9, 1.9);
    mass(k, shellYellow, -4.8, 2.8, 2.6, 0.32, 0.6, 0.32);
    mass(k, shellYellow, -7.8, 1.4, 2.6, 0.25, 1.4, 0.25);
    // Parked white/amber tanker truck behind the white west compound wall.
    mass(k, tankWhite, -5.8, 0.2, -1.6, 4.8, 2.0, 2.1);
    mass(k, shellYellow, -2.6, 0.2, -1.6, 1.8, 2.1, 2.0);
    mass(k, darkMetal, -2.6, 1.3, -1.6, 1.85, 0.7, 1.9);
    // Iconic Shell yellow-and-red flat canopy on white columns.
    for (const cx of [1.2, 8.4]) for (const cz of [-2.4, 2.4]) mass(k, tankWhite, cx, 0, cz, 0.32, 4.8, 0.32);
    mass(k, shellYellow, 4.8, 4.8, 0, 12.6, 0.42, 8.4);
    mass(k, shellRed, 4.8, 5.22, 0, 12.8, 0.48, 8.6);
    // Two fuel pump islands + cashier kiosk.
    for (const pz of [-2.0, 1.8]) {
      mass(k, grey, 4.8, 0, pz, 4.6, 0.22, 1.2);
      mass(k, tankWhite, 4.8, 0.22, pz, 1.1, 1.55, 0.65);
      mass(k, shellRed, 4.8, 1.77, pz, 1.16, 0.25, 0.7);
    }
    mass(k, wallWhite, 8.8, 0, -3.2, 3.6, 2.9, 3.2);
    mass(k, glass, 8.8, 0.6, -1.56, 2.6, 1.8, 0.1);
  });
  // Corner ficus tree & pedestrian guard railing beside the Shell LPG wall.
  tree(51.8, -343.8, 0.95);
  k.at(51.8, floor, -345.0, 0, () => {
    for (const ox of [-0.9, 0, 0.9]) mass(k, darkMetal, ox, 0, 0, 0.08, 1.05, 0.08);
    mass(k, darkMetal, 0, 0.95, 0, 2.0, 0.06, 0.06);
  });

  // Fung Mat Road Sitting-out Area (豐物道休憩處) at NW corner (x=20..39, z=-355.5..-346.5).
  k.at(29.5, floor, -351.0, 0, () => {
    mass(k, grey, 0, 0, 0, 18.8, 0.22, 8.8);
    mass(k, lawn, 0, 0.22, 0, 17.6, 0.04, 7.6);
    shade(k, 7.2, 3.8);
    bench(k, 0, 0.4, 3.8);
    bench(k, -6.0, -1.6, 3.2);
    k.at(8.2, 0.22, 3.2, Math.PI, () => nameBoard(k, '豐物道休憩處', 0, 1.6, 0, 5.2, 0.85));
  });
  tree(23.2, -349.0, 0.9);
  tree(35.8, -353.0, 0.85);

  // Wide landscaped viaduct median separating CRW WB (-323.5) and CRW EB (-344..-364) east of x=78.
  k.sheet(
    lawn,
    [78, floor + 0.015, -324.2],
    [134, floor + 0.015, -324.2],
    [134, floor + 0.015, -358.0],
    [78, floor + 0.015, -339.2],
  );
  for (const [mx, mz, mw, md] of [
    [92, -333.5, 16, 4.8],
    [114, -336.5, 22, 8.2],
    [122, -346.5, 16, 6.2],
  ]) {
    mass(k, grey, mx, floor, mz, mw, 0.36, md);
    mass(k, shrubMat, mx, floor + 0.36, mz, mw - 0.6, 0.72, md - 0.6);
  }
  for (const [tx, tz, sc] of [
    [84, -331.5, 0.9],
    [96, -331.5, 1.05],
    [108, -332.5, 0.95],
    [120, -332.5, 1.0],
    [128, -337.5, 0.9],
    [112, -341.0, 0.95],
    [126, -347.0, 1.0],
    [104, -336.5, 0.85],
  ]) {
    tree(tx, tz, sc);
  }
}

/** PCWA Gatehouse, St. Barnabas' Society & Home (21 Fung Mat Rd), and WSD Pumping Station. */
function westCivic(k: GeometryBuilder) {
  const navy = metal('#1a4a78');
  // Marine Dept Administration Building & Gatehouse (x=-182, z=-332).
  k.at(-182, floor, -332, 0, () => {
    mass(k, white, 0, -0.4, 0, 16, 8.2, 8.8);
    for (const s of [-1, 1]) {
      k.at(0, 0, s * 4.44, s < 0 ? Math.PI : 0, () => {
        k.box(glass, -2.5, 0.1, 0.04, 8.5, 3.2, 0.12);
        k.box(iron, 4.5, 0, 0.06, 4.2, 3.4, 0.14);
        mass(k, white, 0, 3.65, 0.5, 16.6, 0.4, 1.3);
        mass(k, navy, 0, 4.05, 0.58, 16.6, 0.7, 1.32);
        k.box(glass, 0, 4.95, 0.05, 14.8, 2.4, 0.12);
        mass(k, white, 0, 7.5, 0.15, 16.4, 0.42, 0.55);
        if (s > 0) nameBoard(k, '西區公眾貨物裝卸區', 0, 4.85, 0.5, 8.6, 1.05);
      });
    }
    mass(k, grey, -3, 7.8, 0, 5.2, 1.3, 3.2);
  });

  // St. Barnabas' Society and Home (21 Fung Mat Rd, real-life position x=-150, z=-340).
  k.at(-150, floor, -340, 0, () => {
    const muralA = paint('#d95e3a', 0.85, 0);
    const muralB = paint('#3684a6', 0.85, 0);
    mass(k, white, 0, -0.4, 0, 18, 8.0, 9.6);
    mass(k, grey, 0, 7.6, 0, 18.4, 0.45, 10.0);
    k.box(iron, 0, 3.2, 5.05, 6.2, 0.35, 1.4);
    k.box(muralA, -5.8, 0.2, 4.84, 4.2, 2.2, 0.08);
    k.box(muralB, 5.8, 0.2, 4.84, 4.2, 2.2, 0.08);
    k.box(glass, 0, 4.6, 4.84, 13.6, 1.9, 0.1);
    nameBoard(k, '聖巴拿巴之家', 0, 4.15, 5.3, 8.8, 1.08);
  });

  // WSD Sai Ying Pun Fresh Water Pumping Station positioned clear of CRW EB, Arc 3 & Fung Mat Rd.
  k.at(110, floor, -374, 0, () => {
    const pale = paint('#dcdfd8');
    mass(k, pale, 0, -0.4, 0, 14, 8.6, 9.0);
    mass(k, grey, 0, 8.2, 0, 14.4, 0.52, 9.4);
    for (const s of [-1, 1]) {
      k.at(0, 0, s * 4.54, s < 0 ? Math.PI : 0, () => {
        k.box(iron, -3.2, 0, 0.06, 4.0, 3.8, 0.14);
        k.box(iron, 2.8, 4.5, 0.06, 6.8, 2.4, 0.14);
        if (s > 0) nameBoard(k, '水務署西營盤淡水抽水站', 0.4, 7.0, 0.18, 10.0, 1.02);
      });
    }
    for (const cx of [-3.5, 3.5]) mass(k, grey, cx, 8.72, 0, 2.2, 1.1, 2.2);
  });
}

/** Real-life waterfront Whitty Street Tram Depot complex (north of CRW, south of Fung Mat Rd,
 * immediately west of Water St) — keeps x>=8 completely clear for SPOTS.mtrPier & Mission 5! */
function waterfrontTramDepot(k: GeometryBuilder) {
  // Main corrugated light blue-grey tram shed (x=-34..+2, z=-348..-326).
  const cx = -16,
    cz = -337,
    w = 36,
    d = 22;
  mass(k, shedWall, cx, floor, cz - d / 2, w, 8.2, 0.48);
  mass(k, shedRoof, cx, floor + 8.2, cz, w + 1.0, 0.55, d + 0.8);
  k.box(redTrim, cx, floor + 8.05, cz + d / 2 + 0.35, w + 1.2, 0.36, 0.32);
  k.box(redTrim, cx, floor + 8.05, cz - d / 2 - 0.35, w + 1.2, 0.36, 0.32);
  for (let bx = cx - 12; bx <= cx + 12; bx += 8) {
    mass(k, glass, bx, floor + 8.75, cz, 3.6, 0.9, d - 2.4);
    mass(k, shedRoof, bx + 2.0, floor + 9.2, cz, 1.2, 0.45, d - 2.0);
  }
  for (const x of [-32, -21, -11, 0]) {
    for (const z of [-347, -327]) mass(k, iron, x, floor, z, 0.42, 8.2, 0.42);
    k.box(iron, x, floor + 7.6, cz, 0.24, 0.42, d - 2);
  }
  k.at(cx, floor + 5.7, cz + d / 2 + 0.55, 0, () => nameBoard(k, '香港電車有限公司', 0, 0, 0, 14.0, 1.7));
  k.at(cx, floor + 5.7, cz - d / 2 - 0.55, Math.PI, () => nameBoard(k, '香港電車有限公司', 0, 0, 0, 14.0, 1.7));
  // Front depot bay header fascia framing the south entrance bays.
  mass(k, shedWall, cx, floor + 5.2, cz + d / 2 - 0.2, w, 3.0, 0.36);

  // Open-air stabling track fan extending west (x=-124..-34, z=-346..-330).
  mass(k, grey, -79, floor, -346.2, 90, 2.2, 0.42);
  for (const tz of [-332.5, -336.0, -339.5, -343.0]) {
    for (const s of [-0.53, 0.53]) k.box(iron, -79, floor + 0.02, tz + s, 90, 0.04, 0.09);
  }
  for (const x of [-118, -96, -74, -52]) {
    mass(k, iron, x, floor, -345.6, 0.16, 5.6, 0.16);
    mass(k, iron, x, floor, -330.6, 0.16, 5.6, 0.16);
    k.box(iron, x, floor + 5.45, -338.1, 0.12, 0.12, 15.2);
  }
  parkedTram(k, -106, floor, -332.5, '#1e5b42');
  parkedTram(k, -82, floor, -336.0, '#b02e26');
  parkedTram(k, -60, floor, -339.5, '#285a8e');
  parkedTram(k, -94, floor, -343.0, '#c99722');
  parkedTram(k, -48, floor, -332.5, '#1e5b42');
}

/** Western Wholesale Food Market (西區副食品批發市場) — exact 3 large multi-storey halls
 * north of Fung Mat Road matching Google Maps proportions. */
function market(k: GeometryBuilder) {
  const skyBlue = paint('#4c9cc4', 0.48, 0.25);
  for (const [x, z, w, d, floors] of [
    [-132, -384, 52, 26, 2],
    [-38, -394, 62, 28, 3],
    [48, -402, 48, 26, 2],
  ] as const) {
    k.at(x, floor, z, 0, () => {
      const top = 4.4 * floors;
      mass(k, white, 0, -0.5, 0, w, top + 0.5, d);
      const count = Math.round(w / 6.2),
        cell = w / count;
      for (const s of [-1, 1]) {
        k.at(0, 0, s * (d / 2), s < 0 ? Math.PI : 0, () => {
          for (let j = 0; j < count; j++) {
            const u = (j + 0.5) * cell - w / 2;
            k.box(j % 3 === 0 ? iron : glass, u, 0, 0.05, cell - 0.55, 3.51, 0.14);
            if (j % 3 === 0) for (let y = 0.22; y < 3.5; y += 0.26) k.box(grey, u, y, 0.14, cell - 0.67, 0.06, 0.06);
            for (let i = 1; i < floors; i++) {
              k.box(glass, u, 4.4 * i + 0.41, 0.055, cell - 0.14, 2.27, 0.17);
            }
          }
          for (let i = 1; i <= floors; i++)
            mass(k, i === floors ? blue : white, 0, i * 4.4 - 0.75, 0.62, w + 0.3, 0.44, 1.65);
          k.box(lamp, 0, 3.55, 1.17, w - 0.36, 0.095, 0.14);
          for (let j = 0; j < count; j += 2) {
            const u = (j + 0.5) * cell - w / 2;
            mass(k, yellow, u, 0, 0.37, 0.17, 0.87, 0.17);
          }
          if (x === -38) nameBoard(k, '西區副食品批發市場', 0, 7.2, 1.53, 14.5, 1.6);
        });
      }
      mass(k, blue, 0, top, 0, w + 0.9, 0.36, d + 2.2);
      for (let u = -w / 2 + 8; u < w / 2 - 5; u += 15) {
        mass(k, skyBlue, u, top + 0.36, 0, 4.8, 1.4, 3.4);
        mass(k, white, u, top + 1.76, 0, 3.8, 0.35, 2.5);
      }
    });
  }
}

function railing(k: GeometryBuilder, length: number) {
  const n = Math.max(1, Math.ceil(length / 2.05));
  for (let i = 0; i <= n; i++) mass(k, iron, (i / n - 0.5) * length, 0, 0, 0.09, 1.13, 0.09);
  for (const h of [0.24, 0.51, 0.78, 1.07]) mass(k, h > 1 ? wood : iron, 0, h, 0, length, 0.063, 0.074);
}

/** 4 finger piers positioned along the real sloped seawall (Pier 3 T-shaped), plus the
 * Central & Western District Promenade boardwalk and seawall railings. */
function publicPiers(k: GeometryBuilder) {
  // Continuous promenade walkway strip & seawall railings between the 4 piers.
  const railSpan = (x0: number, x1: number) => {
    const z0 = coastZ(x0) + 0.3;
    const z1 = coastZ(x1) + 0.3;
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.8) return;
    k.at((x0 + x1) / 2, floor, (z0 + z1) / 2, Math.atan2(-dz, dx), () => railing(k, len));
  };
  let edge = -180;
  for (const [n, x, w, d] of MARKET_PIERS) {
    const left = x - w / 2;
    railSpan(edge, left);
    edge = x + w / 2;
    const sz = coastZ(x);
    k.at(x, floor, sz - 0.4, 0, () => {
      mass(k, grey, 0, -1.15, -d / 2, w, 1.08, d);
      mass(k, n === 3 ? green : n === 2 ? timber : white, 0, -0.07, -d / 2, w, 0.07, d);
      for (const s of [-1, 1]) {
        k.at(s * (w / 2 - 0.14), 0, -d / 2, Math.PI / 2, () => railing(k, d - 0.24));
        for (let z = 1.4; z < d; z += 5.54)
          mass(k, grey, s * (w / 2 - 1.62), SEA_Y - floor - 3, -z, 1.07, floor - SEA_Y + 2, 1.07);
        mass(k, iron, s * (w / 2 - 0.7), 0, -1.26, 0.24, 4.82, 0.24);
        k.box(lamp, s * (w / 2 - 0.7), 4.8, -1.26, 0.57, 0.14, 0.57);
      }
      if (n !== 3) k.at(0, 0, -d + 0.15, 0, () => railing(k, w - 0.28));
      addLight(x, sz - 5, 13, '#ffdaa9', 0.66);
      if (n === 1) {
        k.at(0, 0, -5, 0, () => shade(k, 9.6, 4.8));
      } else if (n === 2) {
        k.at(0, 0, -5, 0, () => shade(k, 10.6, 6.2));
      } else if (n === 3) {
        // Real-life T-head on Pier 3 with retained goods hoist.
        mass(k, grey, 0, -1.15, -d - 3.2, w + 10, 1.08, 6.4);
        mass(k, green, 0, -0.07, -d - 3.2, w + 10, 0.07, 6.4);
        k.at(0, 0, -d - 6.25, 0, () => railing(k, w + 9.6));
        for (const s of [-1, 1]) {
          mass(k, orange, s * 3.6, 0, -11, 0.46, 5.1, 0.58);
          mass(k, iron, s * 3.6, 0, -11, 0.95, 0.38, 1.78);
          bench(k, s * 4.5, -4.91, 3.7);
        }
        mass(k, orange, 0, 5.1, -11, 10.43, 0.68, 0.66);
      } else {
        bench(k, 0, -4.28, 4.3);
      }
    });
  }
  railSpan(edge, 136);
}

export function westernHarbour(k: GeometryBuilder) {
  belcherBay(k);
  wholesaleDeck(k);
  fungMatRoad(k);
  waterStreetNorthFeatures(k);
  westCivic(k);
  waterfrontTramDepot(k);
  market(k);
  publicPiers(k);
  westernHarbourCrossing(k);
  sunYatSenPark(k);
}
