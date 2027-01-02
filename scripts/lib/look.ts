/**
 * Runs in the page, which has the city, and gets ready to look around in it: to draw every block in a colour of its own, and
 * have the graphics card tick off which colours show. Reading the pictures back to count them here took seven times as long
 * as drawing them.
 */
export function prepareLook() {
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
  const build = (vertex: string, fragment: string) => {
    const program = gl.createProgram();
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(kind);
      if (!shader) throw new Error('No shader');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(String(gl.getProgramInfoLog(program)));
    return program;
  };
  const program = build(
    `#version 300 es
      layout(location=0) in vec3 p; layout(location=1) in uint id; uniform mat3 turn; uniform vec3 eye; flat out uint v;
      void main() { vec3 q = turn * (p - eye); v = id; gl_Position = vec4(q.xy, -q.z * 1.0001 - 0.2, -q.z); }`,
    `#version 300 es
      precision highp float; precision highp int; flat in uint v; out uvec4 c;
      void main() { uint n = v + 1u; c = uvec4(n & 255u, n >> 8, n & 255u, n >> 8); }`,
  );
  /** Rooms ticked off on one sheet: each has a few lines of it, with a dot for every block. */
  const [SHEET, WIDE] = [64, 4096];
  const lines = Math.ceil((names.length + 1) / WIDE);
  // one point for the solid and one for the open block of every pixel, which lands on the dot of that block
  const tick = build(
    `#version 300 es
      precision highp usampler2D; uniform usampler2D picture; uniform int room;
      void main() {
        uvec4 c = texelFetch(picture, ivec2(gl_VertexID % ${S * 3}, gl_VertexID / ${S * 3}), 0);
        int n = int(gl_InstanceID == 0 ? c.x | c.y << 8 : c.z | c.w << 8);
        vec2 to = (vec2(n % ${WIDE}, room * ${lines} + n / ${WIDE}) + 0.5) / vec2(${WIDE}, ${SHEET * lines});
        gl_Position = n == 0 ? vec4(2, 2, 2, 1) : vec4(to * 2.0 - 1.0, 0, 1);
        gl_PointSize = 1.0;
      }`,
    `#version 300 es
      precision highp float; out vec4 c; void main() { c = vec4(1); }`,
  );
  const [none, sheet] = [gl.createVertexArray(), gl.createFramebuffer()];
  gl.bindFramebuffer(gl.FRAMEBUFFER, sheet);
  const dots = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, dots);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, WIDE, SHEET * lines);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, dots);
  const ticks = new Uint8Array(WIDE * SHEET * lines * 4);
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
  const picture = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, picture);
  const colours = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, colours);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8UI, S * 3, S * 2);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colours, 0);
  const depth = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT32F, S * 3, S * 2);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  const draw = (group: (typeof drawn)[number], eye: number[]) => {
    gl.bindVertexArray(group.array);
    /** How far the box round a part reaches past the eye along a direction, or against it. */
    const past = ({ middle, half }: (typeof group.parts)[number], a: number[], sign: number) =>
      sign * ((middle[0] - eye[0]) * a[0] + (middle[1] - eye[1]) * a[1] + (middle[2] - eye[2]) * a[2]) +
      half[0] * Math.abs(a[0]) +
      half[1] * Math.abs(a[1]) +
      half[2] * Math.abs(a[2]);
    for (const [k, [right, up, back]] of sides.entries()) {
      gl.viewport((k % 3) * S, Math.floor(k / 3) * S, S, S);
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
  const stride = Math.ceil(names.length / 8);
  /** Looks around from twelve eyes in each of these rooms. */
  const look = (eyes: number[], rooms: number[]) => {
    const all = rooms.map((room) => ({ room, bits: new Uint8Array(stride) }));
    for (let from = 0; from < all.length; from += SHEET) {
      const some = all.slice(from, from + SHEET);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sheet);
      gl.colorMask(true, true, true, true);
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
      for (const r of some.keys())
        for (let e = (from + r) * 36; e < (from + r) * 36 + 36; e += 3) {
          const eye = eyes.slice(e, e + 3);
          gl.useProgram(program);
          gl.bindFramebuffer(gl.FRAMEBUFFER, picture);
          gl.uniform3fv(at('eye'), eye);
          gl.enable(gl.DEPTH_TEST);
          gl.colorMask(true, true, true, true);
          gl.depthMask(true);
          gl.clearBufferuiv(gl.COLOR, 0, [0, 0, 0, 0]);
          gl.clearBufferfv(gl.DEPTH, 0, [1]);
          // an eye inside a wall sees out through its back, like the game: leaving such eyes out once hid things in plain view
          gl.enable(gl.CULL_FACE);
          gl.colorMask(true, true, false, false);
          draw(drawn[0], eye);
          gl.disable(gl.CULL_FACE);
          gl.depthMask(false);
          gl.colorMask(false, false, true, true);
          draw(drawn[1], eye);
          gl.useProgram(tick);
          gl.bindFramebuffer(gl.FRAMEBUFFER, sheet);
          gl.bindVertexArray(none);
          gl.disable(gl.DEPTH_TEST);
          gl.colorMask(true, true, true, true);
          gl.viewport(0, 0, WIDE, SHEET * lines);
          gl.uniform1i(gl.getUniformLocation(tick, 'room'), r);
          gl.drawArraysInstanced(gl.POINTS, 0, S * S * 6, 2);
        }
      gl.readPixels(0, 0, WIDE, SHEET * lines, gl.RGBA, gl.UNSIGNED_BYTE, ticks);
      if (gl.getError()) throw new Error(`Drawing failed from room ${some[0].room} on`);
      for (const [r, { bits }] of some.entries())
        for (const b of names.keys()) if (ticks[(r * lines * WIDE + b + 1) * 4]) bits[b >> 3] |= 1 << (b & 7);
    }
    // a room deep inside something sees nothing: without a row, everything is drawn from there
    const seen = all.filter(({ bits }) => bits.some(Boolean));
    const rows = new Uint8Array(seen.length * stride);
    for (const [i, { bits }] of seen.entries()) rows.set(bits, i * stride);
    return { kept: seen.map((s) => s.room), rows: rows.toBase64() };
  };
  return { triangles, names, look };
}
