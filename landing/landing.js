// The Court: landing page. A small animated court in the hero, the live
// online leaderboard (the game's own reader, js/remote.js, so it shows the
// same board as the game), and reveal-on-scroll.

import { fetchTopScores } from '../js/remote.js';
import { onlineEnabled } from '../js/config.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- Hero demo: a self-playing rally ---------------- */

function demo() {
  const cv = document.getElementById('demo');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const W = cv.width;
  const H = cv.height;
  const scoreEl = document.getElementById('demo-score');

  const TYPES = {
    T: { c: '#c8643c', hi: '#e08358', hp: 1, pts: 10 },
    L: { c: '#e6dcbc', hi: '#f6efd8', hp: 1, pts: 15 },
    H: { c: '#3f7a3a', hi: '#5c9a52', hp: 2, pts: 30 },
    S: { c: '#5b6672', hi: '#7c8894', hp: 3, pts: 50 },
  };
  const LAYOUT = ['SSHHHHHHSS', 'HTTLLLLTTH', 'TLLTTTTLLT', 'LTTHHHHTTL'];
  const BW = 26, BH = 9, GAP = 2;
  const ox = Math.round((W - (LAYOUT[0].length * (BW + GAP) - GAP)) / 2);
  const oy = 30;

  let bricks = [];
  let ball, paddle, score = 0, sparks = [], drops = [], wide = 0, t = 0;

  function reset() {
    bricks = [];
    LAYOUT.forEach((row, r) =>
      [...row].forEach((k, c) => bricks.push({ x: ox + c * (BW + GAP), y: oy + r * (BH + GAP), k, hp: TYPES[k].hp, hit: 0 })),
    );
    ball = { x: W / 2, y: H - 40, vx: 1.35, vy: -1.6, r: 2.5 };
    paddle = { x: W / 2, w: 42 };
  }
  reset();

  function spark(x, y, col) {
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 0.4 + Math.random() * 1.4;
      sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.4, life: 26 + Math.random() * 12, col });
    }
  }

  function step() {
    t++;
    const pw = paddle.w + (wide > 0 ? 22 : 0);
    if (wide > 0) wide--;
    // The racket chases where the ball will land, with a little lag.
    const target = ball.vy > 0 ? ball.x + ball.vx * ((H - 18 - ball.y) / ball.vy) * 0.35 : W / 2 + Math.sin(t / 50) * 40;
    paddle.x += (Math.max(pw / 2 + 6, Math.min(W - pw / 2 - 6, target)) - paddle.x) * 0.12;

    ball.x += ball.vx;
    ball.y += ball.vy;
    if (ball.x < 8 + ball.r || ball.x > W - 8 - ball.r) { ball.vx *= -1; ball.x = Math.max(8 + ball.r, Math.min(W - 8 - ball.r, ball.x)); }
    if (ball.y < 22 + ball.r) { ball.vy = Math.abs(ball.vy); }
    const py = H - 16;
    if (ball.vy > 0 && ball.y + ball.r >= py && ball.y < py + 4 && Math.abs(ball.x - paddle.x) <= pw / 2 + 2) {
      const off = (ball.x - paddle.x) / (pw / 2);
      const sp = Math.min(2.6, Math.hypot(ball.vx, ball.vy) * 1.02);
      const a = off * 1.0;
      ball.vx = Math.sin(a) * sp;
      ball.vy = -Math.cos(a) * sp;
      if (Math.abs(ball.vx) < 0.4) ball.vx = ball.vx < 0 ? -0.5 : 0.5;
    }
    if (ball.y > H + 10) { ball.x = paddle.x; ball.y = py - 8; ball.vx = 1.2; ball.vy = -1.6; }

    for (const b of bricks) {
      if (b.hp <= 0) continue;
      if (ball.x + ball.r > b.x && ball.x - ball.r < b.x + BW && ball.y + ball.r > b.y && ball.y - ball.r < b.y + BH) {
        const ix = Math.min(ball.x + ball.r - b.x, b.x + BW - (ball.x - ball.r));
        const iy = Math.min(ball.y + ball.r - b.y, b.y + BH - (ball.y - ball.r));
        if (ix < iy) ball.vx *= -1; else ball.vy *= -1;
        b.hp--;
        b.hit = 8;
        const ty = TYPES[b.k];
        spark(ball.x, ball.y, ty.hi);
        if (b.hp <= 0) {
          score += ty.pts;
          if (Math.random() < 0.14) drops.push({ x: b.x + BW / 2, y: b.y + BH, vy: 0.55 });
        }
        break;
      }
    }

    drops = drops.filter((d) => {
      d.y += d.vy;
      if (d.y > py - 3 && d.y < py + 4 && Math.abs(d.x - paddle.x) < pw / 2 + 3) { wide = 360; spark(d.x, py, '#f5e663'); return false; }
      return d.y < H + 6;
    });
    sparks = sparks.filter((s) => { s.x += s.vx; s.y += s.vy; s.vy += 0.05; return --s.life > 0; });
    if (bricks.every((b) => b.hp <= 0)) { score += 300; reset(); }
    if (scoreEl) scoreEl.textContent = 'SCORE ' + String(score).padStart(4, '0');
  }

  function draw() {
    // Sky band behind the back wall (dusk)
    const g = ctx.createLinearGradient(0, 0, 0, 24);
    g.addColorStop(0, '#24204d');
    g.addColorStop(1, '#a8407a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 24);
    ctx.fillStyle = '#1d2b3a';
    for (let x = 0; x < W; x += 16) ctx.fillRect(x, 14 + ((x * 7) % 5), 16, 10);
    // Court stripes
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? '#3e7455' : '#315e45';
      ctx.fillRect(i * (W / 10), 22, W / 10 + 1, H - 22);
    }
    // Lines
    ctx.fillStyle = '#e9e8c6';
    ctx.fillRect(6, 22, 2, H - 22);
    ctx.fillRect(W - 8, 22, 2, H - 22);
    ctx.fillRect(6, 22, W - 12, 2);
    ctx.fillRect(W / 2 - 1, 100, 2, H - 100);
    ctx.fillRect(30, 100, W - 60, 2);
    ctx.globalAlpha = 0.5;
    ctx.fillRect(30, 100, 2, H - 100);
    ctx.fillRect(W - 32, 100, 2, H - 100);
    ctx.globalAlpha = 1;

    // Bricks
    for (const b of bricks) {
      if (b.hp <= 0) continue;
      const ty = TYPES[b.k];
      ctx.fillStyle = b.hit-- > 0 ? '#ffffff' : ty.c;
      ctx.fillRect(b.x, b.y, BW, BH);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(b.x, b.y, BW, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(b.x, b.y + BH - 2, BW, 2);
      if (b.hp < ty.hp) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(b.x + 8, b.y + 3, 1, 4);
        ctx.fillRect(b.x + 9, b.y + 5, 4, 1);
      }
    }

    // Tool drops
    for (const d of drops) {
      ctx.fillStyle = '#f5e663';
      ctx.fillRect(Math.round(d.x) - 5, Math.round(d.y) - 3, 10, 6);
      ctx.fillStyle = '#16241a';
      ctx.fillRect(Math.round(d.x) - 3, Math.round(d.y) - 1, 6, 2);
    }

    // Sparks
    for (const s of sparks) {
      ctx.globalAlpha = Math.min(1, s.life / 20);
      ctx.fillStyle = s.col;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 2);
    }
    ctx.globalAlpha = 1;

    // Racket
    const pw = paddle.w + (wide > 0 ? 22 : 0);
    const px = Math.round(paddle.x - pw / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(px + 2, H - 12, pw, 4);
    ctx.fillStyle = wide > 0 ? '#f5e663' : '#efe6c8';
    ctx.fillRect(px, H - 16, pw, 4);
    ctx.fillStyle = '#c8643c';
    ctx.fillRect(px, H - 16, 4, 4);
    ctx.fillRect(px + pw - 4, H - 16, 4, 4);

    // Ball with shadow and glow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.arc(ball.x + 2, ball.y + 3, ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(216,240,74,0.25)';
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r + 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8f04a';
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
  }

  let running = true;
  let last = 0;
  // Only animate while the hero is on screen.
  new IntersectionObserver(([e]) => { running = e.isIntersecting; if (running) requestAnimationFrame(loop); }).observe(cv);

  function loop(now) {
    if (!running) return;
    // A fixed 60 steps a second, whatever the display's refresh rate.
    const n = last ? Math.min(4, Math.round((now - last) / 16.67)) : 1;
    last = now;
    for (let i = 0; i < n; i++) step();
    draw();
    if (!reduced) requestAnimationFrame(loop);
  }
  if (reduced) { for (let i = 0; i < 600; i++) step(); draw(); running = false; }
  else requestAnimationFrame(loop);
}

/* ---------------- Live leaderboard ---------------- */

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
  msg.replaceChildren(document.createTextNode(text));
  if (retry) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-ghost btn-sm', textContent: 'Try again' });
    b.addEventListener('click', loadBoard);
    msg.append(document.createElement('br'), b);
  }
}

function render(rows) {
  if (!rows.length) return showMessage('No scores yet. Be the first on the board!', false);
  list.hidden = false;
  msg.hidden = true;
  list.replaceChildren(
    ...rows.map((r, i) => {
      const li = document.createElement('li');
      li.className = 'row' + (i < 3 ? ` top r${i + 1}` : '');
      const cell = (cls, text) => Object.assign(document.createElement('span'), { className: cls, textContent: text });
      li.append(cell('rank', String(i + 1)), cell('name', r.name), cell('court', 'Court ' + r.court), cell('score', r.score.toLocaleString()));
      return li;
    }),
  );
}

function ago() {
  if (!loadedAt) return;
  const s = Math.round((Date.now() - loadedAt) / 1000);
  timeEl.textContent = s < 10 ? 'just now' : s < 60 ? `${s}s ago` : `${Math.floor(s / 60)}m ago`;
}

async function loadBoard() {
  if (!onlineEnabled()) return showMessage('The online leaderboard is off in this copy of the game.', false);
  skeleton();
  refreshBtn.disabled = true;
  const res = await fetchTopScores(10);
  refreshBtn.disabled = false;
  if (!res.ok) {
    timeEl.textContent = '…';
    return showMessage("Couldn't reach the leaderboard right now.", true);
  }
  loadedAt = Date.now();
  ago();
  render(res.rows);
}

refreshBtn.addEventListener('click', loadBoard);
setInterval(ago, 5000);
// Refresh when the page comes back into view after a while.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - loadedAt > 60000) loadBoard();
});

/* ---------------- Reveal on scroll, hero tilt ---------------- */

function reveal() {
  const els = document.querySelectorAll('.hl, .step, .brick-card, .power, .theme, .black-court, .versus, .board, .creator, .faq details, .section-head, .split > div:first-child');
  if (reduced || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
    { rootMargin: '0px 0px -8% 0px' },
  );
  els.forEach((el, i) => {
    el.classList.add('reveal');
    el.style.transitionDelay = (i % 3) * 70 + 'ms';
    io.observe(el);
  });

  const device = document.querySelector('.device');
  const flat = () => device.classList.toggle('flat', scrollY > 60);
  addEventListener('scroll', flat, { passive: true });
  flat();
}

/* Multiplayer card: the bar sways like a live match. */
function versus() {
  const bar = document.querySelector('.vs-bar span');
  const scores = document.querySelectorAll('.vs-score');
  if (!bar || reduced) return;
  let a = 4820, b = 3510;
  setInterval(() => {
    a += [0, 10, 15, 30, 50][Math.floor(Math.random() * 5)];
    b += [0, 10, 15, 30, 50][Math.floor(Math.random() * 5)];
    scores[0].textContent = a.toLocaleString();
    scores[1].textContent = b.toLocaleString();
    bar.style.setProperty('--w', ((a / (a + b)) * 100).toFixed(1) + '%');
  }, 1400);
}

demo();
loadBoard();
reveal();
versus();
