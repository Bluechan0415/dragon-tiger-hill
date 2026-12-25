/** What may play when, and which of several recordings comes next. */

export interface Song {
  file: string;
  name: string;
  zh: string;
}
const song = (file: string, name: string, by: string): Song => ({ file, name: `${name}, ${by}`, zh: `${name}，${by}` });
/** Every recording in the game is on one of them. */
export const STATIONS = [
  {
    name: 'Sai Wan FM 88.1',
    zh: '西環電台 88.1',
    songs: [
      song('neon-1', 'NIGHTDRIV3R', 'R0B B3RY'),
      song('neon-2', 'Synthwave House', 'Slampe'),
      song('more/neon-3', 'Voltaic', 'Kevin MacLeod'),
      song('title', 'Night Prowler', 'section31'),
      song('more/title-2', 'Puppet Warehouse', 'section31'),
      song('walk', 'Dark Alleys, Dark Times', 'section31'),
      song('more/walk-2', 'Reflection of Progress', 'section31'),
      song('more/walk-3', 'Robotic City V2', 'section31'),
    ],
  },
  {
    name: 'Night Watch 97.4',
    zh: '夜航台 97.4',
    songs: [
      song('lofi-1', 'Chill Lofi Inspired', 'omfgdude'),
      song('lofi-2', 'Funky Hip Hop Lofi Jam', 'omfgdude'),
      song('more/lofi-3', 'ZigZag', 'Kevin MacLeod'),
      song('stealth', 'Tension', 'Komiku'),
      song('more/stealth-2', 'Closing In', 'section31'),
      song('more/stealth-3', 'Continued Investigation', 'section31'),
      song('more/stealth-4', 'On Patrol', 'section31'),
      song('more/walk-4', 'Ethernight Club', 'Kevin MacLeod'),
      song('more/walk-5', 'Secrets of the Schoolyard', 'Kevin MacLeod'),
    ],
  },
  {
    name: 'Classic Hits 102.3',
    zh: '經典金曲台 102.3',
    songs: [
      song('street-1', 'My Street', 'congusbongus'),
      song('street-2', 'Midnight Drive', 'congusbongus'),
      song('more/street-3', 'Sewer Nightclub', 'section31'),
      song('fight', 'City on Speed', 'section31'),
      song('more/fight-2', 'Heavy Steroid Use', 'section31'),
      song('more/fight-3', '200% Production', 'section31'),
      song('more/fight-4', 'MTA', 'Kevin MacLeod'),
      song('chase', 'Vengeance Electro', 'Of Far Different Nature'),
      song('more/chase-2', 'Hit and Run', 'section31'),
      song('more/chase-3', 'High Alert', 'section31'),
      song('more/chase-4', 'Cut and Run', 'Kevin MacLeod'),
    ],
  },
  { name: 'Radio off', zh: '收音機關', songs: [] },
] satisfies { name: string; zh: string; songs: Song[] }[];

/**
 * The recordings for each mood, in one style so that a chapter sounds of a piece. Those under `more/` are not saved ahead for offline play, and the single-file build does
 * not carry them.
 */
export const MOODS = {
  title: ['title', 'more/title-2'],
  walk: ['walk', 'more/walk-2', 'more/walk-3'],
  stealth: ['stealth', 'more/stealth-2', 'more/stealth-3', 'more/stealth-4'],
  fight: ['fight', 'more/fight-2', 'more/fight-3'],
  chase: ['chase', 'more/chase-2', 'more/chase-3'],
};

/** One of `files` other than `last`, chosen by `roll` from 0 up to 1. A lone file repeats; none gives none. */
export function another<T extends string>(files: readonly T[], last: T | undefined, roll: number): T | undefined {
  const others = files.filter((file) => file !== last);
  return others.length ? others[Math.floor(roll * others.length)] : files[0];
}
