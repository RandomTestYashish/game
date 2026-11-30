// Pixel characters for the landing page: the two players in the match card
// and the creator on the creator stage. Drawn as small sprite grids (one
// letter per pixel) with an ink outline, in the game's palette, through the
// game's own rect() so they sit on the same pixel grid as everything else.

import { rect } from '../js/gfx.js';

const SKIN = { s: '#e2a877', d: '#bd7f55' };

// Heads are 9 pixels wide; 'k' eyes, 'm' mouth. Mood swaps a few rows.
const FACE = {
  normal: ['hsssssssh', 'sskssskss', 'sssssssss', 'ssssmssss', '.dsssssd.'],
  happy: ['hsssssssh', 'skksskkss', 'sssssssss', 'sssmmmsss', '.dssmssd.'],
  sad: ['hsssssssh', 'sskssskss', 'sssssssss', 'sssmmmsss', '.dmsssmd.'],
  wow: ['hsssssssh', 'skssssks.', 'sssssssss', 'ssssmssss', '.dssmssd.'],
};

export const CHARACTERS = {
  // The player on the left: a yellow cap, a green polo.
  yashish: {
    pal: { Y: '#f5e663', y: '#b9a93a', h: '#3a2418', g: '#3f9a4f', G: '#2b6b37', c: '#f4f1de', m: '#7a2420', k: '#16241a', ...SKIN },
    hat: ['..YYYYY..', '.YYYYYYY.', 'yyyyyyyyyyy'],
    shirt: ['..csssc..', '.ggcccgg.', 'gggGcGggg', 'gggGgGggg'],
  },
  // The rival: spiky hair, a red headband, a blue shirt.
  rival: {
    pal: { R: '#d64a3a', h: '#6b3a20', g: '#4a7fd0', G: '#2f5a9a', c: '#f4f1de', m: '#7a2420', k: '#16241a', ...SKIN },
    hat: ['.h.h.h.h.', 'hhhhhhhhh', 'RRRRRRRRR'],
    shirt: ['..csssc..', '.ggcccgg.', 'gggGcGggg', 'gggGgGggg'],
  },
};

// Draw a grid of letters at (x, y): first an ink outline one pixel around
// every filled pixel, then the pixels themselves.
export function drawGrid(rows, pal, x, y, outline = '#16241a') {
  const at = (r, c) => (rows[r] && rows[r][c] && rows[r][c] !== '.' ? rows[r][c] : null);
  if (outline) {
    for (let r = -1; r <= rows.length; r++) {
      const w = Math.max(...rows.map((l) => l.length)) + 1;
      for (let c = -1; c <= w; c++) {
        if (at(r, c)) continue;
        if (at(r - 1, c) || at(r + 1, c) || at(r, c - 1) || at(r, c + 1)) rect(x + c, y + r, 1, 1, outline);
      }
    }
  }
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const k = row[c];
      if (k !== '.' && pal[k]) rect(x + c, y + r, 1, 1, pal[k]);
    }
  });
}

// A head-and-shoulders portrait, 11 x 12 pixels plus the outline.
export function bustRows(who, mood = 'normal') {
  const ch = CHARACTERS[who];
  return [...ch.hat, ...FACE[mood], ...ch.shirt].map((l) => '.' + l);
}

export function drawBust(who, x, y, mood = 'normal') {
  drawGrid(bustRows(who, mood), CHARACTERS[who].pal, x, y);
}

// The creator, full figure, racket up: 16 x 24 pixels.
const BODY = [
  '....ggggcgggg...',
  '...sgggGcGgggs..',
  '...sgggGgGgggs..',
  '...s.ggggggg.s..',
  '.....GGGGGGG....',
  '.....ccccccc....',
  '.....ccc.ccc....',
  '.....sss.sss....',
  '.....sss.sss....',
  '.....ddd.ddd....',
  '.....ccc.ccc....',
  '....kkkk.kkkk...',
];

export function drawCreator(x, y, t, mood = 'normal') {
  const me = CHARACTERS.yashish;
  const head = [...me.hat, ...FACE[mood], '..csssc..'].map((l) => '..' + l);
  const rows = [...head, ...BODY];
  // The racket, held up in the right hand (drawn first, behind the outline of the arm).
  const hx = x + 14;
  const hy = y + 10;
  const sway = Math.round(Math.sin(t * 6) * 1);
  rect(hx, hy - 2 + sway, 1, 4, '#16241a');
  rect(hx + 1, hy - 2 + sway, 1, 4, '#8a5a2b');
  const rx = hx - 2;
  const ry = hy - 10 + sway;
  ringRacket(rx, ry);
  drawGrid(rows, me.pal, x, y);
  // The ball, bouncing on the strings.
  const up = Math.abs(Math.sin(t * 3.2));
  const by = ry - 3 - Math.round(up * 10);
  return { bx: rx + 3, by, up };
}

function ringRacket(x, y) {
  const frame = '#16241a';
  const rim = '#d64a3a';
  // A 7 x 9 oval frame with a cream string grid.
  const shape = ['..ooo..', '.orrro.', 'or+++ro', 'or+++ro', 'or+++ro', 'or+++ro', '.orrro.', '..ooo..', '...o...'];
  shape.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const k = row[c];
      if (k === 'o') rect(x + c, y + r, 1, 1, frame);
      else if (k === 'r') rect(x + c, y + r, 1, 1, rim);
      else if (k === '+') rect(x + c, y + r, 1, 1, (r + c) % 2 ? '#efe6c8' : '#cbbd92');
    }
  });
}

