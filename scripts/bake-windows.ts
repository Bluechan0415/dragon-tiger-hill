/** Original window paintings. All geometry below is in a 320 by 192 shop opening. */
import sharp from 'sharp';

import { rng } from '../src/core/rng';
import { DISPLAYS, SPECIALS, SHOP_COLS, SHOP_ROWS, SHUTTER } from '../src/logic/shops';

const white = '#fffbee',
  ink = '#25232a',
  steel = '#9ba8ab',
  pine = '#c68c56',
  sand = '#f2cc8f',
  red = '#dc3021';
const stock = ['#ffd231', '#98bb46', '#fef3df', '#eb5e27', '#c82325', '#37a7bc', '#eef4fe', '#faad42'];
const cool = ['#f9fbff', '#84d7d5', '#deedff', '#f75561', '#ffce53', '#99b8ee'];
const fruit = ['#e53823', '#ff9727', '#b7d338', '#e35663', '#fec434'];
const colours: Record<string, string> = {
  '7-Eleven': '#008061',
  'Circle K': '#ff8126',
  Wellcome: '#c91024',
  PARKnSHOP: '#14599b',
  Mannings: '#e9601f',
  Watsons: '#08a6ac',
  '759 Store': '#068987',
  'Best Mart 360': '#264fa9',
  Fortress: '#ff7217',
  MINISO: '#f54358',
  "McDonald's": '#272124',
  Fairwood: '#ef6323',
  Yoshinoya: '#ec8121',
  Starbucks: '#79523c',
  'PACIFIC COFFEE': '#943c30',
  群記茶檔: '#19724c',
  'Super Farm': '#604534',
  'super super': '#a51f29',
  山道冰室: '#125748',
  'Centaline Property': '#d02324',
  'DS Groceries': '#ca4431',
  'U Select': '#587751',
  'International by PARKnSHOP': '#424755',
  'Hang Seng Bank': '#006641',
  'Chong Hing Bank': '#ed8026',
  'ICBC (Asia)': '#bf1e2c',
  'Bank of East Asia': '#ce2433',
  'Bank of China (Hong Kong)': '#a71826',
  'CCB (Asia)': '#184582',
  'Standard Chartered': '#18295a',
  'China CITIC Bank International': '#672731',
  DBS: '#bd2533',
  'Nanyang Commercial Bank': '#37548a',
};

function scene(index: number) {
  const r = rng(604 + index);
  const [name, trade] = SPECIALS[index - DISPLAYS.length * 2] ?? ['', DISPLAYS[Math.floor(index / 2)]];
  const second = !name && index % 2 === 1;
  const accent =
    colours[name] ?? (second ? r.pick(['#b34426', '#c44437', '#af6736']) : r.pick(['#1d7064', '#29728a', '#313038']));
  const tea = trade === 'teahouse',
    coffee = trade === 'coffee',
    warm = tea || coffee || trade === 'fast-food' || trade === 'bakery' || trade === 'roast-meat';
  const accentLight = warm ? '#ffdf96' : '#e3faff';
  let out = '';
  const box = (c: string, x: number, y: number, w: number, h: number, radius = 0) => {
    out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${radius}"/>`;
  };
  const oval = (c: string, x: number, y: number, w: number, h: number) => {
    out += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`;
  };
  const shape = (c: string, d: string) => {
    out += `<path fill="${c}" d="${d}"/>`;
  };
  const label = (c: string, x: number, y: number, price: string, size: number) => {
    out += `<text x="${x}" y="${y}" fill="${c}" font-family="Arial" font-weight="900" font-size="${size}" text-anchor="middle">${price}</text>`;
  };
  const light = (x: number, y: number, w: number) => {
    box('#fff5c544', x - 3, y - 3, w + 6, 10, 4);
    box(accentLight, x, y, w, 4, 2);
  };
  const ticket = (x: number, y: number, c: string, price: string) => {
    box(c, x, y, 30, 22);
    box(white, x + 1, y + 5, 28, 15);
    label(red, x + 15, y + 18, price, 15);
  };
  const rack = (x: number, y: number, w: number, h: number, rows: number, palette = stock, trim = steel) => {
    box(ink, x, y, w, h + 4);
    const dy = h / rows;
    for (let j = 0; j < rows; j++) {
      const base = y + (j + 1) * dy;
      for (let a = x + 2; a < x + w - 6;) {
        const width = r.int(4, 9),
          height = dy * r.range(0.54, 0.83),
          colour = r.pick(palette);
        for (let n = r.int(1, 4); n > 0 && a < x + w - width; n--, a += width + 1) {
          box(colour, a, base - height, width, height, 1);
          box('#ffffff9c', a + 1, base - height + 2, width - 2, 2);
          box('#15131740', a, base - 5, width, 4);
        }
        if (a >= x + w - width) break;
      }
      box(trim, x, base - 2, w, 3);
      for (let a = x + 5; a < x + w - 8; a += 19) box(r.chance(0.4) ? '#ffe956' : white, a, base - 2, 8, 3);
    }
  };
  const fruitStand = (x: number, y: number, n: number, dried = false) => {
    for (let j = 0; j < n; j++) {
      const a = x + j * 43,
        b = y + r.int(-3, 3);
      box(dried ? '#d65321' : '#34623b', a, b, 41, 42);
      box('#4d3222', a + 2, b + 2, 37, 19);
      const c = dried ? r.pick([pine, '#d39854', '#985331']) : fruit[j % 5];
      for (let k = 0; k < 21; k++) {
        const px = a + 5 + (k % 7) * 5,
          py = b + 2 + Math.floor(k / 7) * 6 - r.int(0, 5);
        oval(c, px, py, 3.7, 4.6);
        oval('#fff6b27a', px - 1, py - 2, 1, 1.5);
      }
      box('#553923', a + 19, b - 26, 2, 19);
      ticket(a + 5, b - 36, dried ? red : accent, String(r.int(2, 9) * 5));
      box('#1b171755', a, b + 29, 41, 2);
    }
  };
  const counter = (x: number, c: string) => {
    box(c, x, 112, 200, 46);
    for (let i = x; i < x + 200; i += 9) box('#48231434', i, 115, 2, 43);
    box(ink, x - 2, 108, 204, 7);
    box(white, x - 2, 108, 204, 2);
    for (const a of [x + 27, x + 124]) {
      box(ink, a, 93, 22, 13);
      box(steel, a + 8, 106, 5, 3);
      box('#8fcfd3', a + 2, 95, 18, 9);
    }
  };
  const menus = (x: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = x + 49 * i;
      box(ink, a, 29, 48, 34);
      box(i % 2 ? accent : white, a + 2, 31, 44, 30);
      oval(sand, a + 15, 46, 11, 9);
      oval('#9e4624', a + 16, 45, 8, 6);
      oval('#91b850', a + 12, 42, 6, 2);
      for (let j = 0; j < 4; j++) box(i % 2 ? white : ink, a + 29, 37 + j * 5, r.int(8, 15), 2);
    }
  };
  const table = (x: number, y: number, c: string) => {
    oval('#20130f55', x, y, 36, 5);
    box(ink, x - 2, y - 38, 5, 37);
    oval(ink, x, y - 2, 16, 3);
    oval(pine, x, y - 36, 28, 6);
    oval(sand, x, y - 38, 28, 5);
    for (const a of [x - 35, x + 14]) {
      for (const dx of [2, 18]) box(ink, a + dx, y - 20, 3, 24);
      box(c, a, y - 41, 23, 25, 5);
      box('#24131055', a, y - 26, 23, 9);
      box(c, a - 1, y - 23, 25, 7, 3);
    }
  };
  const buns = (x: number, y: number) => {
    box('#274055', x, y, 114, 84);
    box(steel, x, y + 74, 114, 10);
    for (let j = 0; j < 4; j++) {
      const base = y + 17 + j * 18;
      for (let i = 0; i < 6; i++) {
        const a = x + 10 + i * 18;
        oval('#b06224', a, base - 6, 8, 6);
        oval(r.pick([sand, '#ef9d37', '#f6c25a']), a, base - 8, 7, 4);
        oval('#ffdf78', a - 1, base - 9, 4, 2);
      }
      box(white, x, base, 114, 2);
      box('#fff4b8', x + 24 + j * 15, base - 2, 13, 6);
    }
    shape('#beedfa2c', `M${x} ${y}h65l-45 72h-20Z`);
  };
  // A vanishing point behind the doors. Shadow under the lintel, ceiling rails, light reflected on the tiles.
  box(warm ? '#cc9a70' : '#b1b9b8', 0, 0, 320, 192);
  shape(warm ? '#503428' : '#52575c', 'M0 0H320L253 32H67Z');
  shape(warm ? '#b99772' : '#b5b5ad', 'M0 192L73 133H247L320 192Z');
  for (let i = -4; i <= 4; i++) shape('#19141535', `M${160 + i * 49} 192L${160 + i * 19} 133h1L${162 + i * 49} 192Z`);
  for (const y of [140, 151, 166, 186]) box('#27222242', 0, y, 320, 1);
  for (let i = 0; i < 3; i++) {
    const x = 47 + i * 91;
    light(x, 8, 43);
    light(x * 0.65 + 51, 23, 26);
    oval('#fff9d621', x + 20, 171, 12, 29);
  }
  box(accent, 0, 33, 320, 14);
  box('#11141944', 0, 47, 320, 4);
  if (trade === 'convenience' || trade === 'supermarket' || trade === 'pharmacy') {
    const drug = trade === 'pharmacy',
      sacks = name === '759 Store',
      supermarket = trade === 'supermarket';
    const goods = drug || name === 'MINISO' ? cool : stock;
    const trim = drug ? white : accent;
    rack(17, 52, 286, 81, 5, goods, trim);
    if (name === '7-Eleven' || name === 'Circle K') {
      for (let i = 0; i < 4; i++) {
        const x = 93 + i * 37;
        box('#bae4f630', x, 48, 35, 82);
        box(steel, x, 48, 2, 82);
        light(x, 47, 35);
      }
      counter(220, white);
      rack(240, 79, 72, 29, 2, [pine, sand, red], pine);
    }
    if (drug) {
      box(white, 99, 33, 122, 16);
      box(red, 107, 35, 4, 12);
      box(red, 103, 39, 12, 4);
      for (let i = 0; i < 12; i++) box(accent, 118 + i * 8, 37, 5, 8);
    }
    rack(4, sacks ? 17 : 52, 79, sacks ? 151 : 116, sacks ? 7 : 5, goods, trim);
    if (name !== '7-Eleven' && name !== 'Circle K') rack(211, drug ? 72 : 55, 100, drug ? 96 : 113, 5, goods, trim);
    if (!supermarket) rack(second ? 152 : 101, 80, 50, 72, 4, goods, trim);
    if (supermarket && !name) fruitStand(second ? 174 : 10, 133, 3);
    if (name === 'Mannings') {
      box(white, 202, 53, 108, 22);
      box(accent, 206, 57, 100, 14);
      for (let i = 0; i < 7; i++) {
        box(white, 214 + i * 13, 134, 10, 21, 3);
        box(accent, 215 + i * 13, 131, 8, 5);
      }
    }
    if (name === 'Best Mart 360') rack(163, 92, 44, 76, 4, cool, accent);
    if (name === 'DS Groceries') rack(164, 93, 40, 72, 4, stock, red);
    if (sacks) rack(160, 33, 47, 96, 6, stock, accent);
    if (name === 'Watsons') {
      box('#f5f5f5', 12, 112, 62, 54);
      label(accent, 43, 157, 'W', 54);
    }
    if (name === 'Wellcome' || name === 'DS Groceries' || name === 'International by PARKnSHOP') fruitStand(6, 133, 3);
    if (name === 'PARKnSHOP') {
      fruitStand(222, 138, 2);
      for (const x of [96, 195]) {
        box(steel, x, 101, 6, 61);
        box(white, x + 1, 102, 2, 58);
        box(steel, x - 17, 108, 39, 4);
      }
      for (let i = 0; i < 4; i++) {
        box('#dbd8d2', 106, 113 + i * 8, 45, 2);
        box(steel, 106 + i * 13, 113, 2, 26);
      }
    }
    const offers: Record<string, string> = {
      'Circle K': '$5',
      '7-Eleven': '$8',
      Wellcome: '88',
      Watsons: '88',
      '759 Store': '77',
      'Best Mart 360': '$15',
    };
    const price = offers[name];
    if (price) for (const x of [8, 44, 243, 279]) ticket(x, name === 'Circle K' ? 68 : 32, accent, price);
    if (sacks || name === '7-Eleven' || name === 'U Select')
      for (let i = 0; i < 4; i++) {
        box(i % 2 ? sand : pine, 246, 112 + i * 15, 56, 14);
        box(white, 264, 115 + i * 15, 20, 7);
      }
    if (name === 'Circle K') {
      ticket(226, 114, red, '75');
      ticket(263, 112, red, '$8');
    }
    if (name === 'MINISO') for (let i = 0; i < 6; i++) oval('#fed9d0', 14 + 16 * i, 54, 8, 10);
  } else if (tea || coffee || trade === 'fast-food') {
    box(coffee ? '#513128' : ink, 61, 53, 211, 62);
    rack(89, 66, 138, 29, 2, warm ? [sand, pine, white] : stock);
    if (tea) {
      for (let x = 0; x < 320; x += 16) box('#346253', x, 49, 15, 91);
      for (let y = 54; y < 140; y += 16) box('#6b9181', 0, y, 320, 1);
      for (let x = 13; x < 310; x += 31) {
        box(x % 2 ? white : red, x, 53, 28, 40);
        for (let j = 0; j < 5; j++) box(x % 2 ? red : white, x + 4, 59 + 6 * j, r.int(9, 20), 2);
      }
    } else menus(second ? 14 : 65, second ? 5 : 4);
    counter(65, tea ? pine : accent);
    if (name === 'PACIFIC COFFEE') {
      oval('#55372a', 137, 21, 109, 15);
      oval('#f6cf8e', 137, 21, 100, 12);
      oval('#5b4534', 137, 21, 97, 10);
      for (let i = 0; i < 8; i++) box(white, 94 + i * 10, 96, 8, 12, 2);
    }
    if (name === 'Starbucks' || name === '山道冰室') {
      box(accent, 0, 0, 64, 186);
      box(accentLight, 10, 24, 111, 108, 23);
      box(ink, 14, 28, 103, 114, 21);
      light(29, 41, 72);
    }
    if (name === 'Yoshinoya' || name === 'super super') rack(273, 48, 41, 109, 6, cool);
    if (name === 'super super') for (let x = 0; x < 93; x += 8) box(white, x, 114, 4, 60, 2);
    if (coffee || name === 'Fairwood')
      for (const x of [31, 95, 205, 276]) {
        box(ink, x, 0, 2, 41);
        box(name === 'Fairwood' ? red : pine, x - 9, 37, 20, 19, 8);
        oval('#ffe290', x + 1, 54, 9, 3);
      }
    if (name === "McDonald's") {
      for (const x of [22, 69]) {
        box(ink, x + 16, 91, 7, 74);
        box(ink, x + 2, 162, 34, 5);
        box(white, x, 48, 38, 75, 5);
        box(ink, x + 3, 51, 32, 57);
        oval('#eb932a', x + 19, 77, 14, 10);
        box('#a92315', x + 6, 75, 26, 4);
        box('#78b057', x + 7, 80, 24, 3);
        box('#f8be20', x + 4, 99, 30, 6);
      }
    } else if (name === 'Starbucks' || name === '山道冰室') {
      buns(4, 86);
      table(238, 174, accent);
    } else {
      if (name === 'Fairwood') box('#e66121', 0, 119, 320, 34, 8);
      if (name === 'Super Farm')
        for (let i = 0; i < 40; i++) oval(r.pick(['#6b8f41', '#4a702e', '#cfbf58']), r.int(0, 86), r.int(26, 98), 7, 6);
      if (second) buns(9, 86);
      else table(57, 175, accent);
      table(224, 166, name === 'Yoshinoya' ? sand : accent);
    }
  } else if (trade === 'bank') {
    box('#e6dfd1', 0, 49, 320, 97);
    const count = name === 'CCB (Asia)' ? 1 : r.int(2, 3);
    const offset = index % 2 ? 8 : 302 - count * 52;
    for (let i = 0; i < count; i++) {
      const x = offset + i * 52;
      box('#59585a', x, 52, 49, 104);
      box(steel, x + 2, 54, 44, 101);
      box(accent, x + 2, 54, 44, 14);
      box(ink, x + 6, 72, 36, 29);
      box('#a6d9ef', x + 10, 75, 28, 20);
      box('#e6f9ff', x + 11, 76, 25, 4);
      box(white, x + 7, 105, 34, 9);
      box(ink, x + 14, 119, 21, 4);
      box('#717579', x + 6, 131, 36, 22);
    }
    const x = index % 2 ? 192 : 17;
    box('#627171', x, 48, 104, 101);
    box('#dac5a3', x + 4, 54, 96, 88);
    box(accent, x + 4, 74, 96, 13);
    box('#615046', x + 4, 102, 96, 40);
    box(steel, x + 52, 50, 3, 101);
    for (const a of [x + 8, x + 88]) {
      box(steel, a, 112, 4, 56);
      oval(ink, a + 2, 168, 9, 3);
    }
    box(accent, x + 9, 117, 81, 4);
    const post = index % 2 ? 148 : 128;
    if (name === 'Standard Chartered' || name === 'CCB (Asia)' || name === 'Bank of China (Hong Kong)') {
      box(accent, post, 43, 39, 109);
      box(white, post + 3, 54, 33, 42);
      for (let j = 0; j < 5; j++) box(accentLight, post + 5, 105 + j * 6, 25, 2);
      if (name === 'Standard Chartered') for (const dx of [45, 57]) box(ink, x + dx, 73, 3, 53);
    }
    if (name === 'Hang Seng Bank') for (let i = 0; i < 4; i++) box(accent, x + 5 + i * 24, 96, 21, 33);
    if (name === 'China CITIC Bank International' || name === 'Chong Hing Bank')
      for (let i = 0; i < 4; i++) box(accent, 6, 8 + i * 6, 308, 2);
  } else if (trade === 'agency') {
    counter(66, pine);
    for (const x of [5, 44, 83, 199, 238, 277])
      for (const y of [48, 87, 126]) {
        box(ink, x, y, 38, 39);
        box(white, x + 2, y + 2, 34, 35);
        box(accent, x + 4, y + 4, 30, 4);
        box('#97bac8', x + 5, y + 11, 18, 12);
        box(sand, x + 6, y + 16, 9, 7);
        for (let j = 0; j < 4; j++) box(steel, x + 24, y + 11 + 3 * j, 8, 1);
        label(accent, x + 18, y + 33, String(r.int(4, 12) * 98), 9);
      }
  } else if (
    trade === 'fruit' ||
    trade === 'seafood' ||
    trade === 'medicine' ||
    trade === 'roast-meat' ||
    trade === 'bakery'
  ) {
    const dried = trade === 'seafood';
    rack(8, 44, 304, 104, 5, trade === 'fruit' ? fruit : [pine, sand, '#b74b20', '#e5ddc8'], pine);
    if (trade === 'fruit' || dried) {
      fruitStand(7, 116, 4, dried);
      fruitStand(229, 130, 2, dried);
      fruitStand(13, 139, 4, dried);
    }
    if (trade === 'bakery') {
      buns(5, 81);
      if (second) rack(221, 31, 80, 138, 6, [pine, white, sand]);
      else buns(201, 79);
    }
    if (trade === 'medicine') {
      for (let x = 12; x < 306; x += 18)
        for (let y = 33; y < 121; y += 14) {
          box('#713f28', x, y, 17, 13);
          box(sand, x + 6, y + 6, 6, 2);
        }
      counter(4, '#713b24');
      if (second) fruitStand(225, 122, 2, true);
      for (let x = 9; x < 190; x += 24) {
        box('#eedbb3', x, 81, 21, 26, 4);
        box(red, x, 78, 21, 5);
        box(pine, x + 1, 90, 19, 15);
        box(white, x + 4, 91, 12, 7);
      }
    }
    if (trade === 'roast-meat' || dried) {
      box(steel, 0, 26, 320, 4);
      if (!dried) counter(6, pine);
      for (let x = 14; x < 303; x += dried ? 16 : 35) {
        box(ink, x, 26, 1, 21);
        oval('#923619', x, 53, 4, 13);
        oval(dried ? '#812817' : '#a03b0c', x, 72, dried ? 5 : 13, r.int(17, 25));
        oval('#ef9c46', x - 3, 65, 2, 9);
        if (!dried) {
          oval('#701f0a', x + 8, 78, 6, 14);
          oval('#7a2b10', x - 8, 78, 5, 13);
        }
      }
    }
  } else {
    box('#3c4045', 0, 45, 320, 115);
    if (trade === 'electronics') {
      for (let x = 4; x < 310; x += 63)
        for (let y = 40; y < 130; y += 36) {
          box(ink, x, y, 62, 35);
          box(r.pick(['#50adcb', '#3088cb', '#e49560']), x + 3, y + 3, 56, 28);
          shape('#274761', `M${x + 3} ${y + 30}l18 -16l14 9l12 -6l12 13Z`);
        }
      for (let i = 0; i < 3; i++) {
        box(white, 12 + i * 47, 114, 44, 52);
        oval(ink, 34 + i * 47, 142, 16, 16);
        oval(steel, 34 + i * 47, 142, 11, 11);
      }
    } else if (trade === 'arcade') {
      // two rows of cabinets, the far one smaller
      for (const [s, left, base, n] of [
        [0.68, 8, 128, 9],
        [1, 6, 182, 6],
      ])
        for (let i = 0; i < n; i++) {
          const x = left + i * (52 * s),
            top = base - 118 * s;
          const game = r.pick(['#35d6f2', '#ff4f9a', '#7dff6a', '#ffd23a', '#a77bff']);
          box(r.pick(['#24306b', '#6b1f3c', '#1d1c28', '#124f55']), x, top, 45 * s, 118 * s, 4);
          box(game, x + 3 * s, top + 3 * s, 39 * s, 13 * s, 2);
          box(white, x + 9 * s, top + 8 * s, 27 * s, 3 * s);
          box(game + '45', x, top + 19 * s, 45 * s, 46 * s, 6);
          box('#0b1030', x + 5 * s, top + 22 * s, 35 * s, 39 * s, 2);
          box(game, x + 7 * s, top + 24 * s, 31 * s, 22 * s);
          box(ink, x + r.int(9, 24) * s, top + 31 * s, 8 * s, 15 * s);
          box(white, x + r.int(9, 28) * s, top + r.int(26, 40) * s, 6 * s, 6 * s);
          box(red, x + 8 * s, top + 50 * s, r.int(10, 29) * s, 4 * s);
          box(steel, x - 2 * s, top + 67 * s, 49 * s, 13 * s, 2);
          box(ink, x + 11 * s, top + 61 * s, 3 * s, 10 * s);
          oval(red, x + 12.5 * s, top + 61 * s, 4 * s, 4 * s);
          for (let b = 0; b < 3; b++) oval(stock[b * 3], x + (25 + b * 7) * s, top + 73 * s, 3 * s, 2.5 * s);
          box(game, x + 16 * s, top + 91 * s, 4 * s, 9 * s);
          box(game, x + 25 * s, top + 91 * s, 4 * s, 9 * s);
        }
    } else if (trade === 'salon') {
      for (const x of [21, 120, 219]) {
        box(white, x, 38, 73, 80, 18);
        box('#a8b9be', x + 3, 41, 67, 74, 16);
        table(x + 36, 163, ink);
      }
    } else if (trade === 'clothes') {
      box(steel, 0, 47, 320, 4);
      for (let x = 12; x < 310; x += 19) {
        box(steel, x, 48, 2, 10);
        box(r.pick(stock), x - 11, 57, 24, r.int(57, 83), 6);
        box('#29222544', x - 10, 60, 5, 53);
      }
    } else {
      rack(193, 41, 121, 113, 6, stock);
      for (let x = 11; x < 185; x += 14) {
        const y = r.int(72, 109);
        oval(steel, x, 53, 6, 6);
        oval(ink, x, 53, 4, 4);
        box(steel, x - 2, 58, 4, y - 57);
        box(r.pick([steel, red, sand]), x - 4, y, 8, 19, 2);
      }
      if (trade === 'workshop')
        for (let y = 91; y < 161; y += 14) {
          box('#ac2d1a', 8, y, 121, 13);
          box(steel, 40, y + 2, 55, 3);
        }
      else counter(-42, pine);
    }
  }
  if (second) {
    box('#432e29', 201, 0, 8, 192);
    box('#cce8f324', 208, 0, 112, 192);
    shape('#ffffff2b', 'M211 0H254L216 156H211Z');
    box(steel, 212, 84, 5, 41, 2);
    box(accent, 199, 0, 121, 18);
  }
  if (name === '群記茶檔') {
    for (const x of [4, 251]) {
      box(white, x, 51, 65, 131);
      box(accent, x, 51, 65, 12);
      for (let y = 69; y < 178; y += 7) box(ink, x + 5, y, r.int(26, 55), 2);
    }
    box('#ffdd32', 9, 74, 55, 38);
    label(red, 36, 102, '$48', 21);
  }
  if (name === "Tang's Roast") {
    box('#e96a1e', 0, 0, 82, 188);
    menus(8, 2);
  }
  if (name === 'KING OF CHARSIU') {
    box(ink, 214, 24, 99, 139);
    menus(215, 2);
    for (let y = 70; y < 151; y += 7) box(sand, 222, y, r.int(41, 87), 2);
  }
  if (name === '錢大媽') {
    box('#ef89b2', 0, 5, 320, 28);
    box('#fc8eb3', 0, 141, 320, 42);
  }
  box('url(#shade)', 0, 0, 320, 192);
  for (const x of [0, 315]) box(steel, x, 0, 5, 192);
  box('#403a36', 0, 186, 320, 6);
  return out;
}

const tiles = [];
for (let i = 0; i < SHUTTER; i++) {
  const art = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="192"><defs><radialGradient id="shade" r="70%"><stop offset="45%" stop-color="#100c08" stop-opacity="0"/><stop offset="100%" stop-color="#100c08" stop-opacity=".53"/></radialGradient></defs>${scene(i)}</svg>`;
  tiles.push({ input: Buffer.from(art), left: (i % SHOP_COLS) * 320, top: Math.floor(i / SHOP_COLS) * 192 });
}
await sharp({ create: { width: SHOP_COLS * 320, height: SHOP_ROWS * 192, channels: 3, background: ink } })
  .composite(tiles)
  .webp({ quality: 90 })
  .toFile('src/assets/shops/windows.webp');
