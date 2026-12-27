/**
 * Everyone who only walks or drives by, in one draw for the picture and one for the shadows. Each person is still posed by their
 * own `Person`, so they move exactly like the player does; their bones share one texture instead of having one each.
 */
import {
  attribute,
  batchIndirectIndex,
  Fn,
  int,
  ivec2,
  mat4,
  type Nd,
  normalGeometry,
  normalLocal,
  positionGeometry,
  textureLoad,
  varying,
  vec4,
} from 'three/tsl';
import {
  BatchedMesh,
  type BufferGeometry,
  Float32BufferAttribute,
  FloatType,
  DataTexture,
  type Material,
  RGBAFormat,
  Sphere,
  Vector3,
} from 'three/webgpu';

import { MOVING } from '../../core/geometry/geometry-builder';
import { fading } from '../../core/rendering/detail';
import { type CharacterFlyweight, CROWD, OFFICERS, type Person, PERSON_REACH } from './person';
import { BONES } from './skeleton';

/** Texels in a row, four for each bone. Every person has a row. */
const WIDE = BONES.length * 4;

/** Bends the body to the bones in the row of whoever is being drawn. The bones are in world space already. */
const posed = (bones: DataTexture) => {
  const bone = (i: Nd) => {
    const texel = (k: number) => textureLoad(bones, ivec2(int(i).mul(4).add(k), int(batchIndirectIndex)));
    return mat4(texel(0), texel(1), texel(2), texel(3));
  };
  return Fn(() => {
    const [index, weight] = [attribute('skinIndex', 'uvec4'), attribute('skinWeight', 'vec4')];
    const skin = bone(index.x)
      .mul(weight.x)
      .add(bone(index.y).mul(weight.y))
      .add(bone(index.z).mul(weight.z))
      .add(bone(index.w).mul(weight.w))
      .toVar();
    normalLocal.assign(skin.mul(vec4(normalGeometry, 0)).xyz);
    return skin.mul(vec4(positionGeometry, 1)).xyz;
  })();
};

export class PedestrianBatch {
  readonly mesh: BatchedMesh;
  private readonly shapes = new Map<BufferGeometry, number>();
  private readonly bones: DataTexture;
  private readonly matrices: Float32Array;
  private used = 0;

  /** `clothe` makes the material that takes its pictures from the given layer. */
  constructor(
    cast: ReadonlyMap<string, CharacterFlyweight>,
    clothe: (layer: Nd) => Material,
    private readonly most: number,
  ) {
    this.matrices = new Float32Array(WIDE * 4 * most);
    this.bones = new DataTexture(this.matrices, WIDE, most, RGBAFormat, FloatType);
    // layers are cut to whole numbers, and across a triangle 7 may come out as 6.9999
    const material = Object.assign(clothe(varying(attribute('layer', 'float')).add(0.5)), {
      positionNode: posed(this.bones),
    });
    const looks = [...CROWD, ...OFFICERS].flatMap((name) => cast.get(name) ?? []);
    const bodies = looks.flatMap(({ geometry, far, layer }) => [geometry, far].map((body) => ({ body, layer })));
    const total = (count: (g: BufferGeometry) => number) => bodies.reduce((sum, { body }) => sum + count(body), 0);
    this.mesh = new BatchedMesh(
      most,
      total((g) => g.getAttribute('position').count),
      total((g) => g.index?.count ?? 0),
      fading(material),
    );
    for (const { body, layer } of bodies) {
      const one = body.clone();
      const { count } = one.getAttribute('position');
      one.setAttribute('layer', new Float32BufferAttribute(new Float32Array(count).fill(layer), 1));
      // generous enough for someone lying down
      one.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 2);
      this.shapes.set(body, this.mesh.addGeometry(one));
    }
    for (let i = 0; i < most; i++) this.mesh.setVisibleAt(this.mesh.addInstance(0), false);
    // each person is left out on their own, by the camera and by the sun
    this.mesh.frustumCulled = false;
    this.mesh.sortObjects = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.layers.enable(MOVING);
    Object.assign(this.mesh.userData, { reach: PERSON_REACH, living: true });
  }
  /** Draws someone as they stand now. Their bones have to be up to date. */
  add({ root, mesh: { geometry, skeleton, visible } }: Person) {
    const { boneMatrices } = skeleton;
    const shape = this.shapes.get(geometry);
    if (!visible || shape === undefined || !boneMatrices || this.used >= this.most) return;
    skeleton.update();
    this.matrices.set(boneMatrices, this.used * WIDE * 4);
    this.mesh.setGeometryIdAt(this.used, shape).setMatrixAt(this.used, root.matrixWorld).setVisibleAt(this.used, true);
    this.used += 1;
  }
  commit() {
    for (let i = this.used; i < this.most; i++) this.mesh.setVisibleAt(i, false);
    this.mesh.visible = this.used > 0;
    this.bones.needsUpdate = true;
    this.used = 0;
  }
}
