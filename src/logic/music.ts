/** What may play when, and which of several recordings comes next. */

export interface Song {
  file: string;
  name: string;
  zh: string;
}
const song = (file: string, name: string, by: string): Song => ({ file, name: `${name}, ${by}`, zh: `${name}，${by}` });
export const STATIONS = [
  {
    name: 'Sai Wan FM 88.1',
    zh: '西環電台 88.1',
    songs: [
      song('neon-1', 'NIGHTDRIV3R', 'R0B B3RY'),
      song('neon-2', 'Synthwave House', 'Slampe'),
      song('more/neon-3', 'Voltaic', 'Kevin MacLeod'),
    ],
  },
  {
    name: 'Night Watch 97.4',
    zh: '夜航台 97.4',
    songs: [
      song('lofi-1', 'Chill Lofi Inspired', 'omfgdude'),
      song('lofi-2', 'Funky Hip Hop Lofi Jam', 'omfgdude'),
      song('more/lofi-3', 'ZigZag', 'Kevin MacLeod'),
    ],
  },
  {
    name: 'Classic Hits 102.3',
    zh: '經典金曲台 102.3',
    songs: [
      song('street-1', 'My Street', 'congusbongus'),
      song('street-2', 'Midnight Drive', 'congusbongus'),
      song('more/street-3', 'Sewer Nightclub', 'section31'),
    ],
  },
  { name: 'Radio off', zh: '收音機關', songs: [] },
] satisfies { name: string; zh: string; songs: Song[] }[];

/**
 * The recordings for each mood. Those under `more/` are not saved ahead for offline play, and the single-file build does
 * not carry them.
 */
export const MOODS = {
  title: ['title', 'more/title-2'],
  walk: ['walk', 'more/walk-2', 'more/walk-3', 'more/walk-4', 'more/walk-5'],
  stealth: ['stealth', 'more/stealth-2', 'more/stealth-3', 'more/stealth-4'],
  fight: ['fight', 'more/fight-2', 'more/fight-3', 'more/fight-4'],
  chase: ['chase', 'more/chase-2', 'more/chase-3', 'more/chase-4'],
};

/** One of `files` other than `last`, chosen by `roll` from 0 up to 1. A lone file repeats; none gives none. */
export function another<T extends string>(files: readonly T[], last: T | undefined, roll: number): T | undefined {
  const others = files.filter((file) => file !== last);
  return others.length ? others[Math.floor(roll * others.length)] : files[0];
}
