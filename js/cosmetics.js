// Milestones and unlockable looks: ball skins, trails and paddle colours.
// Cosmetic only: nothing here changes a ball's size, speed, hitbox or damage,
// so the game and the leaderboard stay fair. Everything is drawn in code.
//
// What unlocks what (all counted from the save, so an old save gets every
// unlock it has already earned the first time it loads):
//   courts cleared (distinct courts won): a new ball every 10, Champion at 120
//   10 Black Courts cleared: the Dark ball (or 100 courts, whichever is first)
//   10 perfect Power Shots: the Lightning trail
//   the first Tornado: the Whirlwind trail
//   the first x3 combo: the Gold paddle
//   110 courts cleared: the Comet trail

import { ctx, PAL, rect, disc } from './gfx.js';

// base / hi / lo: the ball's three shades; trail: its trail; pitch: a small
// change to the paddle sound so each ball also sounds a little different.
export const BALLS = [
  { id: 'classic', name: 'CLASSIC', courts: 0, base: '#d8f04a', hi: '#f6ffa6', lo: '#9db52e', trail: '#eef58a', pitch: 1 },
  { id: 'neon', name: 'NEON', courts: 10, base: '#3cf2d0', hi: '#c8fff3', lo: '#16a98f', trail: '#7dffe6', pitch: 1.06, glow: '#3cf2d0' },
  { id: 'fire', name: 'FIRE', courts: 20, base: '#ff8a2a', hi: '#ffe27a', lo: '#c2410f', trail: '#ff6a2a', pitch: 0.94, flame: true },
  { id: 'ice', name: 'ICE', courts: 30, base: '#bfe8ff', hi: '#ffffff', lo: '#6fb3d9', trail: '#dff4ff', pitch: 1.12 },
  { id: 'gold', name: 'GOLD', courts: 40, base: '#f2b632', hi: '#fff3c4', lo: '#a8741a', trail: '#ffd75e', pitch: 1.03 },
  { id: 'galaxy', name: 'GALAXY', courts: 50, base: '#4b2a8c', hi: '#c9a8ff', lo: '#241347', trail: '#a07cff', pitch: 0.9, stars: true },
  { id: 'cricket', name: 'CRICKET BALL', courts: 60, base: '#b8262b', hi: '#f08a8a', lo: '#6f1418', trail: '#e85a5a', pitch: 0.86, seam: true },
  { id: 'football', name: 'PIXEL FOOTBALL', courts: 70, base: '#f4f1de', hi: '#ffffff', lo: '#b9b49c', trail: '#ffffff', pitch: 0.82, patches: true },
  { id: 'diamond', name: 'DIAMOND', courts: 80, base: '#9ff2ff', hi: '#ffffff', lo: '#4cb6d6', trail: '#d6fbff', pitch: 1.18, facets: true },
  { id: 'rainbow', name: 'RAINBOW', courts: 90, base: '#ff5a5a', hi: '#ffffff', lo: '#5a5aff', trail: '#ffd75e', pitch: 1.09, rainbow: true },
  { id: 'dark', name: 'DARK', courts: 100, black: 10, base: '#22262d', hi: '#69707c', lo: '#0d0f12', trail: '#69707c', pitch: 0.8, rim: '#a8b2bf' },
  { id: 'champion', name: 'CHAMPION', courts: 120, base: '#f5e663', hi: '#ffffff', lo: '#b9a93a', trail: '#fff3c4', pitch: 1.14, crown: true },
];

export const TRAILS = [
  { id: 'ball', name: 'BALL COLOUR', hint: 'MATCHES THE BALL' },
  { id: 'lightning', name: 'LIGHTNING', perfects: 10, hint: '10 PERFECT SHOTS', c: ['#ffffff', '#9fe8ff', '#f5e663'] },
  { id: 'whirl', name: 'WHIRLWIND', tornado: 1, hint: 'YOUR FIRST TORNADO', c: ['#e8e0c0', '#cfd8b0', '#ffffff'] },
  { id: 'comet', name: 'COMET', courts: 110, hint: 'CLEAR 110 COURTS', c: ['#ffffff', '#ffd75e', '#ff9c3a', '#ff6a2a'] },
];

export const PADDLES = [
  { id: 'classic', name: 'CLASSIC', stripe: PAL.yellow, glow: PAL.yellowHi },
  { id: 'gold', name: 'GOLD', x3: true, hint: 'FIRST X3 COMBO', stripe: '#f2b632', glow: '#fff3c4', body: '#3a2a10', top: '#5a4318' },
];

export const ALL = [...BALLS.map((b) => ({ kind: 'ball', ...b })), ...TRAILS.map((t) => ({ kind: 'trail', ...t })), ...PADDLES.map((p) => ({ kind: 'paddle', ...p }))];

export function defaultCosmetics() {
  return { equipped: { ball: 'classic', trail: 'ball', paddle: 'classic' }, unlocked: ['ball:classic', 'trail:ball', 'paddle:classic'], perfects: 0, tornados: 0, x3: false };
}

// Bring a saved cosmetics block up to shape (any garbage is dropped).
export function cleanCosmetics(raw) {
  const d = defaultCosmetics();
  if (!raw || typeof raw !== 'object') return d;
  const ids = new Set(ALL.map((i) => i.kind + ':' + i.id));
  d.unlocked = [...new Set([...d.unlocked, ...(Array.isArray(raw.unlocked) ? raw.unlocked : []).filter((k) => ids.has(k))])];
  const n = (v) => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
  d.perfects = n(raw.perfects);
  d.tornados = n(raw.tornados);
  d.x3 = raw.x3 === true;
  const eq = raw.equipped || {};
  for (const kind of ['ball', 'trail', 'paddle']) if (d.unlocked.includes(kind + ':' + eq[kind])) d.equipped[kind] = eq[kind];
  return d;
}

// What the save says the player has done. black(levelId): is it a Black Court?
export function progressOf(data, black) {
  const won = Object.entries(data.progress.levels).filter(([, v]) => v && v.stars > 0);
  return { courts: won.length, black: won.filter(([id]) => black(id)).length, ...data.cosmetics };
}

export function earned(item, p) {
  if (item.kind === 'ball') return (item.courts === 0 || p.courts >= item.courts) || (item.black && p.black >= item.black);
  if (item.kind === 'trail') return item.id === 'ball' || (item.perfects && p.perfects >= item.perfects) || (item.tornado && p.tornados >= item.tornado) || (item.courts && p.courts >= item.courts);
  if (item.kind === 'paddle') return item.id === 'classic' || (item.x3 && p.x3);
  return false;
}

// What it takes, for a locked item in the Locker.
export function needs(item) {
  if (item.kind === 'ball') return item.black ? 'CLEAR ' + item.courts + ' COURTS OR 10 BLACK COURTS' : 'CLEAR ' + item.courts + ' COURTS';
  return item.hint || '';
}

// Unlock everything earned and not yet unlocked; equip the newest. Returns
// the items just unlocked (oldest first).
export function grant(data, black, equip = true) {
  const c = data.cosmetics;
  const p = progressOf(data, black);
  const fresh = ALL.filter((i) => !c.unlocked.includes(i.kind + ':' + i.id) && earned(i, p));
  for (const i of fresh) {
    c.unlocked.push(i.kind + ':' + i.id);
    if (equip) c.equipped[i.kind] = i.id;
  }
  return fresh;
}

export const ballSkin = (id) => BALLS.find((b) => b.id === id) || BALLS[0];
export const trailSkin = (id) => TRAILS.find((t) => t.id === id) || TRAILS[0];
export const paddleSkin = (id) => PADDLES.find((p) => p.id === id) || PADDLES[0];

// The ball in a skin. hot: the Smash tool or a Power Shot (always the hot look).
// spin: radians, for the Locker and the unlock pop-up.
export function paintBall(cx, cy, r, skin, hot = false, spin = 0, t = 0) {
  cx = Math.round(cx);
  cy = Math.round(cy);
  if (hot) skin = { base: '#ffb347', hi: '#fff2b0', lo: '#d9662c' };
  if (skin.glow && !hot) {
    ctx.globalAlpha *= 0.35;
    disc(cx, cy, r + 2, skin.glow);
    ctx.globalAlpha /= 0.35;
  }
  if (skin.rim && !hot) disc(cx, cy, r + 1, skin.rim);
  disc(cx, cy, r, skin.lo);
  disc(cx - 0.6, cy - 0.6, r - 0.9, skin.base);
  if (!hot && r >= 3) {
    const s = Math.sin(spin);
    const c = Math.cos(spin);
    if (skin.rainbow) {
      const bands = ['#ff5a5a', '#ffb347', '#f5e663', '#5fd35f', '#5ab4ff', '#a07cff'];
      for (let i = -r + 1; i < r; i++) {
        const w = Math.floor(Math.sqrt(r * r - i * i)) - 1;
        if (w > 0) rect(cx - w, cy + i, w * 2, 1, bands[(((i + r + Math.floor(spin * 2)) % 6) + 6) % 6]);
      }
    }
    if (skin.seam) {
      // A cricket ball's stitched seam, turning with the ball.
      for (let i = -r + 1; i < r; i++) rect(cx + Math.round(s * i * 0.5), cy + i, 1, 1, i % 2 ? '#f4f1de' : '#d9c9a0');
    }
    if (skin.patches) {
      for (const [ax, ay] of [[0, 0], [0.55, 0.5], [-0.55, 0.5], [0.4, -0.6], [-0.45, -0.55]]) {
        const px = cx + Math.round((ax * c - ay * s * 0.3) * r * 0.7);
        const py = cy + Math.round(ay * r * 0.7);
        rect(px - 1, py - 1, 2, 2, '#16241a');
      }
    }
    if (skin.stars) {
      for (let i = 0; i < 4; i++) {
        const a = spin + i * 1.7;
        rect(cx + Math.round(Math.cos(a) * r * 0.55), cy + Math.round(Math.sin(a * 1.3) * r * 0.5), 1, 1, (Math.floor(t * 4) + i) % 3 ? '#ffffff' : '#c9a8ff');
      }
    }
    if (skin.facets) {
      rect(cx - Math.round(r * 0.6), cy, Math.round(r * 1.2), 1, skin.lo);
      rect(cx + Math.round(s * r * 0.4), cy - r + 2, 1, r - 2, skin.lo);
    }
    if (skin.flame) {
      const f = Math.floor(t * 12) % 3;
      rect(cx - 1, cy - r - 1 - f, 2, 1 + f, '#ffe27a');
    }
    if (skin.crown) {
      rect(cx - 2, cy - r - 2, 5, 1, '#f2b632');
      rect(cx - 2, cy - r - 3, 1, 1, '#f2b632');
      rect(cx, cy - r - 3, 1, 1, '#f2b632');
      rect(cx + 2, cy - r - 3, 1, 1, '#f2b632');
    }
    rect(cx - Math.round(r * 0.5), cy - Math.round(r * 0.55), Math.max(1, Math.round(r * 0.45)), 1, skin.hi);
    rect(cx - Math.round(r * 0.6), cy - Math.round(r * 0.3), 1, Math.max(1, Math.round(r * 0.4)), skin.hi);
  }
}

// The colour of trail dot i of n.
export function trailColour(trail, ball, i, n) {
  if (!trail || trail.id === 'ball') return ball.trail;
  return trail.c[(n - i) % trail.c.length];
}
