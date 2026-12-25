/**
 * Fetches the recorded music and sound effects and masters them to one loudness. Needs ffmpeg on the path.
 * All are CC0 but Kevin MacLeod's songs, which are CC BY 4.0 and come from incompetech.com. The rest are pinned to a commit
 * of the zuujis-cc0 mirror of OpenGameArt; CREDITS.md names every author.
 */
import { mkdir } from 'node:fs/promises';

import { $ } from 'bun';

import { upstream } from './lib/fetch';

const RAW = 'https://raw.githubusercontent.com/zuujis-cc0';
const MUSIC = `${RAW}/opengameart-music`;
const SFX = `${RAW}/opengameart-sound-effect`;
const GUNS = `${SFX}-11/a9b33a0416afc42cff1f4fbbe86b80396819818d/the-free-firearm-sound-library/Prepared SFX Library/Prepared SFX Library`;
const NINE = `${SFX}-9/4c8ca812745b12d1bc4322097e7869a861de629e`;
const ELEVEN = `${SFX}-11/a9b33a0416afc42cff1f4fbbe86b80396819818d`;
const S8 = `${SFX}-8/f6a6985c6e6afd51e6219e77f01a789f82cc0c66`;
const YELLS = `${ELEVEN}/male-gruntyelling-sounds/yelling sounds/yelling sounds`;
const S77 = `${MUSIC}-77/38966e28aabfba1001ca421e3875feefdc5d7ae3`;
const S78 = `${MUSIC}-78/571f2ef2dade555255d3da79c6ee684d88bda20f`;
const S64 = `${MUSIC}-64/ab979d02254a77333f4d7593e6b7647dcc074f40`;
const S59 = `${MUSIC}-59/e0f77bccb39a776699cd3fe347566f7c3eb3e693`;

const KEVIN = 'https://incompetech.com/music/royalty-free/mp3-royaltyfree';

/** File name, source, and how many seconds of it to keep. */
const TRACKS: readonly (readonly [string, string, number])[] = [
  ['title', `${S78}/night-prowler/S31-Night Prowler.ogg`, 152],
  ['walk', `${S77}/dark-alleys-dark-times/S31-Dark Alleys, Dark Times.ogg`, 170],
  [
    'stealth',
    `${MUSIC}-72/dab22a26fba5ff7e16b328d4ab9cd01ff31fcae4/tension/Komiku - It's time for adventure vol 2 - 12 Tension_0.mp3`,
    150,
  ],
  ['fight', `${S77}/city-on-speed/S31-City on Speed.ogg`, 169],
  [
    'chase',
    `${MUSIC}-67/53fb85d29beafa4c341a7231444b0bbf453767b7/vengeance-electro/Of Far Different Nature - Vengeance Electro (CC0).mp3`,
    160,
  ],
  ['neon-1', `${MUSIC}-70/e843668481f9e1637f5ecedc186ceb3ffd9fd19d/nightdriv3r/fLIP_0.mp3`, 180],
  ['neon-2', `${MUSIC}-54/5f639ace1e44ec0df85fa402de71e7112958ca09/slampe-synthwave-house/slampe_0.ogg`, 154],
  ['lofi-1', `${MUSIC}-73/7f444148151b2b4f427e1319f53dd45ad64e49ef/chill-lofi-inspired/ChillLofi.ogg`, 125],
  ['lofi-2', `${S64}/funky-hip-hop-lofi-jam/CVP701Jam_0.ogg`, 170],
  ['street-1', `${S59}/my-street/my_street.ogg`, 180],
  ['street-2', `${S59}/midnight-drive/midnight_drive.ogg`, 180],
  ['more/title-2', `${S78}/puppet-warehouse/S31-Puppet Warehouse.ogg`, 170],
  ['more/walk-2', `${S78}/reflection-of-progress/S31-Reflection of Progress.ogg`, 166],
  ['more/walk-3', `${S78}/robotic-city-v2/S31-Robotic City V2.ogg`, 170],
  ['more/walk-4', `${KEVIN}/Ethernight Club.mp3`, 170],
  ['more/walk-5', `${KEVIN}/Secrets of the Schoolyard.mp3`, 170],
  ['more/stealth-2', `${S77}/closing-in/S31-Closing In.ogg`, 170],
  ['more/stealth-3', `${S77}/continued-investigation/S31-Continued Investigation_2.ogg`, 170],
  ['more/stealth-4', `${S78}/on-patrol/S31-On Patrol.ogg`, 170],
  ['more/fight-2', `${S77}/heavy-steroid-use/S31-Heavy Steroid Use.ogg`, 146],
  ['more/fight-3', `${S77}/200-production/S31-200% Production.ogg`, 143],
  ['more/fight-4', `${KEVIN}/MTA.mp3`, 170],
  ['more/chase-2', `${S77}/hit-and-run/S31-Hit and Run.ogg`, 170],
  ['more/chase-3', `${S77}/high-alert/S31-High Alert.ogg`, 108],
  ['more/chase-4', `${KEVIN}/Cut and Run.mp3`, 170],
  ['more/neon-3', `${KEVIN}/Voltaic.mp3`, 170],
  ['more/lofi-3', `${KEVIN}/ZigZag.mp3`, 170],
  ['more/street-3', `${S78}/sewer-nightclub/S31-Sewer Nightclub.ogg`, 138],
];
/** Name, source, seconds to skip after the first sound, seconds to keep, and loudness in dB. */
const CUES: readonly (readonly [string, string, number, number, number])[] = [
  ['pistol-1', `${GUNS}/Walther PPQ/X_31P.wav`, 0, 1.1, -1],
  ['pistol-2', `${GUNS}/Walther PPQ/X_39P.wav`, 0, 1.1, -1],
  ['smg-1', `${GUNS}/Carl Gustav M45/G_20P.wav`, 0, 0.7, -1],
  ['smg-2', `${GUNS}/Carl Gustav M45/G_22P.wav`, 0, 0.7, -1],
  ['rifle-1', `${GUNS}/AR-15/D_24P.wav`, 0, 1.2, -1],
  ['rifle-2', `${GUNS}/AR-15/D_32P.wav`, 0, 1.2, -1],
  ['shotgun-1', `${GUNS}/Mossberg/N_26P.wav`, 0, 1.4, -1],
  ['reload', `${NINE}/gun-reload-sounds/gunreload1.wav`, 0, 1.6, -4],
  ['rack', `${NINE}/shotgun-reload-sound-effects/shotgunsounds/ShotgunSounds/Rack.mp3`, 0, 0.9, -5],
  ['empty', `${NINE}/gun-reload-sound-effects/clipload1.wav`, 0, 0.3, -10],
  ['metal-1', `${NINE}/metal-impact-sounds/clink1_0.wav`, 0, 0.5, -8],
  ['metal-2', `${NINE}/metal-impact-sounds/clink3.wav`, 0, 0.5, -8],
  [
    'step-1',
    `${ELEVEN}/fantozzis-footsteps-grasssand-stone/Fantozzi-footsteps/Fantozzi-footsteps/ogg/Fantozzi-StoneL1.ogg`,
    0,
    0.35,
    -12,
  ],
  [
    'step-2',
    `${ELEVEN}/fantozzis-footsteps-grasssand-stone/Fantozzi-footsteps/Fantozzi-footsteps/ogg/Fantozzi-StoneR2.ogg`,
    0,
    0.35,
    -12,
  ],
  [
    'step-3',
    `${ELEVEN}/fantozzis-footsteps-grasssand-stone/Fantozzi-footsteps/Fantozzi-footsteps/ogg/Fantozzi-StoneL3.ogg`,
    0,
    0.35,
    -12,
  ],
  [
    'hit',
    `${SFX}-12/d599dc24f1c1be92bf43dd92205bcab18a6b9e3d/37-hitspunches/independent_nu_ljudbank-hits_and_punches/hits/hit03.mp3.flac`,
    0,
    0.5,
    -5,
  ],
  ['blast', `${ELEVEN}/chunky-explosion/Chunky Explosion.mp3`, 0, 2.6, -1],
  ['door', `${SFX}-10/538d3bddc49aa1df623de928267b7c7bcdfad7a6/cardoorsfx/door_closing.wav`, 0, 0.8, -6],
  // adults crying out, all recorded: men of HaelDB's four, then women
  ['cry-m1', `${YELLS}/1yell2.wav`, 0, 0.6, -6],
  ['cry-m2', `${YELLS}/1yell15.wav`, 0, 0.5, -6],
  ['cry-m3', `${YELLS}/2yell9.wav`, 0, 0.8, -6],
  ['cry-m4', `${YELLS}/3yell4.wav`, 0, 0.55, -6],
  ['cry-m5', `${YELLS}/yell7.wav`, 0, 0.75, -6],
  ['cry-f1', `${S8}/female-scream-1/female_scream_1.ogg`, 0, 0.8, -7],
  ['cry-f2', `${SFX}-12/d599dc24f1c1be92bf43dd92205bcab18a6b9e3d/girly-scream/wscream_2_0.wav`, 0, 0.75, -7],
  ['cry-f3', `${NINE}/female-high-pitched-scream-sfx/screams_0.ogg`, 0, 1.3, -7],
  ['cry-f4', `${S8}/female-hurt-grunts-groans/female_hurt_grunts_groans_1.ogg`, 0, 0.7, -6],
  ['cry-f5', `${S8}/female-hurt-grunts-groans/female_hurt_grunts_groans_1.ogg`, 1.6, 0.7, -6],
];
const ffmpeg = Bun.which('ffmpeg');
if (!ffmpeg) throw new Error('Install ffmpeg first: this script cuts and levels every recording with it');
const OUT = 'src/assets/audio';
const TMP = 'node_modules/.cache/upstream/audio';
await mkdir(`${OUT}/more`, { recursive: true });
await mkdir(TMP, { recursive: true });
const fetched = async (url: string, name: string) => {
  const path = `${TMP}/${name}`;
  await Bun.write(path, await upstream(encodeURI(url).replaceAll('#', '%23')));
  return path;
};
await Array.fromAsync(TRACKS, async ([name, url, seconds]) => {
  const from = await fetched(url, name);
  const shape = `atrim=0:${seconds},loudnorm=I=-15:TP=-1.5:LRA=9,afade=t=out:st=${seconds - 4}:d=4`;
  await $`${ffmpeg} -v error -y -i ${from} -vn -af ${shape} -ar 44100 -c:a libmp3lame -b:a 96k -joint_stereo 1 -map_metadata -1 ${OUT}/${name}.mp3`;
});
await Array.fromAsync(CUES, async ([name, url, skip, seconds, level]) => {
  const from = await fetched(url, name);
  // cut to the first loud moment, keep a short piece, bring its peak to the asked level
  const cut = `silenceremove=start_periods=1:start_threshold=-30dB,atrim=${skip}:${skip + seconds},asetpts=N/SR/TB,afade=t=out:st=${seconds * 0.6}:d=${seconds * 0.4}`;
  const probe = await $`${ffmpeg} -hide_banner -i ${from} -vn -ac 1 -af ${`${cut},volumedetect`} -f null -`
    .quiet()
    .nothrow();
  const peak = Number(/max_volume: (-?[\d.]+) dB/.exec(probe.stderr.toString())?.[1] ?? 0);
  await $`${ffmpeg} -v error -y -i ${from} -vn -ac 1 -af ${`${cut},volume=${level - peak}dB`} -ar 44100 -c:a libmp3lame -b:a 80k -map_metadata -1 ${OUT}/${name}.mp3`;
});
