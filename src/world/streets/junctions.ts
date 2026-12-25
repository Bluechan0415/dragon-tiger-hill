/** Where streets meet, worked out from the survey. Pure, so that rules about who may be where can be tested. */
import type { Road } from '../layout';
import { ROADS, STEP } from '../layout';

export interface Junction {
  x: number;
  z: number;
  y: number;
  r: number;
  links: { road: Road; i: number }[];
}
export const JUNCTIONS: Junction[] = [];
for (let a = 0; a < ROADS.length; a++)
  for (let b = a + 1; b < ROADS.length; b++) {
    const A = ROADS[a],
      B = ROADS[b];
    let best = 4.2,
      bi = -1,
      bj = -1;
    for (let i = 0; i < A.n; i++)
      for (let j = 0; j < B.n; j++) {
        const d = Math.hypot(A.x[i] - B.x[j], A.z[i] - B.z[j]);
        if (d < best && Math.abs(A.y[i] - B.y[j]) < 2.6) {
          best = d;
          bi = i;
          bj = j;
        }
      }
    if (bi < 0) continue;
    const x = A.x[bi],
      z = A.z[bi],
      ex = JUNCTIONS.find((q) => Math.hypot(q.x - x, q.z - z) < 9);
    if (ex) {
      for (const l of [
        { road: A, i: bi },
        { road: B, i: bj },
      ])
        if (!ex.links.some((q) => q.road === l.road)) ex.links.push(l);
    } else
      JUNCTIONS.push({
        x,
        z,
        y: A.y[bi],
        r: Math.max(A.hw, B.hw),
        links: [
          { road: A, i: bi },
          { road: B, i: bj },
        ],
      });
  }

const arms = JUNCTIONS.flatMap((j) =>
  j.links.flatMap(({ road: r, i }) =>
    ([-1, 1] as const).map((dir) => {
      const reach = Math.max(...j.links.filter((l) => l.road !== r).map((l) => l.road.hw + l.road.walk), 0) + 2.4;
      const c = i + dir * Math.round(reach / STEP);
      const painted =
        !(r.elevated || r.hill || r.id === 'EGD') &&
        !(r.id === 'CEN' && r.z[c] > -194) &&
        c >= 3 &&
        c <= r.n - 4 &&
        !j.links.some((l) => l.road.elevated);
      return { road: r, i, c, dir, painted };
    }),
  ),
);
/** Where yellow bars are painted: across `road` at sample `c`, on the `dir` side of a junction. */
export const CROSSINGS = arms.filter((a) => a.painted);
