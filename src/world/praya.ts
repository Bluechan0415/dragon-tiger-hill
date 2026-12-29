/** The straight run of Praya, measured from Holland Street. Positive u follows the tram east, v runs inland. */
export const PRAYA = { x: -434, z: -70, ry: 0.72 };
const c = Math.cos(PRAYA.ry);
const s = Math.sin(PRAYA.ry);

export function onPraya(u: number, v: number) {
  return { x: PRAYA.x + u * c + v * s, z: PRAYA.z - u * s + v * c };
}

export function fromPraya(x: number, z: number) {
  const dx = x - PRAYA.x;
  const dz = z - PRAYA.z;
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}
