/** Rotating street map, painted once from the survey and then re-projected every few frames. */
import { useTrait } from 'koota/react';
import { Maximize2 } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';

import { onRoad } from '../actors/vehicles/road-network';
import { context2d } from '../core/rendering/canvas';
import type { Game } from '../game/game';
import { JOB_STARTS } from '../game/jobs';
import { TARGETS, TIGERS } from '../game/story';
import { m, nameOf } from '../i18n';
import { heatLevel } from '../logic/heat';
import { busy } from '../logic/jobs';
import { clearOfMarks, openAt } from '../logic/shops';
import { Atlas, HeatState, Objective, world } from '../state/observable-traits';
import { useStore } from '../state/settings';
import { MAIN, MAIN_PLAN } from '../world/buildings/main-levels';
import { fronts } from '../world/buildings/shopfronts';
import { boxes as solid } from '../world/colliders';
import {
  BOUNDS as TERRAIN,
  EDGE,
  coastZ,
  inBelcherBayPark,
  MARKET_PIERS,
  PLACES,
  roadName,
  ROADS,
  toeZ,
} from '../world/layout';
import { plan } from '../world/plan';
import { PRAYA } from '../world/praya';
import { SMITHFIELD } from '../world/smithfield';
import { useGame } from './context';
import { isTouch } from './fullscreen';
import { Key } from './key';
import { type Box, freeSpot } from './labels';
import { type Kind, KINDS, type Mark, MARKS } from './map-marks';

// The four public piers extend beyond the northern edge of the terrain mesh.
const BOUNDS = { ...TERRAIN, minZ: Math.min(EDGE.minZ, TERRAIN.minZ) };
const SIZE = { x: BOUNDS.maxX - BOUNDS.minX, z: BOUNDS.maxZ - BOUNDS.minZ };
const S = 1.6;
/** Flyovers and ramps. Any yellow or orange would read as the line that shows the way. */
const FLYOVER = '#8fa9c7';
let sheet: HTMLCanvasElement | null = null;
function mapSheet(): HTMLCanvasElement {
  if (sheet) return sheet;
  const c = document.createElement('canvas');
  c.width = SIZE.x * S;
  c.height = SIZE.z * S + 120;
  const g = context2d(c);
  g.fillStyle = '#12343d';
  g.fillRect(0, 0, c.width, c.height);
  g.setTransform(S, 0, 0, S, -BOUNDS.minX * S, -BOUNDS.minZ * S + 60);
  g.fillStyle = '#1c2b29';
  g.beginPath();
  for (let x = BOUNDS.minX; x <= BOUNDS.maxX; x += 8) {
    if (x === BOUNDS.minX) g.moveTo(x, coastZ(x));
    else g.lineTo(x, coastZ(x));
  }
  g.lineTo(BOUNDS.maxX, BOUNDS.maxZ);
  g.lineTo(BOUNDS.minX, BOUNDS.maxZ);
  g.closePath();
  g.fill();
  // Contoured hillside green below the coastal basin toe line.
  g.fillStyle = '#1b3a2c';
  g.beginPath();
  g.moveTo(BOUNDS.minX, toeZ(BOUNDS.minX));
  for (let x = BOUNDS.minX; x <= -295; x += 12) g.lineTo(x, Math.max(toeZ(x), -10));
  g.lineTo(-260, 140);
  g.lineTo(BOUNDS.maxX, 140);
  g.lineTo(BOUNDS.maxX, BOUNDS.maxZ);
  g.lineTo(BOUNDS.minX, BOUNDS.maxZ);
  g.closePath();
  g.fill();
  // Belcher Bay Park green lawn between Shing Sai Road and Praya Kennedy Town.
  for (let x = -512; x <= -396; x += 4)
    for (let z = -156; z <= -24; z += 4) if (inBelcherBayPark(x, z)) g.fillRect(x - 2, z - 2, 4.5, 4.5);
  // Sheung Wan parks: King George V Memorial Park, Hollywood Road Park, and Queen Street Rest Garden.
  g.fillRect(374, -156, 50, 36);
  g.fillRect(588, -186, 32, 24);
  g.fillRect(567.5, -228.5, 9, 9);
  g.fillStyle = '#27573f';
  g.fillRect(376, -155, 46, 17);
  g.fillStyle = '#2b6572';
  g.fillRect(594, -179, 16, 10);
  // The pool shell and trail are curved surfaces, so the box survey below misses them.
  g.save();
  g.translate(PRAYA.x, PRAYA.z);
  g.rotate(-PRAYA.ry);
  g.strokeStyle = '#476554';
  g.lineWidth = 2.7;
  g.beginPath();
  g.roundRect(-64.75, -39.75, 115.5, 21.5, 10.75);
  g.stroke();
  g.fillStyle = '#3f514d';
  g.beginPath();
  g.moveTo(72, -45);
  g.lineTo(150, -53);
  g.lineTo(150, -45);
  g.lineTo(72, -16);
  g.fill();
  g.fillStyle = '#347684';
  g.fillRect(77.6, -41.8, 22.8, 10.6);
  g.restore();
  const { buildings, paving } = plan(solid);
  for (const [colour, solids] of [
    ['#5c3a2c', paving],
    ['#3f514d', buildings],
  ] as const) {
    g.fillStyle = colour;
    for (const f of solids) {
      g.save();
      g.translate(f.x, f.z);
      g.rotate(-f.ry);
      g.fillRect(-f.hx, -f.hz, f.hx * 2, f.hz * 2);
      g.restore();
    }
  }
  // Wholesale Food Market reclaimed deck & four finger piers along the sloped seawall.
  g.fillStyle = '#3c4848';
  g.beginPath();
  g.moveTo(-180, -342.5);
  g.lineTo(-180, coastZ(-180));
  g.lineTo(136, coastZ(136));
  g.lineTo(136, -342.5);
  g.closePath();
  g.fill();
  for (const [number, x, w, d] of MARKET_PIERS) {
    const sz = coastZ(x);
    g.fillStyle = number === 3 ? '#326046' : '#576861';
    g.fillRect(x - w / 2, sz - d, w, d + 1);
    if (number === 3) g.fillRect(x - (w + 10) / 2, sz - d - 6.4, w + 10, 6.4);
  }
  // Wholesale Food Market 3 halls, waterfront Tram Depot, Fung Mat Rd & St. Barnabas'.
  g.fillStyle = '#5e7780';
  g.fillRect(-158, -397, 52, 26);
  g.fillRect(-69, -408, 62, 28);
  g.fillRect(24, -415, 48, 26);
  g.fillStyle = '#5c7278';
  g.fillRect(-34, -348, 36, 22);
  g.fillStyle = '#475452';
  g.fillRect(-124, -346, 90, 16);
  g.strokeStyle = '#b9c4bf';
  g.lineWidth = 6.5;
  g.beginPath();
  g.moveTo(-180, -352);
  g.lineTo(-50, -356);
  g.lineTo(45, -360);
  g.lineTo(136, -364);
  g.lineTo(190, -372);
  g.lineTo(255, -372);
  g.lineTo(326, -352);
  g.lineTo(364, -346);
  g.stroke();
  // Water Street North spur, separated Connaught Rd W EB carriageway & Chiu Kwong St.
  g.lineWidth = 6.5;
  g.beginPath();
  g.moveTo(45, -312);
  g.lineTo(45, -360);
  g.stroke();
  g.beginPath();
  g.moveTo(14, -323.5);
  g.lineTo(28, -327.5);
  g.lineTo(45, -334);
  g.lineTo(86, -347.5);
  g.lineTo(136, -364);
  g.stroke();
  g.lineWidth = 4.2;
  g.beginPath();
  g.moveTo(89.5, -304);
  g.lineTo(89.5, -258);
  g.stroke();
  g.lineWidth = 2.8;
  g.beginPath();
  g.moveTo(62.5, -274.5);
  g.lineTo(89.5, -274.5);
  g.stroke();
  // Shell Petrol Station (yellow canopy) & Fung Mat Rd Sitting-out Area (green).
  g.fillStyle = '#c92a24';
  g.fillRect(62.5, -355, 12.6, 8.4);
  g.fillStyle = '#f5c01f';
  g.fillRect(63.2, -354.3, 11.2, 7.0);
  g.fillStyle = '#2d6336';
  g.fillRect(20, -355.5, 19, 9);
  g.beginPath();
  g.moveTo(78, -324.2);
  g.lineTo(134, -324.2);
  g.lineTo(134, -358);
  g.lineTo(78, -339.2);
  g.closePath();
  g.fill();
  // WHC 4-arc headland, Sun Yat Sen Memorial Park & Western Fire Services St headland.
  g.fillStyle = '#24523b';
  g.beginPath();
  g.moveTo(136, -323.5);
  g.lineTo(136, -450);
  g.lineTo(467, -450);
  g.lineTo(675, -405);
  g.lineTo(675, -342);
  g.lineTo(573, -342);
  g.lineTo(573, -329.5);
  g.lineTo(491, -329.5);
  g.lineTo(491, -323.5);
  g.closePath();
  g.fill();
  // Open-cut WHC portal trench & Eastern Street North.
  g.fillStyle = '#242f31';
  g.fillRect(326, -380, 42, 24);
  g.strokeStyle = '#b9c4bf';
  g.lineWidth = 6.5;
  g.beginPath();
  g.moveTo(372, -323);
  g.lineTo(384.5, -346);
  g.lineTo(384.5, -386);
  g.lineTo(336, -391);
  g.lineTo(316, -400);
  g.lineTo(280, -424);
  g.stroke();
  // Western Fire Services Street loop + south spur.
  g.lineWidth = 5.5;
  g.strokeRect(588, -402, 70, 54);
  g.beginPath();
  g.moveTo(588, -348);
  g.lineTo(588, -331);
  g.stroke();
  // 4 concentric WHC interchange arcs + Hill Rd -> Route 3 + Exit 8A.
  g.strokeStyle = FLYOVER;
  g.lineWidth = 4.5;
  for (const loop of [
    [
      [-150, -199],
      [-152, -219],
      [-149, -272],
      [-144, -298],
      [-134, -316],
      [-110, -323],
      [-64, -323],
      [4, -321],
      [32, -319],
    ],
    [
      [104, -319],
      [130, -321],
      [142, -330],
      [156, -356],
      [166, -394],
      [188, -426],
      [224, -439],
      [264, -425],
      [296, -398],
      [326, -378],
    ],
    [
      [464, -305],
      [436, -303],
      [388, -304],
      [368, -312],
      [342, -326],
      [302, -338],
      [250, -349],
      [200, -366],
      [174, -394],
      [194, -419],
      [224, -429],
      [260, -415],
      [292, -390],
      [326, -373],
    ],
    [
      [326, -364],
      [284, -383],
      [252, -406],
      [220, -417],
      [194, -398],
      [182, -372],
      [166, -352],
      [144, -334],
      [116, -312],
      [92, -303],
      [38, -303],
      [12, -305],
    ],
    [
      [326, -359],
      [286, -374],
      [260, -391],
      [234, -399],
      [204, -382],
      [200, -356],
      [226, -338],
      [268, -327],
      [334, -321],
      [362, -319],
    ],
    [
      [548, -323],
      [574, -326],
      [594, -336],
      [618, -343],
      [644, -342],
      [664, -338],
      [696, -334],
      [718, -327],
      [742, -318],
      [768, -308],
      [793, -299],
    ],
  ]) {
    g.beginPath();
    for (const [lx, lz] of loop) g.lineTo(lx, lz);
    g.stroke();
  }
  // Shun Tak Centre & Hong Kong–Macau Ferry Terminal waterfront quay + twin piers.
  g.fillStyle = '#485a5c';
  g.beginPath();
  g.moveTo(675, -405);
  g.lineTo(695, -386);
  g.lineTo(852, -386);
  g.lineTo(852, -267);
  g.lineTo(675, -334);
  g.closePath();
  g.fill();
  g.fillStyle = '#60747b';
  g.fillRect(716, -422, 46, 36);
  g.fillRect(782, -432, 52, 46);
  g.fillStyle = '#e8b830';
  g.beginPath();
  g.arc(808, -409, 8.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#35393d';
  g.beginPath();
  g.arc(808, -409, 7.2, 0, Math.PI * 2);
  g.fill();
  // Shun Tak Centre maroon podium + twin towers + Infinitus Plaza.
  g.save();
  g.translate(768, -349);
  g.rotate(0.34);
  g.fillStyle = '#8f292c';
  g.fillRect(-46, -16, 92, 32);
  g.restore();
  for (const [tx, tz] of [
    [748, -356],
    [792, -341],
  ]) {
    g.save();
    g.translate(tx, tz);
    g.rotate(0.34);
    g.fillStyle = '#4d5d66';
    g.fillRect(-11, -10, 22, 20);
    g.restore();
  }
  g.save();
  g.translate(810.5, -261);
  g.rotate(0.34);
  g.fillStyle = '#6d97ad';
  g.fillRect(-7.25, -5.25, 14.5, 10.5);
  g.restore();
  // Two enclosed elevated glass Connaught Road Central footbridges.
  g.strokeStyle = '#a5cbd1';
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(764, -325);
  g.lineTo(764, -286);
  g.moveTo(816, -315);
  g.lineTo(816, -267);
  g.stroke();
  g.fillStyle = '#d9461f';
  g.fillRect(324.5, -381, 2.5, 26);
  // Sun Yat Sen Memorial Park landmarks: Sports Centre, Swimming Pool, Lawn, Pool, Vent Bldg, Courts & Pitch.
  g.fillStyle = '#35784d';
  g.beginPath();
  g.arc(466, -397, 25, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2c6c7c';
  g.fillRect(451, -441, 30, 10.5);
  g.fillStyle = '#b9bdb7';
  g.fillRect(325, -432, 42, 32);
  g.fillStyle = '#3d4c54';
  g.fillRect(383, -426, 46, 44);
  g.fillStyle = '#2a3d52';
  g.beginPath();
  g.ellipse(516, -412, 11, 8, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2f7a59';
  g.fillRect(518, -361, 28, 21);
  g.fillRect(540, -408, 28, 48);
  g.fillStyle = '#8b9296';
  g.fillRect(603, -379, 18, 13);
  g.fillRect(634, -382, 16, 20);
  // Legacy Whitty Street Tram Depot main shed & stabling yard.
  g.fillStyle = '#5c7278';
  g.fillRect(-248, -285.5, 40, 21);
  g.fillStyle = '#475452';
  g.fillRect(-286, -277, 38, 13);
  // Route 4 twin parallel western touchdown ramps inserting into each side of Connaught Rd W.
  g.strokeStyle = FLYOVER;
  g.lineWidth = 3.2;
  for (const off of [-6.2, 6.2]) {
    const endOff = off < 0 ? -3.74 : 3.74;
    g.beginPath();
    for (const [rx, rz, k] of [
      [-274, -296.3, off],
      [-232, -302.2, off],
      [-184, -295.3, (off + endOff) / 2],
      [-128, -290.2, endOff],
      [-68, -298.8, endOff],
    ])
      g.lineTo(rx, rz + k);
    g.stroke();
  }
  g.save();
  g.translate(SMITHFIELD.x, SMITHFIELD.z);
  g.rotate(-SMITHFIELD.ry);
  g.fillStyle = '#315d41';
  g.fillRect(-133, 2, 14, 31);
  g.fillRect(36, 26.9, 13.6, 6.9);
  g.restore();
  g.fillStyle = '#a9573f';
  g.save();
  g.translate(757.1, -246.05);
  g.rotate(0.258);
  g.fillRect(-10.11, -11.24, 20.22, 22.48);
  g.restore();
  g.fillRect(MAIN.x - 39 * MAIN_PLAN, MAIN.z - 35 * MAIN_PLAN, 78 * MAIN_PLAN, 70 * MAIN_PLAN);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const pass of [0, 1])
    for (const r of ROADS.toSorted((a, b) => Number(a.elevated ?? false) - Number(b.elevated ?? false))) {
      g.strokeStyle = pass ? (r.elevated ? FLYOVER : r.tram ? '#d9e6de' : '#b9c4bf') : '#0b1517';
      g.lineWidth = r.hw * 2 + (pass ? 0 : 5);
      g.beginPath();
      for (let i = 0; i < r.n; i += 2) g.lineTo(r.x[i], r.z[i]);
      g.stroke();
    }
  sheet = c;
  return c;
}

const paths = new Map<string, Path2D>();
/** Draws a mark upright on a map that has been turned by `turn` and scaled by `k`, `size` CSS pixels across. */
function stamp(
  g: CanvasRenderingContext2D,
  mark: Mark,
  at: { x: number; z: number },
  { k, turn, px }: View,
  { large, spin = 0, colour = mark.colour }: { large: boolean; spin?: number; colour?: string },
) {
  let path = paths.get(mark.path);
  if (!path) paths.set(mark.path, (path = new Path2D(mark.path)));
  const scale = (mark.size[large ? 1 : 0] * px) / 24;
  g.save();
  g.translate(at.x, at.z);
  g.rotate(spin - turn);
  g.scale(scale / k, scale / k);
  g.translate(-12, -12);
  // the dark casing goes underneath, so that it never eats into a small shape
  g.strokeStyle = '#15120f';
  g.lineWidth = (3.5 * px) / scale;
  g.lineJoin = 'round';
  g.stroke(path);
  g.fillStyle = colour;
  g.fill(path);
  g.restore();
}

/** The side jobs worth a mark: those on offer now, and the counter where a running delivery is called off. */
function jobStarts({ director, jobs }: Game) {
  // the rule of `Jobs.free`, without which no job is offered
  const free = !busy(director.mission, director.run?.step ?? 0) && heatLevel(world.get(HeatState)?.points ?? 0) === 0;
  return (['delivery', 'race', 'taxi'] as const).filter((kind) =>
    jobs.running ? kind === 'delivery' && jobs.running.kind === 'food' : free,
  );
}

interface View {
  /** Canvas pixels for each metre of ground, the angle the map is turned by, and canvas pixels for each CSS pixel. */
  k: number;
  turn: number;
  px: number;
}

function drawMap(
  g: CanvasRenderingContext2D,
  game: Game,
  size: { width: number; height: number },
  { zoom, turn, centre, px }: { zoom: number; turn: number; centre: { x: number; z: number }; px: number },
  /** Written over the streets and under the marks, on the large map only. */
  names?: () => void,
) {
  const view = { k: size.width / zoom, turn, px };
  const large = names !== undefined;
  g.setTransform(1, 0, 0, 1, 0, 0);
  // the land past the edge of the sheet
  g.fillStyle = '#1c2b29';
  g.fillRect(0, 0, size.width, size.height);
  g.translate(size.width / 2, size.height / 2);
  g.rotate(turn);
  g.scale(view.k, view.k);
  g.translate(-centre.x, -centre.z);
  g.drawImage(mapSheet(), BOUNDS.minX, BOUNDS.minZ - 60 / S, SIZE.x, SIZE.z + 120 / S);
  g.lineCap = 'round';
  g.strokeStyle = MARKS.target.colour;
  g.lineWidth = 6;
  g.beginPath();
  for (const s of game.gps) {
    const dir = s.to > s.from ? 1 : -1;
    for (let i = s.from; (s.to - i) * dir >= 0; i += dir * 3) {
      const p = onRoad(s.road, i, 0);
      g.lineTo(p.x, p.z);
    }
  }
  for (const p of game.walk) g.lineTo(p.x, p.z);
  g.stroke();
  names?.();
  const put = (mark: Kind, x: number, z: number, colour?: string) => {
    stamp(g, MARKS[mark], { x, z }, view, { large, ...(colour && { colour }) });
  };
  for (const b of game.businesses.places) put(b.trade === 'niko' ? 'dealer' : b.trade, b.x, b.z);
  for (const kind of jobStarts(game)) put(kind, JOB_STARTS[kind].x, JOB_STARTS[kind].z);
  // jade tigers still to be found show once they are close
  const { tigers } = useStore.getState().save;
  const at = game.player.position;
  for (const [i, [x, , z]] of TIGERS.entries())
    if (!tigers.includes(i) && Math.hypot(x - at.x, z - at.z) < 90) put('tiger', x, z);
  for (const { person } of game.gunmen.standing) put('gang', person.root.position.x, person.root.position.z);
  for (const { person, dead } of game.police.guards)
    if (dead < 0) put('police', person.root.position.x, person.root.position.z);
  for (const u of game.police.units)
    put('police', u.car.position.x, u.car.position.z, Math.floor(performance.now() / 220) % 2 ? '#ff4a3a' : undefined);
  const t = game.director.target;
  if (t) {
    const [dx, dz] = [t.x - centre.x, t.z - centre.z];
    const d = Math.hypot(dx, dz);
    const lim = zoom * 0.42;
    // only the minimap, which shows a part of the district, holds a far objective at its edge
    const q = !large && d > lim ? lim / d : 1;
    const spot = { x: centre.x + dx * q, z: centre.z + dz * q };
    // under your arrow a bigger star shows round it, still on its spot
    const under = Math.hypot(spot.x - game.player.position.x, spot.z - game.player.position.z) < (14 * px) / view.k;
    stamp(g, under ? { ...MARKS.target, size: [26, 32] } : MARKS.target, spot, view, { large });
  }
  const p = game.player;
  // the arrow points where you face, however the map is turned
  stamp(g, MARKS.you, { x: p.position.x, z: p.position.z }, view, { large, spin: turn + Math.PI - p.heading });
}

/** Attaches a canvas to the game's display clock. Returned cleanup runs when React removes it. */
const follow = (game: Game) => (el: HTMLCanvasElement) => {
  const px = Math.min(2, devicePixelRatio);
  el.width = el.height = Math.round(el.clientWidth * px);
  const g = context2d(el);
  return game.onDisplay(() => {
    const fast = Math.min(1, game.player.speed / 24);
    drawMap(g, game, el, { zoom: 150 + fast * 110, turn: game.rig.yaw, centre: game.player.position, px });
  }, 20);
};
function Minimap() {
  return <canvas ref={follow(useGame())} aria-hidden="true" className="size-full rounded-full" />;
}

/**
 * Street and place names, written along the roads the way a survey sheet does it. Places come first, the big ones before
 * the small. A name that would land on another, or on a mark, moves or is left out.
 */
function letter(
  g: CanvasRenderingContext2D,
  k: number,
  dense: boolean,
  marks: readonly { x: number; z: number }[],
  shops: readonly { x: number; z: number; name: string; zh: string }[],
  /** The part of the district on show, which no shop name may hang out of. */
  view: typeof BOUNDS,
) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.strokeStyle = '#15120f';
  g.lineWidth = 3 / k;
  const taken: Box[] = marks.map(({ x, z }) => ({ x, z, w: 16 / k, h: 16 / k }));
  const edges = { minX: BOUNDS.minX, maxX: BOUNDS.maxX, minZ: BOUNDS.minZ, maxZ: BOUNDS.maxZ };
  /** `gap` is the room a name keeps on either side, in CSS pixels. */
  const write = (
    text: string,
    size: number,
    spots: readonly { x: number; z: number; turn: number }[],
    { within = edges, gap = 0 } = {},
  ) => {
    g.font = `700 ${size / k}px "Barlow Semi Condensed", "Chiron Hei HK"`;
    const [long, tall] = [g.measureText(text).width + (gap * 2) / k, (size + gap) / k];
    const boxes = spots.map(({ x, z, turn }) => {
      const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
      return { x, z, turn, w: long * cos + tall * sin, h: long * sin + tall * cos };
    });
    const free = freeSpot(boxes, taken, within);
    if (!free) return;
    g.save();
    g.translate(free.x, free.z);
    g.rotate(free.turn);
    g.strokeText(text, 0, 0);
    g.fillText(text, 0, 0);
    g.restore();
  };
  g.fillStyle = '#ffb454';
  for (const p of PLACES.filter((place) => place.r > 23).toSorted((a, b) => b.r - a.r))
    write(
      nameOf(p),
      12,
      [0, -1.1, 1.1].map((lines) => ({ x: p.x, z: p.z + (lines * 12) / k, turn: 0 })),
    );
  g.fillStyle = '#f3f3ee';
  for (const r of ROADS) {
    if (!dense || r.len < 200) continue;
    // Label each distinct name segment along multi-name arterials (e.g. Shing Sai / Praya / Catchick).
    const runs: { name: string; zh: string; start: number; end: number }[] = [];
    for (let i = 0; i < r.n - 1; i++) {
      const seg = roadName(r, i);
      const prev = runs.at(-1);
      if (prev && prev.name === seg.name) prev.end = i + 1;
      else runs.push({ name: seg.name, zh: seg.zh, start: i, end: i + 1 });
    }
    for (const run of runs) {
      if (run.end - run.start < 30) continue;
      write(
        nameOf(run),
        11,
        [0.45, 0.25, 0.72].map((t) => {
          const i = Math.floor(run.start + (run.end - run.start) * t);
          const a = Math.atan2(r.tz[i] ?? 0, r.tx[i] ?? 1);
          return { x: r.x[i] ?? 0, z: r.z[i] ?? 0, turn: Math.abs(a) > Math.PI / 2 ? a + Math.PI : a };
        }),
      );
    }
  }
  // shops come last, so that they only take room that nothing else wants
  g.fillStyle = '#b9c4bf';
  for (const s of shops)
    write(
      nameOf(s),
      12,
      [0, -1.2, 1.2].map((lines) => ({ x: s.x, z: s.z + (lines * 12) / k, turn: 0 })),
      { within: view, gap: 3 },
    );
}
const CENTRE = { x: (BOUNDS.minX + BOUNDS.maxX) / 2, z: (BOUNDS.minZ + BOUNDS.maxZ) / 2 };
/** How much closer the large map looks when zoomed in. */
const ZOOM = 5;
/** Shop names show once a metre of street has this many CSS pixels of map. */
const READABLE = 1.5;
const clampTo = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const wholeMap = (game: Game, zoomed: boolean) => (el: HTMLCanvasElement) => {
  const g = context2d(el);
  const zoom = zoomed ? SIZE.x / ZOOM : SIZE.x;
  const centre = zoomed ? { x: game.player.position.x, z: game.player.position.z } : CENTRE;
  // the picture is fitted inside its box, so the smaller of the two ratios is the one it is shown at
  const fit = () => Math.min(el.clientWidth / el.width, el.clientHeight / el.height);
  const draw = () => {
    const shown = fit();
    if (!shown) return;
    drawMap(g, game, el, { zoom, turn: 0, centre, px: 1 / shown }, () => {
      // sizes are in CSS pixels, so names stay readable however small the map is shown
      const { target } = game.director;
      const cafe = TARGETS['cafe'];
      const fixed = [...game.businesses.places, ...jobStarts(game).map((kind) => JOB_STARTS[kind]), cafe];
      // the markers that move: the gang, the police and the next objective
      const moving = [
        ...game.gunmen.standing.map((s) => s.person.root.position),
        ...game.police.units.map((u) => u.car.position),
        ...game.police.guards.filter((s) => s.dead < 0).map((s) => s.person.root.position),
        ...(target ? [target] : []),
      ];
      const marks = [...fixed, ...moving, game.player.position];
      const k = (el.width * shown) / zoom;
      const tall = (zoom * el.height) / el.width;
      const near =
        k < READABLE
          ? []
          : fronts.filter(
              (s) =>
                Math.abs(s.x - centre.x) < zoom / 2 &&
                Math.abs(s.z - centre.z) < tall / 2 &&
                openAt(s.opens, s.duration, game.world.sky.minutes) &&
                clearOfMarks(s, fixed, moving, k),
            );
      const view = {
        minX: centre.x - zoom / 2,
        maxX: centre.x + zoom / 2,
        minZ: centre.z - tall / 2,
        maxZ: centre.z + tall / 2,
      };
      letter(g, k, el.width * shown > 600 || zoomed, marks, near, view);
    });
  };
  let last: { x: number; y: number } | null = null;
  let due = 0;
  // zoomed in, a finger or a mouse drags the map about
  const down = (e: PointerEvent) => {
    if (!zoomed) return;
    el.setPointerCapture(e.pointerId);
    last = { x: e.clientX, y: e.clientY };
  };
  const move = (e: PointerEvent) => {
    if (!last) return;
    // or the game would take the drag for a look around
    e.stopPropagation();
    const metres = zoom / (el.width * fit());
    centre.x = clampTo(centre.x - (e.clientX - last.x) * metres, BOUNDS.minX, BOUNDS.maxX);
    centre.z = clampTo(centre.z - (e.clientY - last.y) * metres, BOUNDS.minZ, BOUNDS.maxZ);
    last = { x: e.clientX, y: e.clientY };
    // once a frame, however often the finger reports
    due ||= requestAnimationFrame(() => {
      due = 0;
      draw();
    });
  };
  const up = () => {
    last = null;
  };
  const heard = [
    ['pointerdown', down],
    ['pointermove', move],
    ['pointerup', up],
    ['pointercancel', up],
  ] as const;
  for (const [type, hear] of heard) el.addEventListener(type, hear);
  const stop = game.onDisplay(draw, 10);
  // at once too: the game clock may not be running
  requestAnimationFrame(draw);
  return () => {
    stop();
    cancelAnimationFrame(due);
    for (const [type, hear] of heard) el.removeEventListener(type, hear);
  };
};

function Swatch({ mark }: { readonly mark: Kind }) {
  const { path, colour } = MARKS[mark];
  return (
    <svg
      aria-hidden="true"
      viewBox="-8 -8 40 40"
      data-mark={mark}
      className="size-8 shrink-0 rounded-[3px] border-2 border-soot bg-[#1c2b29] short:size-6"
    >
      <path d={path} fill={colour} />
    </svg>
  );
}
function MapKey({ children }: { readonly children?: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="map-key min-h-0 overflow-y-auto p-2 short:py-1">
      <div className="flex items-center justify-between gap-3 border-b-2 border-soot pb-1">
        <h3 id={id} className="font-bold">
          {m.map_key()}
        </h3>
        {children}
      </div>
      <ul className="mt-2 grid gap-x-3 gap-y-1 short:mt-1">
        {KINDS.map((mark) => (
          <li key={mark} className="flex items-center gap-2 leading-tight">
            <Swatch mark={mark} />
            <span>
              <span className="block text-base font-bold">{MARKS[mark].name()}</span>
              <span className="block text-sm short:sr-only">{MARKS[mark].hint()}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What the picture shows of you and your objective, in words for whoever cannot see it. */
function Bearings() {
  const { position } = useGame().player;
  const goal = useTrait(world, Objective)?.text();
  const [near] = PLACES.toSorted(
    (a, b) =>
      Math.hypot(position.x - a.x, position.z - a.z) / a.r - Math.hypot(position.x - b.x, position.z - b.z) / b.r,
  );
  return (
    <p className="sr-only">
      {m.map_where({ place: nameOf(near) })} {goal && m.map_goal({ goal })}
    </p>
  );
}

/** The whole district, live, with what every mark on it means beside or below it. */
export function MapSheet({
  zoomed,
  className = '',
  children,
}: {
  readonly zoomed: boolean;
  readonly className?: string;
  /** Goes beside the heading of the key. */
  readonly children?: ReactNode;
}) {
  return (
    <div className={`map-sheet overflow-hidden rounded-[3px] border-[3px] border-soot bg-enamel ${className}`}>
      <div className="relative min-h-0">
        <canvas
          ref={wholeMap(useGame(), zoomed)}
          width={1800}
          height={Math.round((1800 * SIZE.z) / SIZE.x)}
          aria-hidden="true"
          className={`block size-full min-h-0 bg-[#12343d] object-contain ${zoomed ? 'cursor-grab touch-none' : ''}`}
        />
        <Bearings />
      </div>
      <MapKey>{children}</MapKey>
    </div>
  );
}
export function ZoomKey({
  zoomed,
  onZoom,
  className = '',
}: {
  readonly zoomed: boolean;
  readonly onZoom: (zoomed: boolean) => void;
  readonly className?: string;
}) {
  return (
    <button
      type="button"
      className={`plate min-h-12 px-3 py-1 text-base font-bold ${className}`}
      onClick={() => {
        onZoom(!zoomed);
      }}
    >
      {zoomed ? m.map_zoom_out() : m.map_zoom_in()}
    </button>
  );
}

const open = () => {
  world.set(Atlas, { open: true, waits: isTouch });
};
const close = () => {
  world.set(Atlas, { open: false, waits: false });
};
/** The minimap as a button: a tap or a click on it brings out the large map. */
export function OpenMap() {
  return (
    <button
      type="button"
      aria-label={m.map_open()}
      className="pointer-events-auto relative block size-full rounded-full active:ring-4 active:ring-sodium"
      onClick={open}
    >
      <Minimap />
      <span aria-hidden="true" className="absolute top-0 right-0 grid size-6 place-items-center">
        {isTouch ? (
          <span className="grid size-full place-items-center rounded-[3px] border-2 border-soot bg-enamel text-soot">
            <Maximize2 size={14} strokeWidth={2.75} />
          </span>
        ) : (
          <Key>M</Key>
        )}
      </span>
    </button>
  );
}

/** Takes the keyboard without putting it on a button, or Space would press the button and not the handbrake. */
const hold = (el: HTMLDialogElement | null) => {
  el?.focus({ preventScroll: true });
};
export function QuickMap() {
  return useTrait(world, Atlas)?.open ? <LargeMap /> : null;
}
function LargeMap() {
  const waits = useTrait(world, Atlas)?.waits;
  const [zoomed, setZoomed] = useState(false);
  const id = useId();
  return (
    <div className="pointer-events-auto absolute inset-0 grid grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center p-2">
      {/* a click beside the map closes it, and the button does the same for everyone else */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className={`absolute inset-0 ${waits ? 'bg-soot/75' : 'bg-soot/45'}`}
        onClick={close}
      />
      <dialog
        ref={hold}
        open
        aria-modal={waits}
        aria-labelledby={id}
        tabIndex={-1}
        className="relative m-0 flex h-full max-h-[max(42.5rem,85dvh)] w-full max-w-[max(66rem,min(110rem,150dvh))] flex-col gap-2 rounded-[3px] border-[3px] border-soot bg-enamel p-2 text-soot outline-none portrait:max-h-none"
      >
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <h2 id={id} className="flex items-center gap-3 text-xl font-bold">
            {m.tab_map()}
            {waits && <span className="rounded-[3px] bg-soot px-2 py-0.5 text-sm text-enamel">{m.map_held()}</span>}
          </h2>
          <ZoomKey
            zoomed={zoomed}
            onZoom={setZoomed}
            className="ml-auto portrait:max-[640px]:order-last portrait:max-[640px]:w-full"
          />
          <button type="button" className="arrow flex items-center gap-2 text-lg" onClick={close}>
            {m.close()}
            {!isTouch && (
              <span aria-hidden="true">
                <Key>M</Key>
              </span>
            )}
          </button>
        </header>
        <MapSheet zoomed={zoomed} className="min-h-0 flex-1" />
      </dialog>
    </div>
  );
}
