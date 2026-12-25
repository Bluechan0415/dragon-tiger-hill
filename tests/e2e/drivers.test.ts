/** Who sits in the cars: the player, with every limb inside. */
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

import { expect, test } from './play';

const AXES = [0, 1, 2].flatMap((axis) => [1, -1].map((way) => new Vector3().setComponent(axis, way)));

for (const kind of ['taxi', 'sedan', 'coupe', 'patrol', 'van', 'minibus', 'bus'] as const)
  test(`nothing of the player sticks out of the ${kind}`, async ({ play }) => {
    await play.open();
    await play.start();
    await play.skipScenes();
    const { body, shell } = await play.page.evaluate((k) => {
      const { player, vehicleRegistry } = window.game;
      const car = vehicleRegistry.spawn(k, 60, 12.6, -187, 1.57, true);
      player.board(car);
      const { root, mesh } = player.person;
      const at = car.position.clone();
      const seated: number[] = [];
      // over the whole of the pose, while the springs move
      for (let moment = 0; moment < 6; moment++) {
        car.body.applyImpulse({ x: 0, y: car.body.mass() * 2, z: 0 }, true);
        for (let i = 0; i < 7; i++) window.game.tick(1 / 30);
        root.updateMatrixWorld(true);
        car.mesh.updateMatrixWorld(true);
        const into = car.mesh.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
        for (let i = 0; i < mesh.geometry.getAttribute('position').count; i += 3)
          seated.push(...mesh.getVertexPosition(i, at).applyMatrix4(into).toArray());
      }
      const surfaces = [car.model.geometry, car.model.glass].flatMap((g) => g ?? []);
      return {
        body: seated,
        shell: surfaces.map((g) => ({
          position: Array.from(g.getAttribute('position').array),
          index: Array.from(g.index?.array ?? []),
        })),
      };
    }, kind);
    const walls = shell.map(({ position, index }) => {
      const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
      return new MeshBVH(g.setIndex(index));
    });
    const open = (p: Vector3, way: Vector3) => !walls.some((w) => w.raycastFirst(new Ray(p, way), DoubleSide));
    const aside = new Vector3(0.017, 0.013, 0.019);
    const out: string[] = [];
    for (let i = 0; i < body.length; i += 3) {
      const p = new Vector3().fromArray(body, i);
      // inside there is bodywork or glass whichever way one looks; asked twice, because a ray can slip through a seam
      if (AXES.some((way) => open(p, way) && open(p.clone().add(aside), way)))
        out.push(
          p
            .toArray()
            .map((v) => v.toFixed(2))
            .join(),
        );
    }
    expect(body.length).toBeGreaterThan(3000);
    expect(out).toEqual([]);
  });
