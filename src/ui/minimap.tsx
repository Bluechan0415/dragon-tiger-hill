/** Rotating street map, painted once from the survey and then re-projected every few frames. */
import { onRoad } from '../actors/vehicles/road-network';
import { context2d } from '../core/rendering/canvas';
import type { Game } from '../game/game';
import { TIGERS } from '../game/story';
import { m, nameOf } from '../i18n';
import { useStore } from '../state/settings';
import { BUSINESSES } from '../systems/economy/businesses';
import { FOOTPRINTS } from '../world/buildings/city';
import { BOUNDS, PADS, PLACES, ROADS, SIZE } from '../world/layout';
import { useGame } from './context';

const S = 1.6;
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
  g.fillRect(BOUNDS.minX, BOUNDS.minZ, SIZE.x, SIZE.z);
  g.fillStyle = '#1b3a2c';
  g.fillRect(BOUNDS.minX, 140, SIZE.x, 400);
  g.fillStyle = '#5c3a2c';
  for (const p of PADS) g.fillRect(p.x0, p.z0, p.x1 - p.x0, p.z1 - p.z0);
  g.fillStyle = '#33423f';
  for (const f of FOOTPRINTS) {
    g.save();
    g.translate(f.x, f.z);
    g.rotate(-f.ry);
    g.fillRect(-f.w / 2, -f.d / 2, f.w, f.d);
    g.restore();
  }
  g.fillStyle = '#a9573f';
  g.fillRect(59, -28, 78, 62);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const pass of [0, 1])
    for (const r of ROADS.toSorted((a, b) => Number(a.elevated ?? false) - Number(b.elevated ?? false))) {
      g.strokeStyle = pass ? (r.elevated ? '#ffd9a0' : r.tram ? '#d9e6de' : '#b9c4bf') : '#0b1517';
      g.lineWidth = r.hw * 2 + (pass ? 0 : 5);
      g.beginPath();
      for (let i = 0; i < r.n; i += 2) g.lineTo(r.x[i], r.z[i]);
      g.stroke();
    }
  sheet = c;
  return c;
}

function drawMap(
  g: CanvasRenderingContext2D,
  game: Game,
  size: { width: number; height: number },
  zoom: number,
  turn: number,
  centre: { x: number; z: number },
) {
  const k = size.width / zoom;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, size.width, size.height);
  g.translate(size.width / 2, size.height / 2);
  g.rotate(turn);
  g.scale(k, k);
  g.translate(-centre.x, -centre.z);
  g.drawImage(mapSheet(), BOUNDS.minX, BOUNDS.minZ - 60 / S, SIZE.x, SIZE.z + 120 / S);
  g.lineCap = 'round';
  g.strokeStyle = '#ffb454';
  g.lineWidth = 6;
  g.beginPath();
  for (const s of game.gps) {
    const dir = s.to > s.from ? 1 : -1;
    for (let i = s.from; (s.to - i) * dir >= 0; i += dir * 3) {
      const p = onRoad(s.road, i, 0);
      g.lineTo(p.x, p.z);
    }
  }
  g.stroke();
  const dot = (x: number, z: number, r: number, c: string) => {
    g.fillStyle = '#081114';
    g.beginPath();
    g.arc(x, z, (r + 1.6) / k, 0, 7);
    g.fill();
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, z, r / k, 0, 7);
    g.fill();
  };
  const marks = { dealer: '#d98cff', clinic: '#5fead6', shop: '#ffe066' };
  for (const b of BUSINESSES) dot(b.x, b.z, 3.5, marks[b.trade]);
  for (const u of game.police.units)
    dot(u.car.position.x, u.car.position.z, 4, Math.floor(performance.now() / 220) % 2 ? '#ff4a3a' : '#4a86ff');
  for (const { person, dead } of game.police.guards)
    if (dead < 0) dot(person.root.position.x, person.root.position.z, 3, '#4a86ff');
  for (const { person } of game.gunmen.standing) dot(person.root.position.x, person.root.position.z, 3.5, '#ff4a3a');
  // jade tigers still to be found show once they are close
  const { tigers } = useStore.getState().save;
  const at = game.player.position;
  for (const [i, [x, , z]] of TIGERS.entries())
    if (!tigers.includes(i) && Math.hypot(x - at.x, z - at.z) < 90) dot(x, z, 4.5, '#3fe0a0');
  const t = game.director.target;
  if (t) {
    const [dx, dz] = [t.x - centre.x, t.z - centre.z];
    const d = Math.hypot(dx, dz);
    const lim = zoom * 0.45;
    const q = d > lim ? lim / d : 1;
    dot(centre.x + dx * q, centre.z + dz * q, 6, '#ffb454');
  }
  const p = game.player;
  g.save();
  g.translate(p.position.x, p.position.z);
  g.rotate(Math.PI - p.heading);
  g.scale(1 / k, 1 / k);
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#081114';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(0, -10);
  g.lineTo(7, 8);
  g.lineTo(0, 4);
  g.lineTo(-7, 8);
  g.closePath();
  g.stroke();
  g.fill();
  g.restore();
}

/** Attaches a canvas to the game's display clock. Returned cleanup runs when React removes it. */
const follow = (game: Game) => (el: HTMLCanvasElement) => {
  const size = Math.round(el.clientWidth * Math.min(2, devicePixelRatio));
  el.width = el.height = size;
  const g = context2d(el);
  return game.onDisplay(() => {
    const fast = Math.min(1, game.player.speed / 24);
    drawMap(g, game, el, 150 + fast * 110, game.rig.yaw, game.player.position);
  }, 20);
};
export function Minimap() {
  return <canvas ref={follow(useGame())} aria-hidden="true" className="size-full rounded-full" />;
}

/** Street and place names, written along the roads the way a survey sheet does it. */
function letter(g: CanvasRenderingContext2D, k: number, dense: boolean) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.strokeStyle = '#15120f';
  g.lineWidth = 3 / k;
  const write = (text: string, x: number, z: number, turn: number, size: number) => {
    g.save();
    g.translate(x, z);
    g.rotate(turn);
    g.font = `700 ${size / k}px "Barlow Semi Condensed", "Chiron Hei HK"`;
    g.strokeText(text, 0, 0);
    g.fillText(text, 0, 0);
    g.restore();
  };
  g.fillStyle = '#f3f3ee';
  for (const r of ROADS) {
    if (!dense || r.len < 240) continue;
    const i = Math.floor(r.n * 0.3);
    const a = Math.atan2(r.tz[i], r.tx[i]);
    write(nameOf(r), r.x[i], r.z[i], Math.abs(a) > Math.PI / 2 ? a + Math.PI : a, 11);
  }
  g.fillStyle = '#ffb454';
  for (const p of PLACES) if (p.r > 23) write(nameOf(p), p.x, p.z, 0, 12);
}
const wholeMap = (game: Game) => (el: HTMLCanvasElement | null) => {
  if (!el) return;
  el.width = 1800;
  el.height = Math.round((1800 * SIZE.z) / SIZE.x);
  const centre = { x: (BOUNDS.minX + BOUNDS.maxX) / 2, z: (BOUNDS.minZ + BOUNDS.maxZ) / 2 };
  const g = context2d(el);
  drawMap(g, game, { width: el.width, height: el.height }, SIZE.x, 0, centre);
  // sizes are in CSS pixels, so names stay readable however small the map is shown
  letter(g, el.clientWidth / SIZE.x, el.clientWidth > 600);
};
export function CityMap() {
  return (
    <figure>
      <canvas ref={wholeMap(useGame())} aria-hidden="true" className="block h-auto w-full rounded-[3px]" />
      <figcaption className="mt-2">{m.map_legend()}</figcaption>
    </figure>
  );
}
