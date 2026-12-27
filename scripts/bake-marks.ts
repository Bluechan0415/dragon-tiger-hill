/** Bake a 384 x 80 lightbox and an 80 x 80 projecting sign per shop. Source marks and redraws in CREDITS.md. */
import sharp from 'sharp';

const white = '#ffffff',
  red = '#ed1b2d',
  black = '#19181c';
const rect = (fill: string, x: number, y: number, w: number, h: number, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const type = (letters: string, x: number, y: number, size: number, fill = white, font = 'Arial', weight = 700) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-family="${font}" font-weight="${weight}" text-anchor="middle">${letters}</text>`;
const disk = (fill: string, r: number) => `<circle cx="40" cy="40" r="${r}" fill="${fill}"/>`;
const move = (mark: string, x: number) => `<g transform="translate(${x} 0)">${mark}</g>`;
const path = (fill: string, d: string) => `<path fill="${fill}" d="${d}"/>`;
const repeat = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('');
/** Fit each public-domain SVG inside its box, retaining its proportions. */
async function svg(name: string) {
  const source = await Bun.file(`references/research/shops/marks/${name}.svg`).text();
  const png = await sharp(Buffer.from(source.replaceAll('#525355', white)), { density: 144 })
    .resize(768)
    .png()
    .toBuffer();
  return (x = 3, y = 3, w = 74, h = 74) =>
    `<image x="${x}" y="${y}" width="${w}" height="${h}" xlink:href="data:image/png;base64,${png.toString('base64')}"/>`;
}
const rows: { name: string; bg: string }[] = [];
const art: string[] = [];
function sign(name: string, bg: string, front: string, blade: string) {
  const y = 80 * rows.length;
  rows.push({ name, bg });
  art.push(`<g transform="translate(0 ${y})">${rect(bg, 0, 0, 464, 80)}${front}${move(blade, 384)}</g>`);
}
const seven = await svg('7-eleven');
const bands = ['#f5821f', '#008061', red].map((c, i) => rect(c, 0, 8 + i * 24, 384, 15)).join('');
sign('7-Eleven', white, bands + rect(white, 143, 0, 98, 80) + seven(152, 0, 80, 80), seven());
const k = disk(white, 33) + type('K', 42, 63, 60, '#ee2e24', 'Arial Black');
const stripe = rect(white, 0, 66, 384, 4) + rect('#f99b2a', 0, 70, 384, 10);
sign(
  'Circle K',
  '#ee2e24',
  type('CIRCLE', 153, 51, 48, white, 'Arial Black') + `<g transform="translate(259 1) scale(.8)">${k}</g>` + stripe,
  k,
);
const yellow = '#ffda12';
sign(
  'Wellcome',
  '#c8102e',
  type('惠康', 71, 55, 42, yellow) +
    type('wellc', 183, 56, 49) +
    type('o', 255, 56, 49, yellow) +
    type('me', 306, 56, 49),
  type('惠康', 40, 46, 32, yellow) + type('wellcome', 40, 63, 14),
);
const p =
  rect(white, 4, 4, 72, 72, 3) +
  rect('#0d509f', 6, 6, 68, 68, 3) +
  path(white, 'M24 11H46A19 19 0 0 1 46 49H38V34H46A4 4 0 0 0 46 26H24Z') +
  rect('#e62532', 22, 11, 14, 19) +
  rect('#ffd521', 22, 49, 14, 20) +
  type('百佳', 27, 46, 16);
sign('PARKnSHOP', '#0d509f', type('百佳超級市場', 82, 49, 24) + move(p, 154) + type('PARKnSHOP', 307, 49, 22), p);
const cross =
  rect(white, 14, 14, 52, 52) +
  repeat(4, (i) => rect(red, 14 + (i % 2) * 35, 14 + Math.floor(i / 2) * 35, 17, 17)) +
  type('Rx', 40, 45, 14, '#007888');
sign(
  'Mannings',
  '#eb6100',
  rect('#ffbf80', 0, 4, 384, 2) + type('萬寧', 65, 53, 39) + type('mannings', 208, 54, 42) + move(cross, 305),
  cross,
);
const watsons = await svg('watsons');
sign('Watsons', '#00a0a0', watsons(12, 17, 183, 46) + type('屈臣氏', 252, 53, 34) + move(cross, 301), cross);
const arches = await svg('mcdonalds');
sign("McDonald's", black, arches(17, 8, 72, 64) + type("McDonald's", 232, 56, 43, white, 'Arial Black'), arches());
const hand = path(
  '#f48120',
  'M28 33Q18 0 28 2Q33 2 33 23Q41 5 45 12Q49 15 38 27Q73 4 74 17Q74 21 55 24Q28 30 50 61Q57 69 60 61Q63 78 51 77Q44 76 34 50Q30 38 8 43Q1 43 3 33Q5 29 28 33',
);
sign(
  'Fairwood',
  '#352823',
  move(hand, 29) + type('大快活', 215, 43, 41) + type('Fairwood', 218, 67, 23, '#f48120'),
  hand,
);
const yoshi = await svg('yoshinoya');
sign(
  'Yoshinoya',
  '#ee7800',
  repeat(20, (i) => rect('#ffa543', i * 20, 0, 2, 80)) + type('吉野家', 101, 56, 45) + type('YOSHINOYA', 274, 57, 30),
  yoshi(),
);
const miniso = await svg('miniso');
sign('MINISO', white, move(miniso(), 50) + type('名創優品', 222, 57, 46, red), miniso());
const siren =
  disk('#00643c', 39) +
  path(
    white,
    'M40 6L43 12H50L45 16L47 22L40 18L33 22L35 16L30 12H37ZM21 21L32 26Q40 23 48 26L59 21L52 32Q40 26 28 32Z',
  ) +
  repeat(
    2,
    (i) =>
      `<g transform="translate(${i * 80},0) scale(${1 - 2 * i},1)">` +
      path(white, 'M6 26L16 31L22 26L18 36L5 33ZM29 33C27 46 39 46 36 75L29 74C35 58 19 51 29 33') +
      repeat(
        4,
        (j) =>
          `<path d="M${4 + j * 3} ${40 + j * 8} Q17 ${42 + j * 7} 22 ${36 + j * 9}" fill="none" stroke="white" stroke-width="3"/>`,
      ) +
      '</g>',
  ) +
  path(white, 'M32 34Q40 29 48 34Q49 49 40 50Q31 49 32 34') +
  path('#00643c', 'M33 36H39L36 38ZM41 36H47L44 38ZM36 44H44L40 46Z');
sign('Starbucks', '#50332b', move(siren, 23) + type('STARBUCKS', 236, 52, 34, white, 'Arial Black'), siren);
sign(
  'PACIFIC COFFEE',
  '#69594b',
  type('PACIFIC COFFEE', 192, 53, 38, '#fff3db', 'Arial', 500),
  type('PACIFIC', 40, 38, 16) + type('COFFEE', 40, 56, 16),
);
const store = type('759', 40, 41, 36, '#e94e1b', 'Arial Black') + type('阿信屋', 40, 65, 21, '#e94e1b');
sign(
  '759 Store',
  '#f1eeeb',
  type('759', 113, 57, 54, '#e94e1b', 'Arial Black') + type('阿信屋', 255, 57, 50, '#e94e1b'),
  store,
);
const orange = '#ff7926';
sign(
  'Best Mart 360',
  '#2b3f8c',
  type('優品', 115, 45, 41, orange) + type('BESTMART', 115, 64, 15, orange) + type('360°', 236, 61, 60, orange),
  type('優品', 40, 34, 28, orange) + type('360°', 40, 66, 32, orange),
);
const castle =
  rect('#1337bb', 8, 8, 64, 64) + path(white, 'M16 61L26 53L29 28H23V18H32V22H36V18H44V22H48V18H57V28H51L54 53L64 61Z');
sign(
  'Fortress',
  '#994218',
  rect('#f47d22', 0, 52, 384, 18) +
    type('豐澤', 61, 55, 43) +
    move(castle, 94) +
    type('FORTRESS', 272, 53, 35, white, 'Arial', 500),
  castle,
);
const seal = rect('#dd2526', 18, 4, 44, 72, 6) + type('中', 40, 36, 30) + type('原', 40, 68, 30);
sign(
  'Centaline Property',
  white,
  move(seal, 32) + type('中原地產', 219, 45, 46, '#dd2526') + type('CENTALINE PROPERTY', 219, 68, 17, '#dd2526'),
  seal,
);
const hk =
  disk('#ed1c24', 36) +
  disk(white, 33) +
  disk('#ed1c24', 31) +
  path(white, 'M21 59L29 23H37L38 16H42L43 23H51L59 59H48L40 40L32 59Z') +
  type('財', 40, 40, 14, '#ed1c24');
sign(
  'Hang Seng Bank',
  '#292828',
  move(hk, 20) + type('恒 生 銀 行', 223, 42, 39, white, 'KaiTi') + type('HANG SENG BANK', 223, 67, 22),
  hk,
);
const coin = (c: string) => disk(c, 34) + disk(white, 27) + rect(c, 36, 9, 8, 62);
const boc = coin('#b31c2a') + rect('#b31c2a', 23, 28, 34, 24, 5) + rect(white, 29, 34, 22, 12);
sign(
  'Bank of China (Hong Kong)',
  white,
  move(boc, 9) +
    type('中國銀行(香港)', 223, 42, 37, black, 'KaiTi') +
    type('BANK OF CHINA (HONG KONG)', 228, 65, 16, black, 'Georgia') +
    rect('#b31c2a', 0, 76, 384, 4),
  boc,
);
const icbc = coin('#cb0202') + rect('#cb0202', 23, 22, 34, 7) + rect('#cb0202', 23, 51, 34, 7);
sign('ICBC (Asia)', white, type('ICBC', 149, 60, 54, black, 'Arial Black') + move(icbc, 237), icbc);
const bea =
  path('#ed1b2e', 'M38 6H42V74H38ZM20 9Q40 18 60 9L60 13Q40 23 20 13ZM20 71Q40 62 60 71L60 67Q40 57 20 67Z') +
  `<g fill="none" stroke="#ed1b2e" stroke-width="4"><circle cx="40" cy="40" r="22"/><ellipse cx="40" cy="40" rx="11" ry="22"/><ellipse cx="40" cy="40" rx="22" ry="10"/></g>`;
sign('Bank of East Asia', white, bea + type('BEA 東亞銀行', 218, 54, 42, '#ed1b2e', 'Arial', 500), bea);
const ch = path('#f57e1f', 'M0 16H19L31 34L42 16H80L72 30H50L46 37H68L61 49H39L35 55H56L49 67H12L22 49Z');
sign(
  'Chong Hing Bank',
  white,
  move(ch, 25) +
    type('創 興 銀 行', 228, 44, 41, black, 'KaiTi') +
    type('Chong Hing Bank', 228, 69, 23, black, 'Georgia'),
  ch,
);
const sc = await svg('standard-chartered');
sign(
  'Standard Chartered',
  '#07163b',
  sc(15, 5, 183, 70) + type('渣打銀行', 282, 54, 34),
  `<svg width="80" height="80" overflow="hidden">${sc(14, 1, 198, 78)}</svg>`,
);
const ccb = path(
  '#10296d',
  'M71 28L58 41L40 23L23 40L40 57L53 44L66 57Q40 86 15 61Q-6 40 15 19Q41 -6 71 28M60 19L72 31L66 37L54 25Z',
);
sign(
  'CCB (Asia)',
  white,
  rect('#10296d', 0, 0, 84, 80) +
    move(ccb, 90) +
    type('中國建設銀行(亞洲)', 268, 40, 23, black) +
    type('China Construction Bank (Asia)', 268, 60, 14, black),
  ccb,
);
const citic = disk('#831e2a', 35) + type('CITIC', 40, 49, 21);
sign(
  'China CITIC Bank International',
  '#333135',
  move(citic, 18) + type('中信銀行(國際)', 226, 45, 35) + type('CHINA CITIC BANK INTERNATIONAL', 226, 65, 13),
  citic,
);
const bowl = path(white, 'M8 32Q40 44 72 32Q65 60 40 61Q13 60 8 32M10 28Q40 13 70 28Q40 21 10 28M24 9Q29 3 56 16Z');
sign('super super', '#96192a', move(bowl, 45) + type('一 粥 麵', 219, 47, 42) + type('super super', 219, 68, 20), bowl);
const leaf =
  path('#fce9ac', 'M40 7L70 24V55L40 73L10 55V24ZM40 12L15 27V52L40 67L65 52V27Z') +
  path(
    '#fce9ac',
    'M14 44Q36 44 43 62L37 65Q27 49 15 49ZM30 43V32L42 20L54 32V43H46V34H39V43ZM39 48Q48 41 64 40V44Q52 45 42 52ZM44 55Q51 49 64 48V52L47 59Z',
  );
sign('Super Farm', '#544333', move(leaf, 38) + type('super farm.', 237, 55, 37, '#fce9ac', 'Georgia'), leaf);
const pig =
  disk('#ffd977', 33) +
  disk('#37251b', 29) +
  disk('#ffd977', 21) +
  disk('#37251b', 18) +
  rect('#ffd977', 27, 40, 26, 15, 8) +
  rect('#37251b', 33, 44, 4, 6, 2) +
  rect('#37251b', 43, 44, 4, 6, 2) +
  rect('#ffd977', 30, 31, 5, 5, 3) +
  rect('#ffd977', 45, 31, 5, 5, 3) +
  path('#ffd977', 'M20 16L20 3L29 9L40 1L51 9L60 3V16Z');
sign(
  'KING OF CHARSIU',
  '#37251b',
  move(pig, 20) + type('三公叉燒皇', 226, 43, 41, '#ffdf8f') + type('CHARSIU KING', 226, 69, 25, '#ffdf8f'),
  pig,
);
const output = 'src/assets/shops';
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="464" height="${80 * rows.length}">${art.join('')}</svg>`;
await Bun.write(output + '/marks.json', JSON.stringify(rows, null, 2) + '\n');
await sharp(Buffer.from(sheet))
  .webp({ lossless: true })
  .toFile(output + '/marks.webp');
/** The poster at the game centres, turned on its side to fit the sign atlas. */
const salt = await sharp('references/research/shops/marks/salt.webp').resize(256).png().toBuffer();
const outlined = (letters: string, y: number, size: number, fill: string) =>
  type(letters, 128, y, size, fill, 'Arial Black').replace(
    '<text',
    '<text stroke="#fff" stroke-width="7" paint-order="stroke"',
  );
const poster = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="256" height="384">
<linearGradient id="sky" x2="1" y2="1"><stop stop-color="#a9e2ff"/><stop offset=".5" stop-color="#dcebff"/><stop offset="1" stop-color="#d6c6ff"/></linearGradient>
<rect width="256" height="384" fill="url(#sky)"/><image y="26" width="256" height="358" xlink:href="data:image/png;base64,${salt.toString('base64')}"/>
${outlined('maimai DX', 44, 36, '#4a7fe0')}${outlined('Salt', 366, 72, '#5b7fe6')}</svg>`;
const upright = await sharp(Buffer.from(poster)).png().toBuffer();
await sharp(upright)
  .rotate(90)
  .webp({ quality: 90 })
  .toFile(output + '/poster.webp');
