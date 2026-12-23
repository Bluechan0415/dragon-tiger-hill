import type { Nd, Num } from 'three/tsl';
/** Typing for the post-processing nodes in use, expressed in terms of this project's shader node type. */
import type { Camera } from 'three/webgpu';

export function bloom(input: Nd, strength?: Num, radius?: Num, threshold?: Num): Nd;
export function fxaa(input: Nd): Nd;
export interface OcclusionNd extends Nd {
  resolutionScale: number;
  getTextureNode(): Nd;
}
export function ao(depth: Nd, normal: Nd | null, camera: Camera): OcclusionNd;
