// The big moments of play: the Power Shot's BLAST and TORNADO, drawn in the
// same pixel style as the rest of the court. Visual only: the game itself
// (js/game.js) decides which bricks break; this draws the bang.
//
// Everything lives in court coordinates and is projected like the bricks, so
// it sits in the 2.5D scene at every size. One capped pool keeps big courts
// smooth on a slow laptop.

import { W, H, ctx, PAL, rect, disc, blockTitle, clamp, easeOut } from './gfx.js';
import { proj, MAT } from './scene.js';

const CAP = 420; // particles alive at once, all kinds together
const parts = [];
const rings = [];
const pops = [];
const core = []; // the fireball at the heart of a Blast
let flash = 0; // seconds of flash left
let quake = 0; // screen shake: seconds left, and its strength
let quakeLen = 1;
let quakeK = 0;
let gust = 0; // wind lines while a Tornado runs
let clock = 0;

const EMBER = ['#ffd75e', '#ff9c3a', '#ff6a2a'];
const SPARK = ['#ffffff', '#fff3c4', PAL.yellow];
const SMOKE = ['#5d625c', '#777b72', '#8f9187'];
const DUST = ['#e8e0c0', '#cfd8b0', '#b5bd95'];

function add(q) {
  if (parts.length >= CAP) parts.splice(0, parts.length - CAP + 1);
  parts.push(q);
}

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

// Brick chunks in the broken brick's own colours, thrown up and out.
function chunks(cell, n, power) {
  const bits = (MAT[cell.type] || MAT.T).bits;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = rnd(30, 90) * power;
    add({
      kind: 'chunk',
      x: cell.x + Math.random() * cell.w,
      y: cell.y + Math.random() * cell.d,
      z: Math.random() * (cell.hz || 8),
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp * 0.7,
      vz: rnd(70, 170) * power,
      g: 420,
      life: rnd(0.9, 1.6),
      size: Math.random() < 0.35 ? 4 : Math.random() < 0.6 ? 3 : 2,
      c: pick(bits),
    });
  }
}

function sparks(x, y, z, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = rnd(60, 160) * speed;
    add({ kind: 'spark', x, y, z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz: rnd(40, 160) * speed, g: 300, life: rnd(0.25, 0.55), size: 1, c: pick(SPARK) });
  }
}

function embers(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    add({ kind: 'ember', x: x + Math.cos(a) * rnd(2, 14), y: y + Math.sin(a) * rnd(2, 10), z: rnd(2, 12), vx: rnd(-14, 14), vy: rnd(-10, 6), vz: rnd(30, 70), g: 40, life: rnd(0.8, 1.5), size: Math.random() < 0.3 ? 2 : 1, c: pick(EMBER) });
  }
}

function smoke(x, y, n, spread = 14) {
  for (let i = 0; i < n; i++) {
    add({ kind: 'smoke', x: x + rnd(-spread, spread), y: y + rnd(-spread * 0.6, spread * 0.6), z: rnd(2, 14), vx: rnd(-8, 8), vy: rnd(-6, 2), vz: rnd(10, 22), g: 0, life: rnd(0.8, 1.3), size: rnd(2.5, 4.5), c: pick(SMOKE) });
  }
}

function shake(len, k) {
  if (k >= quakeK * (quake / quakeLen)) {
    quake = len;
    quakeLen = len;
    quakeK = k;
  }
}

// ---- what the game tells us -------------------------------------------------

export function blast(info) {
  flash = 0.07;
  shake(0.45, 1);
  rings.push({ x: info.x, y: info.y, t: 0, dur: 0.45, max: 64, c: '#ffffff', thick: 2 });
  rings.push({ x: info.x, y: info.y, t: -0.05, dur: 0.5, max: 46, c: '#ffd75e', thick: 2 });
  rings.push({ x: info.x, y: info.y, t: -0.1, dur: 0.55, max: 30, c: '#ff6a2a', thick: 1 });
  for (const cell of info.cells || []) chunks(cell, 16, 1.4);
  sparks(info.x, info.y, 8, 40, 1.4);
  embers(info.x, info.y, 22);
  smoke(info.x, info.y, 14, 18);
  core.push({ x: info.x, y: info.y, t: 0 });
}

export function tornado(info) {
  flash = 0.05;
  shake(1.4, 0.8);
  gust = 1.6;
  rings.push({ x: info.x, y: info.y, t: 0, dur: 0.5, max: 36, c: '#e8e0c0' });
  sparks(info.x, info.y, 8, 18, 1);
}

// A brick broken by a Blast or a Tornado: extra chunks on top of the usual.
export function bigBreak(info) {
  if (info.big === 3) {
    chunks({ x: info.x - (info.w || 20) / 2, y: info.y - (info.d || 12) / 2, w: info.w || 20, d: info.d || 12, hz: info.hz, type: info.type }, 10, 1.1);
    smoke(info.x, info.y, 2, 6);
  }
}

export function pop(str, big = false) {
  // One at a time: the newest wins, except that a small pop never cuts a big one short.
  if (!big && pops[0] && pops[0].big && pops[0].t < 0.8) return;
  pops.length = 0;
  pops.push({ str, t: 0, big });
}

// ---- every frame ------------------------------------------------------------

// g: the Game (for a running Tornado). frozen: the court is paused.
export function updateFx(dt, g) {
  clock += dt;
  flash = Math.max(0, flash - dt);
  quake = Math.max(0, quake - dt);
  gust = Math.max(0, gust - dt);
  for (const p of pops) p.t += dt;
  if (pops.length && pops[0].t > 1.1) pops.length = 0;
  for (const r of rings) r.t += dt;
  for (const c of core) c.t += dt;
  for (let i = core.length - 1; i >= 0; i--) if (core[i].t > 0.3) core.splice(i, 1);
  for (let i = rings.length - 1; i >= 0; i--) if (rings[i].t > rings[i].dur) rings.splice(i, 1);
  const T = g && g.tornado;
  if (T) {
    // Dust whipped round the funnel's foot.
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * Math.PI * 2;
      add({ kind: 'dust', x: T.x + Math.cos(a) * rnd(6, 16), y: T.front + Math.sin(a) * rnd(3, 8), z: rnd(0, 6), vx: -Math.sin(a) * 40, vy: Math.cos(a) * 20, vz: rnd(10, 40), g: 30, life: rnd(0.3, 0.6), size: Math.random() < 0.3 ? 2 : 1, c: pick(DUST) });
    }
  }
  for (const q of parts) {
    q.life -= dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vz -= q.g * dt;
    q.z += q.vz * dt;
    if (q.kind === 'smoke') {
      q.size += dt * 5;
      q.vx *= 1 - dt;
      q.vy *= 1 - dt;
    }
    if (q.z < 0) {
      // Chunks bounce and skid to a stop; the rest just settle.
      q.z = 0;
      q.vz = q.kind === 'chunk' ? -q.vz * 0.4 : 0;
      q.vx *= 0.55;
      q.vy *= 0.55;
    }
  }
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
}

// Screen shake to add to the court's transform: { x, y } in whole pixels.
export function quakeOffset(time) {
  if (quake <= 0) return { x: 0, y: 0 };
  const k = (quake / quakeLen) * quakeK;
  return { x: Math.round(Math.sin(time * 97) * 5 * k), y: Math.round(Math.cos(time * 83) * 3 * k) };
}

export function clearFx() {
  parts.length = 0;
  rings.length = 0;
  pops.length = 0;
  core.length = 0;
  flash = quake = gust = 0;
}

// Drawn with the court (inside its shake), after the bricks and the ball.
export function drawFx(g) {
  const a0 = ctx.globalAlpha;
  // Shockwave rings: a dotted ellipse on the ground, racing out and fading.
  for (const r of rings) {
    if (r.t < 0) continue;
    const k = easeOut(r.t / r.dur);
    const R = 4 + r.max * k;
    ctx.globalAlpha = a0 * (1 - r.t / r.dur);
    const n = 44;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      const p = proj(r.x + Math.cos(ang) * R, r.y + Math.sin(ang) * R * 0.8);
      rect(p.x, p.y - 1, 2, r.thick || 1, r.c);
    }
  }
  ctx.globalAlpha = a0;

  // The Blast's fireball: a white core in gold and orange, swelling then gone.
  for (const c of core) {
    const k = c.t / 0.3;
    const p = proj(c.x, c.y, 8 + k * 6);
    const r = Math.round((5 + 9 * easeOut(k)) * p.s);
    ctx.globalAlpha = a0 * (1 - k);
    disc(p.x, p.y, r + 2, '#ff6a2a');
    disc(p.x, p.y, r, '#ffd75e');
    disc(p.x, p.y, Math.max(1, r - 3), '#ffffff');
  }
  ctx.globalAlpha = a0;

  // The Tornado's funnel: bands of dust spinning round a line, wider as it rises.
  const T = g && g.tornado;
  if (T) {
    const up = clamp(T.t / 0.25, 0, 1) * clamp((T.dur - T.t) / 0.35, 0, 1);
    for (let h = 0; h < 64 * up; h += 2) {
      const rad = 3 + h * 0.34;
      for (let k = 0; k < 6; k++) {
        const ang = T.t * 15 + h * 0.22 + (k / 6) * Math.PI * 2;
        const front = Math.sin(ang) > 0;
        const p = proj(T.x + Math.cos(ang) * rad + Math.sin(T.t * 3 + h * 0.08) * 3, T.front + Math.sin(ang) * rad * 0.4, h);
        ctx.globalAlpha = a0 * (front ? 0.95 : 0.45);
        rect(p.x, p.y, front ? 2 : 1, 1, front ? (k % 3 === 0 ? '#ffffff' : DUST[k % 3]) : DUST[2]);
      }
    }
    ctx.globalAlpha = a0;
  }

  for (const q of parts) {
    const p = proj(q.x, q.y, q.z);
    const fade = Math.min(1, q.life / 0.3);
    if (q.kind === 'smoke') {
      ctx.globalAlpha = a0 * 0.55 * fade;
      disc(p.x, p.y, Math.max(1, Math.round(q.size * p.s)), q.c);
      continue;
    }
    ctx.globalAlpha = a0 * (q.kind === 'ember' ? 0.6 + 0.4 * Math.sin(clock * 30 + q.x) : fade);
    const s = Math.max(1, Math.round(q.size * Math.min(1.5, p.s)));
    rect(p.x, p.y - s, s, s, q.c);
  }
  ctx.globalAlpha = a0;
}

// Drawn over everything on screen: the flash, wind lines and the word pops.
// paddleY: where the paddle sits on screen, so the pop clears it.
export function drawFxScreen(paddleY) {
  const a0 = ctx.globalAlpha;
  if (flash > 0) {
    // Two frames: white, then gold.
    ctx.globalAlpha = a0 * (flash > 0.035 ? 0.75 : 0.4);
    rect(0, 0, W, H, flash > 0.035 ? '#ffffff' : '#ffe27a');
  }
  if (gust > 0) {
    ctx.globalAlpha = a0 * Math.min(1, gust) * 0.6;
    for (let i = 0; i < 10; i++) {
      const y = Math.round(H * (0.18 + ((i * 0.37) % 0.6)));
      const x = Math.round(((clock * (220 + i * 30) + i * 97) % (W + 60)) - 30);
      rect(x, y, 12 + (i % 3) * 6, 1, i % 2 ? '#e8e0c0' : '#ffffff');
    }
  }
  ctx.globalAlpha = a0;
  const p = pops[0];
  if (p) {
    // Pops in big with a bounce, holds, then floats up and fades.
    const k = easeOut(p.t / 0.18);
    const scale = p.big || W >= 400 ? 3 : 2;
    const y = Math.round(paddleY - 62 - (1 - k) * 10 - Math.max(0, p.t - 0.7) * 30);
    ctx.globalAlpha = a0 * clamp((1.1 - p.t) * 3, 0, 1);
    if (p.t < 0.08) {
      ctx.globalAlpha *= 0.9;
      blockTitle(p.str, W / 2, y - 2, scale + 1);
    } else {
      blockTitle(p.str, W / 2, y, scale);
    }
    ctx.globalAlpha = a0;
  }
}
