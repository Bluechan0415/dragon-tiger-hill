/** Third-person camera on yomotsu's camera-controls, with Rapier handling wall collision. */
import type { World } from '@dimforge/rapier3d-compat';
import CameraControls from 'camera-controls';
import {
  Box3,
  Matrix4,
  type PerspectiveCamera,
  Quaternion,
  Raycaster,
  Sphere,
  Spherical,
  Vector2,
  Vector3,
  Vector4,
} from 'three/webgpu';

import { castWorld } from '../../core/physics';
import { damp, wrapPi } from '../../logic/math';

CameraControls.install({
  THREE: { Box3, Matrix4, Quaternion, Raycaster, Sphere, Spherical, Vector2, Vector3, Vector4 },
});

export interface Framing {
  target: Vector3;
  distance: number;
  height: number;
  fov: number;
  behind: number | null;
  speed: number;
  /** Metres the view is shifted to the right, so you can see past your own shoulder. */
  side?: number;
  /** Distance along a ray to anything solid besides the world itself, or null. */
  blocked?: (from: Vector3, dir: Vector3, max: number) => number | null;
}

export class CameraRig {
  private readonly controls: CameraControls;
  private readonly focus = new Vector3();
  private readonly dir = new Vector3();
  /** Current distance from the subject, after walls have had their say. */
  reach = 5;
  private side = 0;
  private idle = 9;
  private shake = 0;
  /** What else was in the way on the last frame, for film shots, which are given nothing but the two points. */
  private blocked: Framing['blocked'];

  constructor(
    readonly camera: PerspectiveCamera,
    private readonly world: World,
  ) {
    this.controls = new CameraControls(camera);
    Object.assign(this.controls, {
      minPolarAngle: 0.32,
      maxPolarAngle: 1.86,
      smoothTime: 0.09,
      minDistance: 0.4,
      maxDistance: 60,
    });
  }
  get yaw() {
    return this.controls.azimuthAngle;
  }
  /** Camera kick, 0–1, or harder for a blast that says so. */
  jolt(power: number, most = 1) {
    this.shake = Math.max(this.shake, Math.min(most, power));
  }

  /** Throws the view off by a shot. Getting it back is up to whoever is aiming. */
  recoil(up: number, side: number) {
    void this.controls.rotate(side, up, true);
  }

  /** Brings the view up to the horizon. */
  level() {
    void this.controls.rotatePolarTo(1.54, false);
  }
  snap(target: Vector3, heading: number) {
    this.focus.copy(target);
    void this.controls.moveTo(target.x, target.y, target.z, false);
    void this.controls.rotateTo(heading + Math.PI, 1.32, false);
  }

  /** A fixed film shot of someone's face, moved closer if a wall or a vehicle is in the way. */
  film(eye: Vector3, at: Vector3, fov: number) {
    this.dir.copy(eye).sub(at);
    const reach = this.dir.length();
    this.dir.normalize();
    const hit = Math.min(
      castWorld(this.world, at, this.dir, reach + 0.3) ?? Infinity,
      this.blocked?.(at, this.dir, reach + 0.3) ?? Infinity,
    );
    this.camera.position.copy(at).addScaledVector(this.dir, hit === Infinity ? reach : Math.max(0.6, hit - 0.3));
    this.camera.lookAt(at);
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  update(dt: number, look: { x: number; y: number; held?: boolean }, f: Framing, shakeOn: boolean) {
    this.blocked = f.blocked;
    const moved = Math.abs(look.x) + Math.abs(look.y) > 0.0004;
    this.idle = moved || look.held ? 0 : this.idle + dt;
    // smoothing makes a sweeping view pleasant and a sight impossible to hold still
    this.controls.smoothTime = f.side ? 0.025 : 0.09;
    if (moved) void this.controls.rotate(-look.x, -look.y, true);
    // after a moment without input the camera swings back behind a moving vehicle
    if (f.behind !== null && this.idle > 0.9 && f.speed > 3) {
      const want = f.behind + Math.PI;
      const pull = wrapPi(want - this.controls.azimuthAngle) * Math.min(1, dt * 2.6);
      const tilt = (1.3 - this.controls.polarAngle) * Math.min(1, dt * 1.6);
      void this.controls.rotate(pull, tilt, false);
    }
    const stiff = f.behind === null ? 16 : 24;
    this.side = damp(this.side, f.side ?? 0, 8, dt);
    const across = this.controls.azimuthAngle;
    const [sx, sz] = [Math.cos(across) * this.side, -Math.sin(across) * this.side];
    this.focus.set(
      damp(this.focus.x, f.target.x + sx, stiff, dt),
      damp(this.focus.y, f.target.y + f.height, 14, dt),
      damp(this.focus.z, f.target.z + sz, stiff, dt),
    );
    const [az, po] = [this.controls.azimuthAngle, this.controls.polarAngle];
    this.dir.set(Math.sin(po) * Math.sin(az), Math.cos(po), Math.sin(po) * Math.cos(az));
    const max = f.distance + 0.4;
    const hit = Math.min(
      castWorld(this.world, this.focus, this.dir, max) ?? Infinity,
      f.blocked?.(this.focus, this.dir, max) ?? Infinity,
    );
    const free = hit < max ? Math.max(0.5, hit - 0.35) : f.distance;
    this.reach = free < this.reach ? damp(this.reach, free, 30, dt) : damp(this.reach, free, 4, dt);
    void this.controls.moveTo(this.focus.x, this.focus.y, this.focus.z, false);
    void this.controls.dollyTo(this.reach, false);
    this.controls.update(dt);
    this.shake = damp(this.shake, 0, 5, dt);
    if (shakeOn && this.shake > 0.01) {
      const s = this.shake * 0.16;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
    }
    const fov = damp(this.camera.fov, f.fov, 5, dt);
    if (Math.abs(fov - this.camera.fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld();
  }
}
