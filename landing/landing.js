// The Court: landing page. The pictures on this page are drawn by the game's
// own code: the hero is the game's landing scene (js/scene.js), the headings
// are its pixel serif and the icons, bricks and theme pictures are its
// sprites (js/gfx.js). The leaderboard is read with the game's own reader
// (js/remote.js), so it is the same board the game shows.

import { W, H, ctx, PAL, initCanvas, setSize, setTarget, makeLayer, rect, serif, serifW, icon, clamp, easeOut } from '../js/gfx.js';
import { P, setCam, buildLayers, drawScene, setTheme, drawThemePreview, drawBlock, drawBall, drawShadow } from '../js/scene.js';
import { COUNTRIES, getCourtTheme } from '../js/themes.js';
import { fetchTopScores } from '../js/remote.js';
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
  el.dataset.lines.split('|').forEach((src, i) => wrapSerif(src, maxW).forEach((l) => lines.push({ text: l, color: i ? PAL.yellow : PAL.cream })));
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

// The match card: scores tick up like a live match.
function versus() {
  const bar = document.querySelector('.vs-bar span');
  const scores = document.querySelectorAll('.vs-score');
  if (!bar || reduced) return;
  let a = 4820, b = 3510;
  setInterval(() => {
    a += [0, 10, 15, 30, 50][Math.floor(Math.random() * 5)];
    b += [0, 10, 15, 30, 50][Math.floor(Math.random() * 5)];
    scores[0].textContent = a;
    scores[1].textContent = b;
    bar.style.setProperty('--w', ((a / (a + b)) * 100).toFixed(1) + '%');
  }, 1400);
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
loadBoard();
reveal();
versus();
