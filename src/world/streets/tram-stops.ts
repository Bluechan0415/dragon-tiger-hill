/** Where trams call on Des Voeux Road West, in route order from the western end to the eastern end. */
import { openEnds, road } from '../layout';

export interface TramStop {
  id: string;
  name: string;
  zh: string;
  /** Position along Des Voeux Road West, in road samples. */
  s: number;
  /** Metres ahead of the berth where a platform stands. Only a stop beside street furniture needs its own. */
  along?: number;
}

// Surveyed kerbs. Recompute the sample after extending either end of the tram route.
const stopAt = (x: number) => road('DVR').x.findIndex((v) => v >= x);
export const TRAM_STOPS: readonly TramStop[] = [
  { id: 'kennedy-town', name: 'Kennedy Town', zh: '堅尼地城', s: 12 },
  { id: 'whitty-street-depot', name: 'Whitty Street Depot', zh: '屈地街電車廠', s: 290, along: 2.8 },
  { id: 'water-street', name: 'Water Street', zh: '水街', s: 433 },
  { id: 'western-street', name: 'Western Street', zh: '西邊街', s: 525 },
  { id: 'western-market', name: 'Western Market', zh: '西港城', s: stopAt(806), along: 1.25 },
];

/** Seconds a tram stands at a stop while nobody is waiting on its platform. */
export const TRAM_DWELL = 5;
/** And how many more it holds its doors for somebody who is, so that the trams behind it are not kept there. */
export const TRAM_HOLD = 10;
/** How near a platform a person must be to count as waiting there. */
export const TRAM_PLATFORM_REACH = 5.2;
/** How many road samples ahead of the berth the platform and its rail opening sit. */
export const TRAM_PLATFORM_AHEAD = 2.2;
/**
 * The eastern turnback extends into the ten metre traffic buffer. Keep the nose clear of
 * the water barriers across the end of the road, while leaving the last berth room for a following tram.
 * The western line now ends at Cadogan Street. Leave six metres of track ahead of the cab there.
 */
const TRAM_TERMINAL_INSET = 2;
/** Where a tram of each direction rests at the end of the line, beyond its last berth. */
export const tramTerminalS = (dir: 1 | -1): number => {
  const [first, last] = openEnds(road('DVR'));
  return dir > 0 ? last + TRAM_TERMINAL_INSET : first + 3;
};
