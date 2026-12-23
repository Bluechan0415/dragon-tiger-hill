import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import {
  dot,
  float,
  Fn,
  fract,
  hash,
  mix,
  type Nd,
  pass,
  renderOutput,
  saturate,
  screenUV,
  smoothstep,
  vec3,
} from 'three/tsl';
/** WebGPU renderer (with automatic WebGL 2 fallback), post-processing stack and resolution governor. */
import {
  ACESFilmicToneMapping,
  LinearSRGBColorSpace,
  NoToneMapping,
  PCFShadowMap,
  type PerspectiveCamera,
  RenderPipeline,
  type Scene,
  SRGBColorSpace,
  WebGPURenderer,
} from 'three/webgpu';

import { clamp } from '../logic/math';
import { gradeAll } from './grade';
import type { Quality } from './quality';
import { U } from './shared';

export class Graphics {
  private pipeline: RenderPipeline | null = null;
  private direct: (() => void) | null = null;
  private scale = 1;
  private slow = 0;
  private readonly frames: number[] = [];

  private constructor(
    readonly renderer: WebGPURenderer,
    private readonly quality: Quality,
  ) {}

  static async create(stage: HTMLElement, quality: Quality, forceWebGL: boolean) {
    const renderer = new WebGPURenderer({
      antialias: quality.msaa > 0,
      samples: quality.msaa,
      forceWebGL,
      powerPreference: 'high-performance',
    });
    // phone materials grade themselves, so the canvas takes their output untouched and no second pass is needed
    renderer.toneMapping = quality.lite ? NoToneMapping : ACESFilmicToneMapping;
    renderer.outputColorSpace = quality.lite ? LinearSRGBColorSpace : SRGBColorSpace;
    // set before init: the canvas only gets its own multisampling if nothing has to be copied into it
    await renderer.init();
    renderer.shadowMap.enabled = quality.shadows > 0;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.domElement.setAttribute('role', 'img');
    renderer.domElement.setAttribute('aria-label', 'Game view: Dragon Tiger Hill');
    stage.append(renderer.domElement);
    const g = new Graphics(renderer, quality);
    return g;
  }

  /** Which graphics API actually ended up in use. */
  get backend(): 'WebGPU' | 'WebGL 2' {
    return 'isWebGPUBackend' in this.renderer.backend ? 'WebGPU' : 'WebGL 2';
  }

  compose(scene: Scene, camera: PerspectiveCamera) {
    if (this.quality.lite) {
      gradeAll(scene);
      this.direct = () => {
        this.renderer.render(scene, camera);
      };
      return;
    }
    const main = pass(scene, camera, { samples: this.quality.msaa });
    let color: Nd = main.getTextureNode('output').rgb;
    if (this.quality.ao) {
      const gtao = ao(main.getTextureNode('depth'), null, camera);
      gtao.resolutionScale = 0.5;
      const shade = gtao.getTextureNode().r;
      color = color.mul(mix(1, shade, 0.8));
    }
    if (this.quality.bloom) color = color.add(bloom(main.getTextureNode('output'), 0.34, 0.55, 1));
    const grade = Fn(() => {
      const ldr = renderOutput(color.mul(U.exposure), ACESFilmicToneMapping, SRGBColorSpace).rgb;
      const luma = dot(ldr, vec3(0.299, 0.587, 0.114));
      // teal in the shadows, amber in the lights, a touch less saturation as the storm closes in
      const toned = ldr.add(mix(vec3(-0.008, 0.008, 0.016), vec3(0.016, 0.006, -0.012), smoothstep(0.05, 0.85, luma)));
      const sat = mix(vec3(luma), toned, mix(1.12, 0.92, U.storm));
      const edge = screenUV.sub(0.5).length();
      const vignette = float(1).sub(smoothstep(0.42, 0.95, edge).mul(mix(0.5, 0.72, U.storm)));
      const grain = hash(dot(screenUV, vec3(1920.7, 81_113.3, 0).xy).add(fract(U.t).mul(977)))
        .sub(0.5)
        .mul(0.02);
      const hurt = vec3(0.5, 0.04, 0.02)
        .mul(U.hurt)
        .mul(smoothstep(0.2, 0.75, edge));
      return saturate(sat.mul(vignette).add(grain).add(hurt));
    })();
    const out = this.quality.msaa ? grade : fxaa(grade);
    this.pipeline = Object.assign(new RenderPipeline(this.renderer), { outputNode: out, outputColorTransform: false });
  }

  resize(camera: PerspectiveCamera) {
    const { innerWidth: w, innerHeight: h } = window;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.quality.dpr) * this.scale);
    this.renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  render() {
    if (this.direct) this.direct();
    else this.pipeline?.render();
  }

  /** Drops internal resolution when frames run long and restores it when there is headroom. */
  govern(dt: number, camera: PerspectiveCamera) {
    this.frames.push(dt);
    if (this.frames.length < 90) return;
    const mean = this.frames.reduce((a, b) => a + b, 0) / this.frames.length;
    this.frames.length = 0;
    const fps = 1 / mean;
    this.slow = fps < 42 ? this.slow + 1 : fps > 57 ? this.slow - 1 : 0;
    const step = this.slow >= 2 ? -0.12 : this.slow <= -4 ? 0.08 : 0;
    if (!step) return;
    const next = clamp(this.scale + step, this.quality.lite ? 0.7 : 0.6, 1);
    this.slow = 0;
    if (next !== this.scale) {
      this.scale = next;
      this.resize(camera);
    }
  }
}
