/**
 * Shadows of the sun and moon, from three maps.
 *
 * A sharp one around the player and a wide one beyond it hold everything that stands still. Each is kept until the
 * player or the sun has moved on, so distance costs next to nothing. The third holds people and vehicles and is drawn
 * every frame.
 */
import { cross, float, Fn, If, min, mix, positionWorld, renderGroup, shadow, smoothstep, uniform } from 'three/tsl';
import { type DirectionalLight, Vector3 } from 'three/webgpu';

import { FINE, MOVING, STILL } from '../../core/geometry/geometry-builder';
import type { Quality } from '../../core/rendering/quality';
import { U } from '../../core/rendering/shared-uniforms';

export interface Lamps {
  sun: DirectionalLight;
  wide: DirectionalLight;
  movers: DirectionalLight | null;
}
/** Half the width of the wide map, and of the one for people and vehicles, in metres. */
const WIDE = 260;
const NEARBY = 26;

// shared by everything drawn, so that moving the sharp map needs no scenery to be worked out again
const centre = uniform(new Vector3()).setGroup(renderGroup);
const close = uniform(1).setGroup(renderGroup);

/**
 * How much of the sun or moon reaches a spot, 0 to 1. With `soft` maps, which cost many reads each, a pixel skips the maps
 * that cannot change it. The simple maps of the lite tiers are read faster than that question is answered.
 */
export function castShadows({ sun, wide, movers }: Lamps, soft: boolean) {
  // Firefox refuses to compare depths inside a branch, and three.js cannot switch that check off there
  const where =
    soft && !navigator.userAgent.includes('Firefox')
      ? If
      : (_: unknown, read: () => void) => {
          read();
        };
  // made once and shared: inside the function every material would get, and keep, maps of its own
  const [near, far] = [shadow(sun, sun.shadow), shadow(wide, wide.shadow)];
  const moving = movers && shadow(movers, movers.shadow);
  return Fn(() => {
    const reach = float(1).toVar();
    // distance from the middle of the sharp map, as the light sees it
    const off = cross(positionWorld.sub(centre), U.sunDir).length().toVar();
    where(off.greaterThan(close.mul(0.8)), () => {
      reach.assign(mix(far, 1, smoothstep(WIDE * 0.65, WIDE * 0.8, off)));
    });
    where(off.lessThan(close.mul(0.95)), () => {
      reach.assign(mix(near, reach, smoothstep(close.mul(0.8), close.mul(0.95), off)));
    });
    // the darker of the two: multiplied, a person in the shade of a tower would cast a second shadow there
    if (moving) reach.assign(min(reach, moving));
    return reach;
  })();
}

/** A map that is only redrawn when the player has walked `every` metres or the light has turned. */
class Kept {
  private readonly at = new Vector3(1e6, 0, 0);
  private readonly dir = new Vector3();
  constructor(
    readonly light: DirectionalLight,
    private readonly every: number,
  ) {
    light.castShadow = true;
    light.shadow.autoUpdate = false;
  }
  refresh(focus: Vector3, dir: Vector3) {
    if (this.at.distanceToSquared(focus) < this.every ** 2 && this.dir.dot(dir) > 0.9998) return false;
    this.at.copy(focus);
    this.dir.copy(dir);
    point(this.light, focus, dir);
    this.light.shadow.needsUpdate = true;
    return true;
  }
  /** Has it redrawn at the next chance. */
  expire() {
    this.at.setX(1e6);
  }
}

/** Aims a light at a spot, in whole texels of its shadow map, so that edges never crawl. */
function point(light: DirectionalLight, at: Vector3, dir: Vector3) {
  const { camera, mapSize } = light.shadow;
  const texel = (camera.right - camera.left) / mapSize.x;
  const right = new Vector3(dir.z, 0, -dir.x).normalize();
  const up = new Vector3().crossVectors(dir, right);
  light.target.position.copy(at);
  for (const axis of [right, up]) {
    const along = at.dot(axis);
    light.target.position.addScaledVector(axis, Math.round(along / texel) * texel - along);
  }
  light.position
    .copy(dir)
    .multiplyScalar(camera.far / 2)
    .add(light.target.position);
  // only the sun is part of the scene, where the others would count as more lamps
  light.updateMatrixWorld();
  light.target.updateMatrixWorld();
}

/** Sizes a map, `half` its width in metres. `gap` is how far a shadow may start from its caster: enough to hide the map's own texels. */
function fit(light: DirectionalLight, size: number, half: number, depth: number, gap: number, layers: number[]) {
  const { shadow: s } = light;
  s.mapSize.set(size, size);
  Object.assign(s.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: depth });
  Object.assign(s, { bias: -gap / depth, normalBias: (half / size) * 2 });
  s.camera.layers.set(layers[0]);
  for (const l of layers) s.camera.layers.enable(l);
}

export class Shadows {
  private readonly sharp: Kept;
  private readonly wide: Kept;
  /** Frames still to pass before the wide map is redrawn for a change close by. */
  private later = 0;

  constructor(
    private readonly lamps: Lamps,
    q: Quality,
  ) {
    close.value = q.close;
    const { sun, wide, movers } = lamps;
    fit(sun, q.shadows, q.close, 420, 0.06, [STILL, FINE]);
    fit(wide, q.wide, WIDE, 1000, 0.3, [STILL]);
    sun.shadow.radius = 2.4;
    wide.shadow.radius = 1.5;
    if (movers) {
      fit(movers, q.movers, NEARBY, 140, 0.05, [MOVING]);
      movers.shadow.radius = 1.6;
    }
    this.sharp = new Kept(sun, q.close * 0.18);
    this.wide = new Kept(wide, 45);
  }

  /**
   * Something that stands still has come or gone. For a change close to the player, pass `far` as false: redrawing the
   * wide map stutters, so it waits until such changes have stopped for half a second or so.
   */
  expire(far = true) {
    this.sharp.expire();
    if (far) this.wide.expire();
    else this.later = 30;
  }
  /** Has both kept maps drawn again by the next frame, where they are. */
  redraw() {
    this.sharp.light.shadow.needsUpdate = true;
    this.wide.light.shadow.needsUpdate = true;
  }
  update(focus: Vector3, dir: Vector3) {
    // one map a frame, so the two never add up to a stutter
    if (this.sharp.refresh(focus, dir)) centre.value.copy(focus);
    else {
      if (this.later > 0 && --this.later === 0) this.wide.expire();
      this.wide.refresh(focus, dir);
    }
    if (this.lamps.movers) point(this.lamps.movers, focus, dir);
  }
}
