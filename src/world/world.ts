/** Assembles every static part of the world. */
import { Group, type Material, type Scene, type Texture, Vector3 } from 'three/webgpu';

import { Kit } from '../core/geo';
import type { Quality } from '../core/quality';
import type { Graphics } from '../core/renderer';
import { m } from '../i18n';
import type { Text } from '../logic/mission';
import { buildCampus } from './campus';
import { buildCity } from './city';
import { Harbour } from './harbour';
import { commitLights } from './lightmap';
import { createMaterials } from './materials';
import { buildNature } from './nature';
import { buildRoads } from './roads';
import { Sky } from './sky';
import { buildTerrain } from './terrain';
import { Weather } from './weather';

export interface World {
  mats: Record<string, Material>;
  sky: Sky;
  weather: Weather;
  harbour: Harbour;
  person: (map: Texture, normal: Texture) => Material;
}
const NO_CAST = new Set(['road', 'walk', 'decal', 'neon', 'glass', 'terrain', 'tile', 'paver', 'sign']);
const breathe = () =>
  new Promise<void>((done) => {
    setTimeout(done, 0);
  });

export async function buildWorld(
  scene: Scene,
  gfx: Graphics,
  q: Quality,
  progress: (label: Text, amount: number) => void,
): Promise<World> {
  progress(m.load_bricks, 0.08);
  await breathe();
  const { mats, noise, person } = createMaterials({
    reflectSamples: q.reflect,
    interiors: q.interiors,
    texSize: q.tex,
  });
  const root = new Group();
  const kit = new Kit();
  progress(m.load_roads, 0.22);
  await breathe();
  buildRoads(kit);
  progress(m.load_city, 0.36);
  await breathe();
  buildCity(kit, q.trees > 0.5 ? 1 : 0);
  progress(m.load_main, 0.5);
  await breathe();
  buildCampus(kit);
  root.add(kit.finish(mats, { cast: (name) => q.shadows > 0 && !NO_CAST.has(name) }), buildTerrain(mats['terrain']));
  progress(m.load_hill, 0.64);
  await breathe();
  root.add(buildNature(mats, q.trees));
  progress(m.load_harbour, 0.74);
  await breathe();
  commitLights();
  const harbour = new Harbour(mats, noise);
  const weather = new Weather({ rain: q.rain, splash: q.splash, debris: q.debris });
  root.add(harbour.group, weather.group);
  scene.add(root);
  const sky = new Sky(gfx.renderer, scene, noise, q.shadows);
  sky.update(new Vector3(98, 55, -40), true);
  return { mats, sky, weather, harbour, person };
}
