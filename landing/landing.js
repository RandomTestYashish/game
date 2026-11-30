// The Court: landing page. The pictures on this page are drawn by the game's
// own code: the hero is the game's landing scene (js/scene.js), the headings
// are its pixel serif and the icons, bricks and theme pictures are its
// sprites (js/gfx.js). The leaderboard is read with the game's own reader
// (js/remote.js), so it is the same board the game shows.

import { W, H, ctx, PAL, initCanvas, setSize, setTarget, makeLayer, rect, text, serif, serifW, icon, clamp, easeOut } from '../js/gfx.js';
import { P, MAT, setCam, buildLayers, drawScene, setTheme, drawThemePreview, drawBlock, drawBall, drawShadow } from '../js/scene.js';
import { COUNTRIES, getCourtTheme } from '../js/themes.js';
import { fetchTopScores } from '../js/remote.js';
import { drawBust, drawCreator } from './characters.js';
import { onlineEnabled } from '../js/config.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Draw into a small canvas of its own with the game's painters, then show it
// scaled up with hard pixels.
function paint(w, h, fn) {
  const layer = makeLayer(w, h);
  setTarget(layer);
  try {
    fn(w, h);
  } finally {
    setTarget(null);
  }
  return layer.canvas;
}

/* ---------------------------------------------------------------- hero scene */

const heroEl = document.querySelector('.hero');
const sceneEl = document.getElementById('scene');
initCanvas(sceneEl);

// A different country on each visit, as in the game. Court 1 is never a Black Court.
const country = Math.floor(Math.random() * COUNTRIES.length);
const look = getCourtTheme(1, COUNTRIES[country].id);
heroEl.style.setProperty('--grass', look.courtPalette.court);

const PYRAMID = [
  ['T', 'H', 'L', 'S'],
  ['H', 'H', 'L'],
  ['T', 'L'],
];

let unit = 2;
function layoutHero() {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  // One game pixel is a whole number of screen pixels: about 240 x 320 game
  // pixels fit, as in the game, and never more than the scene is built for.
  unit = clamp(Math.floor(Math.min(vw / 240, vh / 320)), 2, 6);
  unit = Math.max(unit, Math.ceil(vw / 760), Math.ceil(vh / 520));
  const w = clamp(Math.ceil(vw / unit), 240, 760);
  const h = clamp(Math.ceil(vh / unit), 320, 520);
  if (w !== W || h !== H) {
    setSize(w, h);
    buildLayers();
  }
  setTheme(look);
  sceneEl.style.width = w * unit + 'px';
  sceneEl.style.height = h * unit + 'px';
  setCam(0);
  P.landing = 1;
  // The menu sits on the court just under the pyramid, as on the game's first screen.
  const uiTop = (P.wb + 58) * unit;
  heroEl.style.setProperty('--ui-top', uiTop + 'px');
  const ui = heroEl.querySelector('.hero-ui');
  const sig = heroEl.querySelector('.signature');
  const below = ui.offsetHeight + (getComputedStyle(sig).position === 'absolute' && innerWidth <= 760 ? sig.offsetHeight + 16 * unit : 0);
  heroEl.style.setProperty('--hero-h', Math.max(h * unit, uiTop + below) + 'px');
}

function drawTitle(t) {
  const top = Math.max(Math.round(P.wb * 0.16), Math.min(Math.round(H * 0.24), P.wb - 176)) + 10;
  const cyc = t % 4.5;
  const words = [
    { str: 'THE', x: W / 2 + 3, y: top, size: 15, sp: 5, lift: 1 },
    { str: 'COURT', x: W / 2 + 2, y: top + 20, size: 40, sp: 3, lift: 3 },
  ];
  let n = 0;
  for (const wd of words) {
    let x = Math.round(wd.x - serifW(wd.str, wd.size, wd.sp) / 2);
    for (const ch of wd.str) {
      const ph = (cyc - n * 0.11) / 0.45;
      const up = !reduced && ph > 0 && ph < 1 ? Math.round(Math.sin(ph * Math.PI) * wd.lift) : 0;
      serif(ch, x, wd.y - up, wd.size, PAL.cream, { shadow: '#7a2420' });
      x += serifW(ch, wd.size) + wd.sp;
      n++;
    }
  }
  rect(W / 2 - 22, top + 58, 44, 1, PAL.cream);
}

function drawPyramid(t) {
  const base = P.wb + 46;
  drawShadow(W / 2, base + 1, 50, 4, 0.3);
  let i = 0;
  PYRAMID.forEach((row, r) => {
    const bw = 23;
    const x0 = Math.round(W / 2 - (row.length * bw) / 2);
    row.forEach((type, c) => {
      i++;
      const h = type === 'S' ? 7 : 12;
      const yn = base - r * 13;
      const xl = x0 + c * bw;
      drawBlock(xl, xl + bw - 1, yn, xl + 1, xl + bw - 2, yn - 5, h, h, type, 1000 + i * 7919);
    });
  });
  const cx = Math.round(W / 2) - 1;
  const bounce = reduced ? 0 : Math.round(Math.abs(Math.sin(t * 2.2)) * 6 * easeOut(Math.min(1, t / 1.5)));
  const cy = base - 49 - bounce;
  drawBall(cx, cy, 7);
  for (const [dx, dy] of [[-4, -4], [-3, -2], [-3, 0], [-3, 2], [-4, 4], [4, -4], [3, -2], [3, 0], [3, 2], [4, 4]]) rect(cx + dx, cy + dy, 1, 1, '#f6ffa6');
  [[-11, -6], [10, -8], [-8, -11], [12, -1], [0, -13], [-13, 1]].forEach(([dx, dy], k) => {
    const tw = Math.sin(t * 2.4 + k * 1.9);
    if (tw > 0.55) rect(cx + dx, cy + dy, 1, 1, tw > 0.9 ? '#ffffff' : PAL.cream);
  });
}

let heroOn = true;
const t0 = performance.now();
function frame(now) {
  const t = (now - t0) / 1000;
  setCam(Math.sin(t * 0.45) * 0.014);
  P.landing = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawScene(t);
  drawPyramid(t);
  drawTitle(t);
  if (heroOn && !reduced) requestAnimationFrame(frame);
}

layoutHero();
new IntersectionObserver(([e]) => {
  const was = heroOn;
  heroOn = e.isIntersecting;
  if (heroOn && !was && !reduced) requestAnimationFrame(frame);
}).observe(heroEl);
requestAnimationFrame(frame);

/* ---------------------------------------------------------------- sprites */

function color(el, fallback) {
  return el.dataset.color || getComputedStyle(el).color || fallback;
}

function drawSprites() {
  // Icons from the game's sprite sheet.
  document.querySelectorAll('[data-icon]').forEach((el) => {
    const c = paint(11, 11, () => icon(el.dataset.icon, 0, 0, color(el, PAL.yellow)));
    el.replaceChildren(c);
  });
  // Tennis balls (nav, footer, the rally card).
  document.querySelectorAll('.px-ball, [data-art="ball"]').forEach((el) => {
    const big = el.dataset.art === 'ball';
    const c = big
      ? paint(22, 16, () => {
          for (let i = 0; i < 3; i++) rect(2 + i, 5 + i * 3, 6 - i, 1, PAL.ink);
          drawBall(14, 8, 6);
        })
      : paint(9, 9, () => drawBall(4, 4, 4));
    el.replaceChildren(c);
  });
  // The multiplayer card: two players.
  document.querySelectorAll('[data-art="people"]').forEach((el) => {
    el.replaceChildren(paint(22, 16, () => {
      icon('people', 5, 2, PAL.cream);
      drawBall(17, 12, 3);
    }));
  });
  // The four bricks, drawn as on the court.
  document.querySelectorAll('[data-brick]').forEach((el) => {
    const type = el.dataset.brick;
    el.replaceChildren();
    const h = type === 'S' ? 7 : 12;
    const c = paint(26, 20, () => {
      drawShadow(13, 18, 12, 2, 0.35);
      drawBlock(1, 24, 17, 2, 23, 12, h, h, type, 4242);
    });
    el.replaceWith(Object.assign(c, { ariaHidden: 'true' }));
  });
  // Theme pictures: the game's own theme-picker previews.
  document.querySelectorAll('canvas[data-theme]').forEach((el) => {
    const id = el.dataset.theme;
    const t = getCourtTheme('black' in el.dataset ? 3 : 1, id);
    const src = paint(96, 60, () => drawThemePreview(t, 0, 0, 96, 60));
    el.width = 96;
    el.height = 60;
    el.getContext('2d').drawImage(src, 0, 0);
  });
  // The final banner: a wide court in the country of the day.
  const fin = document.getElementById('final-scene');
  if (fin) {
    const t = getCourtTheme(1, COUNTRIES[(country + 2) % COUNTRIES.length].id);
    const src = paint(200, 90, () => drawThemePreview(t, 0, 0, 200, 90));
    fin.width = 200;
    fin.height = 90;
    fin.getContext('2d').drawImage(src, 0, 0);
  }
}

/* ---------------------------------------------------------------- pixel serif headings */

const SERIF_SIZE = 20;
const SERIF_SP = 2;

function wrapSerif(line, maxW) {
  const out = [];
  let cur = '';
  for (const word of line.split(' ')) {
    const next = cur ? cur + ' ' + word : word;
    if (cur && serifW(next, SERIF_SIZE, SERIF_SP) > maxW) {
      out.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

function renderSerif(el) {
  const avail = el.clientWidth || el.parentElement.clientWidth;
  const scale = avail >= 560 ? 3 : 2;
  const maxW = Math.floor(avail / scale) - 4;
  const shadow = el.dataset.shadow || PAL.ink;
  const lines = [];
  el.dataset.lines.split('|').forEach((src, i) => wrapSerif(src, maxW).forEach((l) => lines.push({ text: l, color: el.dataset.color || (i ? PAL.yellow : PAL.cream) })));
  const lh = SERIF_SIZE + 6;
  const w = Math.max(...lines.map((l) => serifW(l.text, SERIF_SIZE, SERIF_SP))) + 4;
  const h = lines.length * lh + 4;
  const c = paint(w, h, () => {
    lines.forEach((l, i) => serif(l.text, w / 2, 2 + i * lh + 2, SERIF_SIZE, l.color, { align: 'center', sp: SERIF_SP, shadow }));
  });
  c.style.width = w * scale + 'px';
  c.style.height = h * scale + 'px';
  c.setAttribute('aria-hidden', 'true');
  if (!el.dataset.label) el.dataset.label = el.textContent.trim();
  const label = Object.assign(document.createElement('span'), { className: 'sr-only', textContent: el.dataset.label });
  el.replaceChildren(label, c);
}

function renderHeadings() {
  document.querySelectorAll('.px-serif').forEach(renderSerif);
}

/* ---------------------------------------------------------------- live leaderboard */

const list = document.getElementById('lb-list');
const msg = document.getElementById('lb-msg');
const timeEl = document.getElementById('lb-time');
const refreshBtn = document.getElementById('lb-refresh');
let loadedAt = 0;

function skeleton() {
  list.hidden = false;
  msg.hidden = true;
  list.replaceChildren(...Array.from({ length: 5 }, () => Object.assign(document.createElement('li'), { className: 'row skel' })));
}

function showMessage(text, retry) {
  list.hidden = true;
  msg.hidden = false;
  msg.replaceChildren(Object.assign(document.createElement('p'), { textContent: text }));
  if (retry) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-dark btn-sm', textContent: 'TRY AGAIN' });
    b.addEventListener('click', loadBoard);
    msg.append(b);
  }
}

function render(rows) {
  if (!rows.length) return showMessage('NO SCORES YET. BE THE FIRST ON THE BOARD!', false);
  list.hidden = false;
  msg.hidden = true;
  list.replaceChildren(
    ...rows.map((r, i) => {
      const li = document.createElement('li');
      li.className = 'row' + (i < 3 ? ` top r${i + 1}` : '');
      const cell = (cls, text) => Object.assign(document.createElement('span'), { className: cls, textContent: text });
      li.append(cell('rank', String(i + 1)), cell('name', r.name), cell('court', 'COURT ' + r.court), cell('score', String(r.score)));
      return li;
    }),
  );
}

function ago() {
  if (!loadedAt) return;
  const s = Math.round((Date.now() - loadedAt) / 1000);
  timeEl.textContent = s < 10 ? 'JUST NOW' : s < 60 ? `${s}S AGO` : `${Math.floor(s / 60)}M AGO`;
}

async function loadBoard() {
  if (!onlineEnabled()) return showMessage('THE ONLINE BOARD IS OFF IN THIS COPY OF THE GAME.', false);
  skeleton();
  refreshBtn.disabled = true;
  const res = await fetchTopScores(10);
  refreshBtn.disabled = false;
  if (!res.ok) {
    timeEl.textContent = '…';
    return showMessage("COULDN'T REACH THE BOARD RIGHT NOW.", true);
  }
  loadedAt = Date.now();
  ago();
  render(res.rows);
}

refreshBtn.addEventListener('click', loadBoard);
setInterval(ago, 5000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - loadedAt > 60000) loadBoard();
});

/* ---------------------------------------------------------------- motion */

function reveal() {
  if (reduced || !('IntersectionObserver' in window)) return;
  const els = document.querySelectorAll('.section .panel, .section .px-serif');
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
    { rootMargin: '0px 0px -6% 0px' },
  );
  els.forEach((el) => { el.classList.add('reveal'); io.observe(el); });
}

// The match card: a demo match, played live. Two players each get their own
// court with the same start (same bricks, same serve), like a real match:
// a synced countdown, scores and lives, tools, cleared courts, a feed of what
// happened, and a winner. Then a rematch. Drawn with the game's painters.
function versus() {
  const card = document.querySelector('.versus');
  if (!card) return;
  const sides = [...card.querySelectorAll('.vs-side')];
  const bar = card.querySelector('.vs-bar span');
  const feed = document.getElementById('vs-feed');
  const clockEl = document.getElementById('vs-clock');
  const CW = 100, CH = 84;
  const COLS = 7, ROWS = 4, BW = 12, BH = 5, GAP = 1;
  const BX = Math.round((CW - (COLS * (BW + GAP) - GAP)) / 2), BY = 9;
  const PY = CH - 8;
  const MATCH = 60; // seconds on the match clock
  const LAYOUTS = ['SHHLLHHS', 'TLTTTTLT', 'HTLHHLTH', 'TTLTTLTT', 'LHTSSTHL', 'TLHTTHLT'];
  const PTS = { T: 10, L: 15, H: 30, S: 50 };
  const HP = { T: 1, L: 1, H: 2, S: 3 };
  const court = look.courtPalette;

  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const players = [
    { name: 'YASHISH', skill: 0.95, el: sides[0] },
    { name: 'RIVAL', skill: 0.93, el: sides[1] },
  ];
  players.forEach((p, i) => {
    p.who = i ? 'rival' : 'yashish';
    p.face = p.el.querySelector('.avatar');
    p.faceCv = Object.assign(document.createElement('canvas'), { width: 13, height: 15 });
    p.face.replaceChildren(p.faceCv);
    p.ctx = p.el.querySelector('canvas.vs-court').getContext('2d');
    p.scoreEl = p.el.querySelector('.vs-score');
    p.heartsEl = p.el.querySelector('.hearts');
    p.courtEl = p.el.querySelector('.vs-court-n');
  });

  let phase = 'count'; // count -> play -> over
  let phaseT = 0;
  let clock = MATCH;
  let shown = {};

  function bricksFor(n) {
    const out = [];
    for (let r = 0; r < ROWS; r++) {
      const row = LAYOUTS[(n + r) % LAYOUTS.length];
      for (let c = 0; c < COLS; c++) {
        const k = row[c % row.length];
        out.push({ x: BX + c * (BW + GAP), y: BY + r * (BH + GAP), k, hp: HP[k], flash: 0 });
      }
    }
    return out;
  }

  function serve(p, x) {
    const sp = 1.05 + p.court * 0.07;
    p.balls = [{ x, y: PY - 4, vx: sp * 0.55, vy: -sp }];
  }

  function reset() {
    seed = 20261130 + Math.floor(Math.random() * 1000);
    phase = 'count';
    phaseT = 0;
    clock = MATCH;
    feed.replaceChildren();
    players.forEach((p) => {
      Object.assign(p, { mood: 'normal', moodT: 0, score: 0, lives: 3, court: 1, combo: 0, out: false, px: CW / 2, wide: 0, smash: 0, shield: false, drops: [], sparks: [], banner: null, bannerT: 0, result: null });
      p.bricks = bricksFor(1);
      serve(p, CW / 2);
    });
    shown = {};
  }

  function say(text, who) {
    const li = document.createElement('li');
    if (who != null) li.append(Object.assign(document.createElement('b'), { className: 'p' + who, textContent: players[who].name + ' ' }));
    li.append(text);
    feed.prepend(li);
    while (feed.children.length > 3) feed.lastChild.remove();
  }

  function bannerOn(p, text) {
    p.banner = text;
    p.bannerT = 1.4;
  }

  // The player's face reacts: happy on a combo, a tool or a cleared court,
  // sad on a lost ball, wide-eyed on a Smash. It hops when happy.
  function feel(p, mood, secs = 1.2) {
    p.mood = mood;
    p.moodT = secs;
  }

  function drawFace(p) {
    const mood = p.out ? 'sad' : p.result === 'WINS!' ? 'happy' : p.moodT > 0 ? p.mood : 'normal';
    const hop = mood === 'happy' && Math.floor(performance.now() / 160) % 2 ? 1 : 0;
    const key = mood + hop;
    if (p.faceKey === key) return;
    p.faceKey = key;
    const c = p.faceCv.getContext('2d');
    c.clearRect(0, 0, 13, 15);
    setTarget(c);
    try {
      drawBust(p.who, 0, 2 - hop, mood);
    } finally {
      setTarget(null);
    }
  }

  function step(p, i) {
    if (p.out) return;
    p.wide = Math.max(0, p.wide - 1 / 60);
    p.smash = Math.max(0, p.smash - 1 / 60);
    p.bannerT = Math.max(0, p.bannerT - 1 / 60);
    p.moodT = Math.max(0, (p.moodT || 0) - 1 / 60);
    const hw = p.wide > 0 ? 13 : 8;
    // The racket chases the lowest ball coming down; now and then it misjudges.
    const target = p.balls.filter((b) => b.vy > 0).sort((a, b) => b.y - a.y)[0] || p.balls[0];
    // Each time a ball starts down, decide once whether this return is missed.
    for (const b of p.balls) {
      if (b.vy < 0) b.rolled = false;
      else if (!b.rolled) { b.rolled = true; b.miss = rnd() < (1 - p.skill) * 1.4; }
    }
    const late = target && target.miss && target.y > PY - 26;
    const aim = target ? target.x + (late ? (target.x < CW / 2 ? 24 : -24) : 0) : CW / 2;
    p.px += clamp(aim - p.px, -1.9, 1.9);
    p.px = clamp(p.px, hw + 2, CW - hw - 2);

    for (const b of p.balls) {
      b.x += b.vx;
      b.y += b.vy;
      if (b.x < 3 || b.x > CW - 3) { b.vx *= -1; b.x = clamp(b.x, 3, CW - 3); }
      if (b.y < 3) b.vy = Math.abs(b.vy);
      if (b.vy > 0 && b.y >= PY - 2 && b.y <= PY + 2 && Math.abs(b.x - p.px) <= hw + 1) {
        const off = (b.x - p.px) / hw;
        const sp = Math.min(2.2, Math.hypot(b.vx, b.vy) * 1.03);
        b.vx = Math.sin(off * 1.05) * sp;
        b.vy = -Math.cos(off * 1.05) * sp;
        if (Math.abs(b.vx) < 0.3) b.vx = b.vx < 0 ? -0.35 : 0.35;
        if (p.combo >= 3) { say(`COMBO ×${Math.min(3, 1 + Math.floor(p.combo / 3))}!`, i); feel(p, 'happy'); }
        p.combo = 0;
      }
      for (const k of p.bricks) {
        if (k.hp <= 0 || b.x < k.x - 1 || b.x > k.x + BW + 1 || b.y < k.y - 1 || b.y > k.y + BH + 1) continue;
        if (!p.smash) {
          if (Math.abs(b.y - (k.y + BH / 2)) * BW > Math.abs(b.x - (k.x + BW / 2)) * BH) b.vy *= -1;
          else b.vx *= -1;
        }
        k.hp = p.smash ? 0 : k.hp - 1;
        k.flash = 6;
        if (k.hp <= 0) {
          p.combo++;
          p.score += PTS[k.k] * Math.min(3, 1 + Math.floor(p.combo / 3));
          for (let n = 0; n < 5; n++) p.sparks.push({ x: b.x, y: b.y, vx: (rnd() - 0.5) * 2, vy: (rnd() - 0.8) * 1.6, t: 20, c: MAT[k.k].hi });
          if (rnd() < 0.09) p.drops.push({ x: k.x + BW / 2, y: k.y + BH, kind: ['multiball', 'expand', 'smash', 'shield'][Math.floor(rnd() * 4)] });
        }
        break;
      }
    }
    // Tools fall; catch them with the racket.
    p.drops = p.drops.filter((d) => {
      d.y += 0.45;
      if (d.y >= PY - 3 && d.y <= PY + 2 && Math.abs(d.x - p.px) <= hw + 3) {
        if (d.kind === 'multiball') {
          const b = p.balls[0];
          if (b) p.balls.push({ ...b, vx: -b.vx }, { ...b, vx: b.vx * 0.4, vy: -Math.abs(b.vy) });
          say('CAUGHT MULTIBALL!', i);
        } else if (d.kind === 'expand') { p.wide = 8; say('CAUGHT EXPAND', i); }
        else if (d.kind === 'smash') { p.smash = 5; say('SMASH! THROUGH EVERYTHING', i); }
        else { p.shield = true; say('CAUGHT A SHIELD', i); }
        bannerOn(p, d.kind.toUpperCase());
        feel(p, d.kind === 'smash' ? 'wow' : 'happy');
        return false;
      }
      return d.y < CH + 4;
    });
    // Lost balls.
    const before = p.balls.length;
    p.balls = p.balls.filter((b) => {
      if (b.y < CH + 3) return true;
      if (p.shield) { p.shield = false; b.vy = -Math.abs(b.vy); b.y = CH - 2; say('SAVED BY THE SHIELD', i); return true; }
      return false;
    });
    if (before && !p.balls.length) {
      p.lives--;
      p.combo = 0;
      if (p.lives <= 0) {
        p.out = true;
        say('IS OUT OF LIVES', i);
        bannerOn(p, 'OUT!');
      } else {
        say('LOST A BALL', i);
        bannerOn(p, 'OOPS!');
        feel(p, 'sad', 1.6);
        serve(p, p.px);
      }
    }
    // A cleared court: on to the next one, a little faster.
    if (p.bricks.every((k) => k.hp <= 0)) {
      p.score += 100 * p.lives;
      say(`CLEARED COURT ${p.court}!`, i);
      p.court++;
      p.bricks = bricksFor(p.court);
      p.drops = [];
      bannerOn(p, 'COURT ' + p.court);
      feel(p, 'happy', 1.6);
      serve(p, p.px);
    }
    p.sparks = p.sparks.filter((s) => { s.x += s.vx; s.y += s.vy; s.vy += 0.06; return --s.t > 0; });
  }

  function draw(p, i, overlay) {
    setTarget(p.ctx);
    try {
      for (let y = 0; y < CH; y++) rect(0, y, CW, 1, Math.floor(y / 6) % 2 ? court.alt : court.court);
      rect(1, 0, 1, CH, court.lines);
      rect(CW - 2, 0, 1, CH, court.lines);
      rect(1, 0, CW - 2, 1, court.lines);
      rect(Math.floor(CW / 2), 44, 1, CH - 44, court.lines);
      rect(10, 44, CW - 20, 1, court.lines);
      for (const k of p.bricks) {
        if (k.hp <= 0) continue;
        const m = MAT[k.k];
        rect(k.x, k.y, BW, BH, k.flash-- > 0 ? '#ffffff' : m.top);
        rect(k.x, k.y, BW, 1, m.hi);
        rect(k.x, k.y + BH - 1, BW, 1, m.front);
        if (k.hp < HP[k.k]) rect(k.x + 4, k.y + 2, 3, 1, m.lo);
      }
      for (const d of p.drops) {
        rect(Math.round(d.x) - 4, Math.round(d.y) - 3, 9, 7, PAL.ink);
        rect(Math.round(d.x) - 3, Math.round(d.y) - 2, 7, 5, PAL.yellow);
      }
      for (const s of p.sparks) rect(Math.round(s.x), Math.round(s.y), 1, 1, s.c);
      if (p.shield) rect(3, CH - 3, CW - 6, 1, '#bfe8ff');
      const hw = p.wide > 0 ? 13 : 8;
      const px = Math.round(p.px);
      rect(px - hw, PY, hw * 2, 3, '#0d0f12');
      rect(px - hw + 1, PY, hw * 2 - 2, 1, '#4a505b');
      rect(px - hw + 1, PY + 2, hw * 2 - 2, 1, p.wide > 0 ? PAL.yellowHi : PAL.yellow);
      if (!p.out) for (const b of p.balls) drawBall(b.x, b.y, 2, p.smash > 0);
      // Big words over the court: the countdown, a moment, the result.
      const big = overlay || (p.bannerT > 0 ? p.banner : null);
      if (big) {
        if (overlay || p.out) {
          ctx.globalAlpha = 0.55;
          rect(0, 0, CW, CH, PAL.ink);
          ctx.globalAlpha = 1;
        }
        if (/^\d$/.test(big) || big === 'GO!') serif(big, CW / 2, 30, 26, PAL.cream, { align: 'center', shadow: '#7a2420' });
        else text(big, CW / 2, 38, big === 'WINS!' ? PAL.yellow : PAL.white, { align: 'center', shadow: PAL.ink });
      }
    } finally {
      setTarget(null);
    }
  }

  function updateDom() {
    players.forEach((p) => {
      drawFace(p);
      if (shown['s' + p.name] !== p.score) { p.scoreEl.textContent = p.score; shown['s' + p.name] = p.score; }
      const hearts = '♥'.repeat(Math.max(0, p.lives)) + '<span class="lost">' + '♥'.repeat(3 - Math.max(0, p.lives)) + '</span>';
      if (shown['h' + p.name] !== hearts) { p.heartsEl.innerHTML = hearts; shown['h' + p.name] = hearts; }
      const c = 'COURT ' + p.court;
      if (shown['c' + p.name] !== c) { p.courtEl.textContent = c; shown['c' + p.name] = c; }
    });
    const [a, b] = players.map((p) => p.score);
    bar.style.setProperty('--w', (a + b ? (a / (a + b)) * 100 : 50).toFixed(1) + '%');
    const s = Math.ceil(clock);
    const t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (clockEl.textContent !== t) clockEl.textContent = t;
  }

  function tick(dt) {
    phaseT += dt;
    if (phase === 'count') {
      const n = 3 - Math.floor(phaseT / 0.7);
      const label = n > 0 ? String(n) : 'GO!';
      if (phaseT > 2.8) { phase = 'play'; phaseT = 0; say('THE SERVER STARTED THE MATCH'); }
      players.forEach((p, i) => draw(p, i, label));
    } else if (phase === 'play') {
      clock = Math.max(0, clock - dt);
      const steps = Math.round(dt * 60);
      for (let k = 0; k < steps; k++) players.forEach(step);
      if (clock <= 0 || players.every((p) => p.out)) {
        phase = 'over';
        phaseT = 0;
        const w = players[0].score === players[1].score ? -1 : players[0].score > players[1].score ? 0 : 1;
        players.forEach((p, i) => (p.result = w === -1 ? 'DRAW' : w === i ? 'WINS!' : 'GOOD GAME'));
        say(w === -1 ? 'A DRAW! REMATCH?' : 'WINS THE MATCH! REMATCH?', w === -1 ? null : w);
      }
      players.forEach((p, i) => draw(p, i, null));
    } else {
      players.forEach((p, i) => draw(p, i, p.result));
      if (phaseT > 3.5) reset();
    }
    updateDom();
  }

  reset();
  if (reduced) {
    // A still frame from the middle of a match.
    phase = 'play';
    for (let k = 0; k < 60 * 14; k++) players.forEach(step);
    players.forEach((p, i) => draw(p, i, null));
    updateDom();
    return;
  }
  let on = false;
  let last = 0;
  function loop(now) {
    if (!on) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    tick(dt);
    requestAnimationFrame(loop);
  }
  new IntersectionObserver(([e]) => {
    const was = on;
    on = e.isIntersecting;
    if (on && !was) { last = 0; requestAnimationFrame(loop); }
  }).observe(card);
}

/* ---------------------------------------------------------------- creator stage */

// The creator on a court of the day's country, keeping a ball up on the
// racket, under fireflies; a sparkle and a grin at the top of each bounce.
function creatorStage() {
  const cv = document.getElementById('creator-stage');
  if (!cv) return;
  const SW = cv.width, SH = cv.height;
  const t1 = getCourtTheme(1, look.countryId);
  const bg = paint(SW, SH, () => drawThemePreview(t1, 0, 0, SW, SH));
  const g = cv.getContext('2d');
  const flies = Array.from({ length: 9 }, (_, i) => ({ x: (i * 37) % SW, y: 8 + ((i * 23) % 40), p: i * 1.7 }));
  function draw(t) {
    g.drawImage(bg, 0, 0);
    setTarget(g);
    try {
      for (const f of flies) {
        const on = Math.sin(t * 2 + f.p) > 0.2;
        if (on) rect(Math.round(f.x + Math.sin(t * 0.7 + f.p) * 4), Math.round(f.y + Math.cos(t * 0.9 + f.p) * 3), 1, 1, '#f6ffa6');
      }
      const x = Math.round(SW / 2 - 9);
      const y = SH - 28;
      drawShadow(SW / 2, SH - 7, 10, 2, 0.4);
      const top = Math.abs(Math.sin(t * 3.2)) > 0.92;
      const ball = drawCreator(x, y, t, top ? 'happy' : 'normal');
      drawShadow(ball.bx, SH - 6, 2 + Math.round((1 - ball.up) * 2), 1, 0.3);
      drawBall(ball.bx, ball.by, 2);
      if (top) [[-4, -3], [4, -2], [0, -5]].forEach(([dx, dy]) => rect(ball.bx + dx, ball.by + dy, 1, 1, '#ffffff'));
    } finally {
      setTarget(null);
    }
  }
  if (reduced) return draw(0.35);
  let on = false;
  const t0 = performance.now();
  const loop = (now) => {
    if (!on) return;
    draw((now - t0) / 1000);
    requestAnimationFrame(loop);
  };
  new IntersectionObserver(([e]) => {
    const was = on;
    on = e.isIntersecting;
    if (on && !was) requestAnimationFrame(loop);
  }).observe(cv);
  draw(0);
}

/* ---------------------------------------------------------------- start */

drawSprites();
// The serif is the game's (Georgia, pixelated); the 5x7 font is a web font,
// so lay out the hero again once it has loaded.
renderHeadings();
document.fonts.ready.then(() => { layoutHero(); renderHeadings(); });
let lastW = innerWidth;
addEventListener('resize', () => {
  layoutHero();
  if (innerWidth !== lastW) {
    lastW = innerWidth;
    renderHeadings();
  }
});
creatorStage();
loadBoard();
reveal();
versus();
