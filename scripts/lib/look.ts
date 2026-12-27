/** Runs in the page, which has the city: draws every block in a colour of its own and reads back which ones show. */
export function look({ eyes, rooms }: { eyes: number[]; rooms: number[] }) {
  // solid things first, then what you can see through: that hides nothing, and is seen if nothing solid is in front
  const groups = [new Map<number, number[]>(), new Map<number, number[]>()];
  let triangles = 0;
  for (const { mesh, blocks } of window.game.world.sight.sorted()) {
    const { attributes, index } = mesh.geometry;
    const open = [mesh.material].flat().some((m) => m.transparent) || /^(?:leaf|sign)/u.test(mesh.name);
    const group = groups[open ? 1 : 0];
    triangles += blocks.length;
    for (const [t, b] of blocks.entries()) {
      const points = group.get(b) ?? [];
      group.set(b, points);
      for (let k = t * 3; k < t * 3 + 3; k++) {
        const v = index ? index.getX(k) : k;
        points.push(attributes['position'].getX(v), attributes['position'].getY(v), attributes['position'].getZ(v));
      }
    }
  }
  const names = [...new Set(groups.flatMap((g) => [...g.keys()]))];
  const numbers = new Map(names.map((b, i) => [b, i]));
  const S = 256;
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { powerPreference: 'high-performance' });
  if (!gl) throw new Error('No WebGL 2');
  const many = gl.getExtension('WEBGL_multi_draw');
  if (!many) throw new Error('No WEBGL_multi_draw');
  const program = gl.createProgram();
  for (const [kind, source] of [
    [
      gl.VERTEX_SHADER,
      `#version 300 es
      layout(location=0) in vec3 p; layout(location=1) in uint id; uniform mat3 turn; uniform vec3 eye; flat out uint v;
      void main() { vec3 q = turn * (p - eye); v = id; gl_Position = vec4(q.xy, -q.z * 1.0001 - 0.2, -q.z); }`,
    ],
    [
      gl.FRAGMENT_SHADER,
      `#version 300 es
      precision highp float; precision highp int; flat in uint v; uniform bool probe; out uvec4 c;
      void main() { uint n = probe ? (gl_FrontFacing ? 1u : 2u) : v + 1u; c = uvec4(n & 255u, n >> 8, n & 255u, n >> 8); }`,
    ],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) throw new Error('No shader');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(String(gl.getProgramInfoLog(program)));
  gl.useProgram(program);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const drawn = groups.map((group) => {
    const parts: { first: number; count: number; middle: number[]; half: number[] }[] = [];
    const total = [...group.values()].reduce((sum, p) => sum + p.length, 0);
    const [points, ids] = [new Float32Array(total), new Uint16Array(total / 3)];
    let end = 0;
    for (const [b, p] of group) {
      points.set(p, end);
      ids.fill(numbers.get(b) ?? 0, end / 3, (end + p.length) / 3);
      const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (const [i, v] of p.entries()) {
        box[i % 3] = Math.min(box[i % 3], v);
        box[(i % 3) + 3] = Math.max(box[(i % 3) + 3], v);
      }
      const [middle, half] = [1, -1].map((sign) => [0, 1, 2].map((k) => (box[k + 3] + sign * box[k]) / 2));
      parts.push({ first: end / 3, count: p.length / 3, middle, half });
      end += p.length;
    }
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    for (const [slot, data] of [points, ids].entries()) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(slot);
      if (!slot) gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    }
    gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_SHORT, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return { array, parts, firsts: new Int32Array(parts.length), counts: new Int32Array(parts.length) };
  });
  // the six sides of a cube: right, up and back
  const sides = [
    [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    [
      [-1, 0, 0],
      [0, 1, 0],
      [0, 0, -1],
    ],
    [
      [0, 0, -1],
      [0, 1, 0],
      [1, 0, 0],
    ],
    [
      [0, 0, 1],
      [0, 1, 0],
      [-1, 0, 0],
    ],
    [
      [1, 0, 0],
      [0, 0, 1],
      [0, -1, 0],
    ],
    [
      [1, 0, 0],
      [0, 0, -1],
      [0, 1, 0],
    ],
  ];
  const target = (size: number) => {
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    for (const [slot, format] of [
      [gl.COLOR_ATTACHMENT0, gl.RGBA8UI],
      [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT32F],
    ]) {
      const store = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, store);
      gl.renderbufferStorage(gl.RENDERBUFFER, format, size * 3, size * 2);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, slot, gl.RENDERBUFFER, store);
    }
    return { frame, size, pixels: new Uint8Array(size * size * 6 * 4) };
  };
  const [small, large] = [target(24), target(S)];
  gl.enable(gl.DEPTH_TEST);
  const draw = (group: (typeof drawn)[number], eye: number[], size: number) => {
    gl.bindVertexArray(group.array);
    /** How far the box round a part reaches past the eye along a direction, or against it. */
    const past = ({ middle, half }: (typeof group.parts)[number], a: number[], sign: number) =>
      sign * ((middle[0] - eye[0]) * a[0] + (middle[1] - eye[1]) * a[1] + (middle[2] - eye[2]) * a[2]) +
      half[0] * Math.abs(a[0]) +
      half[1] * Math.abs(a[1]) +
      half[2] * Math.abs(a[2]);
    for (const [k, [right, up, back]] of sides.entries()) {
      gl.viewport((k % 3) * size, Math.floor(k / 3) * size, size, size);
      gl.uniformMatrix3fv(at('turn'), true, [...right, ...up, ...back]);
      let n = 0;
      for (const part of group.parts) {
        const far = past(part, back, -1);
        if (far < 0 || [right, up].some((a) => Math.min(past(part, a, 1), past(part, a, -1)) < -far)) continue;
        group.firsts[n] = part.first;
        group.counts[n++] = part.count;
      }
      many.multiDrawArraysWEBGL(gl.TRIANGLES, group.firsts, 0, group.counts, 0, n);
    }
  };
  const view = (to: typeof small, eye: number[]) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
    gl.uniform3fv(at('eye'), eye);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.clearBufferuiv(gl.COLOR, 0, [0, 0, 0, 0]);
    gl.clearBufferfv(gl.DEPTH, 0, [1]);
  };
  const read = ({ size, pixels }: typeof small) => {
    gl.readPixels(0, 0, size * 3, size * 2, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, pixels);
    return pixels;
  };
  const stride = Math.ceil(names.length / 8);
  const seen = rooms.map((room, r) => {
    const bits = new Uint8Array(stride);
    let good = 0;
    for (let e = r * 36; e < r * 36 + 36; e += 3) {
      const eye = eyes.slice(e, e + 3);
      // an eye inside a wall or under the ground looks at the backs of things, which the game does not draw
      gl.uniform1i(at('probe'), 1);
      gl.disable(gl.CULL_FACE);
      view(small, eye);
      draw(drawn[0], eye, small.size);
      const backs = read(small).filter((v, i) => i % 4 === 0 && v === 2).length;
      if (backs > small.size * small.size * 6 * 0.15) continue;
      good += 1;
      gl.uniform1i(at('probe'), 0);
      gl.enable(gl.CULL_FACE);
      view(large, eye);
      gl.colorMask(true, true, false, false);
      draw(drawn[0], eye, S);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(false);
      gl.colorMask(false, false, true, true);
      draw(drawn[1], eye, S);
      const pixels = new Uint16Array(read(large).buffer);
      let last = 0;
      for (const n of pixels) {
        if (n && n !== last) bits[(n - 1) >> 3] |= 1 << ((n - 1) & 7);
        last = n;
      }
    }
    // there is always at least the ground to see
    if (gl.getError() || (good && !bits.some(Boolean))) throw new Error(`Nothing was drawn in room ${room}`);
    return good ? { room, bits } : null;
  });
  const kept = seen.filter((s) => s !== null);
  const rows = new Uint8Array(kept.length * stride);
  for (const [i, { bits }] of kept.entries()) rows.set(bits, i * stride);
  return { triangles, names, kept: kept.map((s) => s.room), rows: rows.toBase64() };
}
