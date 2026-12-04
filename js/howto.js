// How to Play: eight short demos, each a tiny court played by the game
// engine itself (js/game.js, driven by a scripted player), with one line of
// text that matches the player's device. No video and no image files.

import { Game, WW, WH, TOOLS, PERFECT_WINDOW } from './game.js';
import { ctx, PAL, rect, rrect, disc, text, wrap, icon, clamp } from './gfx.js';
import { MAT } from './scene.js';
import { BALLS, paintBall } from './cosmetics.js';

const LOOP = 5; // seconds a page plays before it starts again

const lv = (rows, o = {}) => ({ id: 'demo', name: 'DEMO', rows, cell: 28, row: 20, speed: 150, paddle: 54, drop: 0, wave: 0, drift: 0, move: [], ...o });

// Each page: its line (keys or touch), its court, and how the demo player plays it.
export const PAGES = [
  {
    id: 'move',
    say: (t) => (t ? 'DRAG ANYWHERE TO MOVE THE PADDLE' : 'MOUSE, ARROWS OR A / D TO MOVE'),
    level: lv(['.TLHLT.']),
    serveAt: 99,
    aim: (d) => WW / 2 + Math.sin(d.t * 2.4) * 62,
  },
  {
    id: 'serve',
    say: (t) => (t ? 'TAP TO SERVE' : 'CLICK OR PRESS SPACE TO SERVE'),
    level: lv(['.TLHLT.', 'LTHSHTL']),
    serveAt: 1.2,
    clickAt: 1.2,
  },
  {
    id: 'clear',
    say: () => 'BREAK EVERY BRICK TO CLEAR THE COURT',
    level: lv(['..TLT..'], { speed: 200 }),
    serveAt: 0.4,
    loop: 6,
  },
  {
    id: 'tools',
    say: () => 'CATCH FALLING TOOLS: ' + ['EXPAND', 'MULTIBALL', 'SHIELD'].join(', '),
    level: lv(['.TLHLT.', 'LTHSHTL']),
    serveAt: 0.3,
    start: (g) => {
      g.drops.push({ type: 'expand', x: 58, y: 40, t: 0 }, { type: 'multiball', x: 142, y: -30, t: 0 }, { type: 'shield', x: 92, y: -110, t: 0 });
    },
    chase: true,
  },
  {
    id: 'lives',
    say: () => "DON'T DROP THE BALL: LOST LIVES DON'T COME BACK",
    level: lv(['.TLHLT.', 'LTHSHTL']),
    serveAt: 0.3,
    miss: true,
  },
  {
    id: 'rush',
    say: () => 'AT 25% LEFT, THE POWER RUSH RAINS TOOLS',
    level: lv(['TLHLTLH', 'LTHSHTL']),
    serveAt: 0.3,
    start: (g) => {
      // Straight to the end of the court: 3 of 14 bricks left.
      for (const b of g.blocks.slice(0, 11)) g.hitBlock(b, true);
      g.rainIn = 0.2;
    },
    chase: true,
  },
  {
    id: 'shots',
    say: (t) => (t ? 'TAP ON TIME TO SMASH. HOLD TO LOB.' : 'PRESS ON TIME TO SMASH. HOLD TO LOB.'),
    level: lv(['TLHLTLH', 'LTHSHTL', '.HLTLH.']),
    serveAt: 0.2,
    loop: 6,
    shots: true,
  },
  {
    id: 'balls',
    say: () => 'A NEW BALL EVERY 10 COURTS',
    level: lv(['.TLHLT.', 'LTHSHTL']),
    serveAt: 0.3,
    skins: true,
  },
];

// The demo being played: page, its game, and what to show over it.
export const demo = { page: -1, g: null, t: 0, pops: [], rings: [], shot: 0, held: false };

function start(page) {
  const P = PAGES[page];
  demo.page = page;
  demo.t = 0;
  demo.pops = [];
  demo.rings = [];
  demo.shot = 0;
  demo.held = false;
  const g = new Game(P.level, onEvent, mulberry(page + 7), { aceBonus: false });
  for (const b of g.blocks) {
    b.landed = true;
    b.z = 0;
    b.delay = 0;
  }
  demo.g = g;
  if (P.start) P.start(g);
}

function pop(str) {
  demo.pops.push({ str, t: 0 });
}

function onEvent(type, arg, info) {
  if (type === 'perfect') pop('PERFECT!');
  else if (type === 'blast' && info) demo.rings.push({ x: info.x, y: info.y, t: 0 });
  else if (type === 'lob') pop('LOB');
  else if (type === 'win') pop('COURT CLEAR!');
  else if (type === 'lost' || type === 'over') pop('LIFE LOST');
  else if (type === 'rush') pop('POWER RUSH!');
  else if (type === 'power') pop((TOOLS.find((t) => t.id === arg) || { name: '' }).name);
}

// A seeded random, so each demo plays the same way every time.
function mulberry(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One step of the demo player.
export function updateHowTo(dt, page) {
  if (page !== demo.page || !demo.g) start(page);
  const P = PAGES[page];
  const g = demo.g;
  demo.t += dt;
  if (demo.t > (P.loop || LOOP) || g.state === 'over') return start(page);
  if (g.state === 'serve' && demo.t >= P.serveAt) g.launch();
  // Where the paddle goes: a script, a falling tool, or under the ball.
  const ball = g.balls.find((b) => !b.stuck) || g.balls[0];
  let aim = ball ? ball.x + Math.sin(demo.t * 1.7) * 10 : WW / 2;
  if (P.aim) aim = P.aim(demo);
  if (P.chase) {
    const d = g.drops.filter((d) => d.y > 60 && d.y < g.paddle.y).sort((a, b) => b.y - a.y)[0];
    if (d && (!ball || ball.vy < 0 || ball.y < 120)) aim = d.x;
  }
  if (P.miss && ball && ball.vy > 0 && ball.y > 120) aim = ball.x > WW / 2 ? 30 : WW - 30;
  const p = g.paddle;
  const step = 230 * dt;
  g.movePaddleTo(p.x + clamp(aim - p.x, -step, step));
  // The shot button: a Power Shot on one return, a held Lob on the next.
  if (P.shots && ball && !ball.stuck && ball.vy > 0) {
    const tt = (p.y - p.d / 2 - ball.y) / Math.max(1, ball.speed * ball.vy);
    const lob = demo.shot % 2 === 1;
    if (!demo.held && tt > 0 && tt < (lob ? 0.35 : PERFECT_WINDOW * 0.5)) {
      if (g.press()) demo.held = true;
    }
  }
  if (demo.held && ball && ball.vy < 0) {
    g.release();
    demo.held = false;
    demo.shot++;
  }
  g.update(dt, 0);
  for (const q of demo.pops) q.t += dt;
  demo.pops = demo.pops.filter((q) => q.t < 1.1);
  for (const r of demo.rings) r.t += dt;
  demo.rings = demo.rings.filter((r) => r.t < 0.5);
}

// The little court, seen from above, in the box (x, y, w, h).
export function drawHowTo(page, x, y, w, h, touch, time) {
  const P = PAGES[page];
  const g = demo.g;
  if (!g || demo.page !== page) return;
  const s = Math.min(w / WW, h / WH);
  const cw = Math.round(WW * s);
  const ch = Math.round(WH * s);
  const ox = Math.round(x + (w - cw) / 2);
  const oy = Math.round(y + (h - ch) / 2);
  const X = (v) => Math.round(ox + v * s);
  const Y = (v) => Math.round(oy + v * s);
  // The grass, its stripes and lines.
  rrect(ox - 2, oy - 2, cw + 4, ch + 4, 4, PAL.ink);
  rect(ox, oy, cw, ch, '#2f7a46');
  for (let i = 0; i < 8; i++) if (i % 2) rect(ox, oy + Math.round((ch * i) / 8), cw, Math.round(ch / 8), '#2a6f40');
  rect(ox + 3, oy + 3, cw - 6, 1, PAL.cream);
  rect(ox + 3, oy + 3, 1, ch - 6, PAL.cream);
  rect(ox + cw - 4, oy + 3, 1, ch - 6, PAL.cream);
  rect(ox + 3, Y(WH * 0.62), cw - 6, 1, 'rgba(242,236,214,0.55)');
  // Blast rings.
  for (const r of demo.rings) {
    const k = r.t / 0.5;
    ctx.globalAlpha = 1 - k;
    const rr = Math.round((8 + 40 * k) * s);
    rrect(X(r.x) - rr, Y(r.y) - rr, rr * 2, rr * 2, rr, '#ffb347');
    ctx.globalAlpha = 1;
  }
  // Bricks.
  for (const b of g.blocks) {
    if (!b.alive) continue;
    const m = MAT[b.type];
    const bx = X(b.x);
    const by = Y(b.y);
    const bw = Math.max(2, Math.round(b.w * s) - 1);
    const bd = Math.max(3, Math.round(b.d * s) - 1);
    if (b.whirl) ctx.globalAlpha = 0.6;
    rect(bx, by, bw, bd, b.flash > 0 ? PAL.white : m.top);
    rect(bx, by + bd - 2, bw, 2, m.front);
    rect(bx, by, bw, 1, m.hi);
    ctx.globalAlpha = 1;
  }
  // Falling tools.
  for (const d of g.drops) {
    if (d.y < 0) continue;
    disc(X(d.x), Y(d.y), 7, PAL.ink);
    icon(d.type, X(d.x) - 5, Y(d.y) - 5, PAL.yellow);
  }
  // Paddle (and a shield line behind it).
  const p = g.paddle;
  if (g.shield) rect(ox + 4, Y(p.y + 10), cw - 8, 1, '#9fe8ff');
  const pw = Math.round(p.w * s);
  rrect(X(p.x) - pw / 2, Y(p.y) - 3, pw, 6, 3, '#0d0f12');
  rect(X(p.x) - pw / 2 + 2, Y(p.y) + 1, pw - 4, 1, PAL.yellow);
  // Balls: the trail, the shadow, and the ball raised by its height (a Lob flies high).
  const skin = P.skins ? BALLS[Math.floor(demo.t / 0.6) % BALLS.length] : BALLS[0];
  for (const b of g.balls) {
    const n = b.trail.length;
    for (let i = n % 2; i < n; i += 2) {
      const t = b.trail[i];
      ctx.globalAlpha = 0.2 + 0.6 * (i / n);
      rect(X(t.x), Y(t.y) - Math.round((t.z - 5) * s * 0.6), 1, 1, b.power ? '#ffb347' : skin.trail);
    }
    ctx.globalAlpha = 0.3;
    disc(X(b.x), Y(b.y) + 1, 2, '#07140a');
    ctx.globalAlpha = 1;
    paintBall(X(b.x), Y(b.y) - Math.round((b.z - 5) * s * 0.6), Math.max(3, Math.round(b.r * s)), skin, !!b.power || g.fx.smash > 0, time * 3, time);
  }
  // Lives, top left of the court.
  for (let i = 0; i < 3; i++) disc(ox + 8 + i * 7, oy + 9, 2, i < g.lives ? PAL.yellow : '#1d3a2a');
  // The ball's name on the skins page.
  if (P.skins) text(skin.name, ox + cw - 6, oy + 6, PAL.cream, { align: 'right', shadow: PAL.ink });
  // The player's hand: a pointer (or a fingertip) under the paddle, and a
  // press shown as a ring on serve and on each shot.
  const hx = X(p.x);
  const hy = Y(p.y) + 9;
  const pressed = (P.clickAt != null && demo.t > P.clickAt - 0.1 && demo.t < P.clickAt + 0.15) || (P.shots && demo.held) || (P.shots && g.t - g.pressAt < 0.15);
  if (P.id === 'move' || P.id === 'serve' || P.shots) {
    if (touch) {
      disc(hx, hy + 3, 3, pressed ? PAL.yellowHi : PAL.cream);
      if (pressed) disc(hx, hy + 3, 5, 'rgba(255,240,150,0.35)');
    } else {
      const arrow = ['#.....', '##....', '#.#...', '#..#..', '#...#.', '#.##..', '##.#..', '....#.'];
      arrow.forEach((row, r) => [...row].forEach((c, i) => c === '#' && rect(hx + i, hy + r, 1, 1, pressed ? PAL.yellowHi : PAL.cream)));
      if (P.id === 'move') {
        // The arrow keys / A and D, lit as the paddle goes their way.
        const dir = Math.cos(demo.t * 2.4);
        keyCap(ox + cw / 2 - 16, oy + ch - 15, '<', dir < -0.2);
        keyCap(ox + cw / 2 + 6, oy + ch - 15, '>', dir > 0.2);
      } else if (P.id === 'serve' || P.shots) keyCap(ox + cw / 2 - 18, oy + ch - 15, 'SPACE', pressed, 36);
    }
  }
  // Pops over the court.
  for (const q of demo.pops) {
    ctx.globalAlpha = Math.min(1, (1.1 - q.t) * 4);
    text(q.str, ox + cw / 2, oy + Math.round(ch * 0.45) - Math.round(q.t * 10), PAL.yellowHi, { align: 'center', shadow: PAL.ink, sp: 1 });
    ctx.globalAlpha = 1;
  }
}

function keyCap(x, y, label, on, w = 12) {
  rrect(x, y, w, 11, 2, PAL.ink);
  rrect(x + 1, y + (on ? 1 : 0), w - 2, 9, 2, on ? PAL.yellow : PAL.cream);
  text(label, x + w / 2, y + 2 + (on ? 1 : 0), PAL.ink, { align: 'center' });
}

// The page's line, wrapped to the width.
export const howToLines = (page, touch, width) => wrap(PAGES[page].say(touch), width);
