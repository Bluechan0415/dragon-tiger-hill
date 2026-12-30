/** Smithfield meets the tram at the origin. u runs east on Catchick, v uphill.
 * The map scales this street grid separately from the bend at Sands Street. */
export const SMITHFIELD = { x: -591, z: 17, ry: Math.atan2(8, 42) };
const c = Math.cos(SMITHFIELD.ry);
const s = Math.sin(SMITHFIELD.ry);

export function atSmithfield(u: number, v: number) {
  return { x: SMITHFIELD.x + u * c + v * s, z: SMITHFIELD.z - u * s + v * c };
}

export function fromSmithfield(x: number, z: number) {
  const dx = x - SMITHFIELD.x;
  const dz = z - SMITHFIELD.z;
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

export function smithfieldPoint(u: number, v: number, y: number): [number, number, number] {
  const { x, z } = atSmithfield(u, v);
  return [x, z, y];
}

// OSM 2555174996–8. Points on the forecourts immediately outside the glazed pavilions.
export const KET_EXITS = {
  A: { ...atSmithfield(10.1, 134), y: 12.2 },
  B: { ...atSmithfield(62, 94.8), y: 6.7 },
  C: { ...atSmithfield(-26, 127.7), y: 9.96 },
};

export function inKennedyTown(x: number, z: number) {
  const { u, v } = fromSmithfield(x, z);
  if (v < -49 || v > 155) return false;
  if (v < 31) return u < 105 + v * 0.56;
  if (v < 90) return u < 139;
  return u < 145 - (v - 90) * 1.46;
}
