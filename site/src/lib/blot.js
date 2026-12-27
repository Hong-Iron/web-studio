/**
 * 잉크 얼룩. 마우스에 밀리고, 끌리고, 누르면 튑니다.
 * 설정: k 종류(ink 잉크 | wash 물에 번진 잉크 | ring 컵 자국 | spray 흩뿌림 | image 내 그림), c 색, s 모양 번호,
 *       r 거칠기, n 튄 방울 수, m 혼자 움직이는 정도, a 반응(push | pull | none), d 끌 수 있음, h 제자리로 돌아오기, p 누르면 튀기, e 눈
 */
import { rand, outline, dropsOf, EYES } from './shape.js';
const N = 56, TAU = Math.PI * 2;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const live = new Set();
const mouse = { x: -1e4, y: -1e4, vx: 0, vy: 0, fine: true };
let held = null, raf = 0, last = 0;

const curve = (c, pts) => {
  c.beginPath();
  const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.moveTo(...mid(pts[n - 1], pts[0]));
  for (let i = 0; i < n; i++) c.quadraticCurveTo(...pts[i], ...mid(pts[i], pts[(i + 1) % n]));
  c.closePath();
};

class Blot {
  constructor(el) {
    let o = {};
    try { o = JSON.parse(el.dataset.blot); } catch {}
    Object.assign(this, { el, o: { k: 'ink', c: 'var(--ink)', s: 1, r: 45, n: 6, m: 30, a: 'push', d: true, h: true, p: true, ...o } });
    // v가 켜져 있으면 열 때마다 다른 모양이 됩니다. 편집 중에는 고른 모양을 그대로 보여 줍니다.
    if (this.o.v && !document.documentElement.classList.contains('editing')) this.o.s = 1 + Math.floor(Math.random() * 9999);
    this.base = outline(this.o.s, this.o.r);
    this.off = new Float32Array(N); this.vel = new Float32Array(N);
    this.x = this.y = this.vx = this.vy = this.rx = this.ry = this.ux = 0; this.uy = -1; this.born = 1; this.hot = 30;
    const r = rand(this.o.s + 78);
    this.drops = dropsOf(this.o.s, this.o.n, this.base);
    this.dust = this.o.k === 'spray' ? Array.from({ length: 700 }, () => { const a = r() * TAU, d = Math.abs(r() + r() + r() - 1.5) * 1.15; return [Math.cos(a) * d * 1.2, Math.sin(a) * d * 1.2, 0.004 + r() ** 4 * 0.03]; }) : null;
    this.bits = [];
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.canvas.width = this.canvas.height = 0;
    el.replaceChildren(this.canvas); el.blot = this;
    if (this.o.src) { this.img = new Image(); this.img.onload = () => { this.hot = 2; this.paint(); kick(); }; this.img.src = this.o.src; }
    this.fit();
    new ResizeObserver(() => { this.fit(); this.paint(); }).observe(el);
    this.io = new IntersectionObserver((l) => { this.seen = l.at(-1).isIntersecting; if (this.seen) kick(); }, { rootMargin: '20%' });
    this.io.observe(el);
    this.paint();
  }
  fit() {
    this.w = this.el.clientWidth;
    const px = this.w * 2, q = Math.min(devicePixelRatio || 1, 2, 1500 / Math.max(1, px));
    this.canvas.width = this.canvas.height = Math.round(px * q);
    this.q = q; this.R = this.w * 0.36;
    this.color = getComputedStyle(this.el).color;
  }
  refresh() { this.fit(); this.paper = ''; this.paint(); }
  center() { const b = this.el.getBoundingClientRect(); return [b.left + b.width / 2 + this.x, b.top + b.height / 2 + this.y]; }
  hits(px, py, slack = 1) {
    const [cx, cy] = this.center(), dx = px - cx, dy = py - cy, i = Math.round(((Math.atan2(dy, dx) + TAU) / TAU) * N) % N, d = Math.hypot(dx, dy) / this.R;
    return this.o.k === 'ring' ? d < this.base[i] * slack && d > 0.6 : d < (this.o.k === 'image' ? 1.1 : this.base[i]) * slack;
  }
  splash(px, py, power = 1) {
    const [cx, cy] = this.center(), hit = Math.atan2(py - cy, px - cx);
    for (let i = 0; i < N; i++) this.vel[i] += (Math.random() * 0.09 + 0.05 * Math.cos((i / N) * TAU - hit)) * power;
    for (let i = 0; i < 16 * power; i++) { const a = Math.random() * TAU, v = 0.03 + Math.random() ** 2 * 0.11; this.bits.push({ x: (px - cx) / this.R, y: (py - cy) / this.R, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 0.02 + Math.random() ** 2 * 0.07, t: 1 }); }
    this.hot = 60; kick();
  }
  step(t) {
    const { o, off, vel, base, R } = this, [cx, cy] = this.center(), lx = (mouse.x - cx) / R, ly = (mouse.y - cy) / R, near = Math.hypot(lx, ly);
    let stir = 0;
    if (held?.b === this) {
      const k = 0.2;
      this.vx = this.vx * 0.62 + (mouse.x - held.x - this.x) * k; this.vy = this.vy * 0.62 + (mouse.y - held.y - this.y) * k;
      this.rx = this.x; this.ry = this.y;
    } else {
      // 비켜날 자리는 쉬는 자리와 커서만 보고 정합니다. 그래야 밀려난 뒤 한곳에 멈춥니다.
      if (o.h) { this.rx *= 0.97; this.ry *= 0.97; }
      let gx = this.rx, gy = this.ry;
      if (mouse.fine && o.a !== 'none') {
        const hx = lx + (this.x - this.rx) / R, hy = ly + (this.y - this.ry) / R, d = Math.hypot(hx, hy);
        if (d < 1.9) {
          if (d > 0.12) { this.ux = hx / d; this.uy = hy / d; }
          const f = (1 - d / 1.9) * R * (o.a === 'pull' ? 0.4 : -0.45);
          gx += this.ux * f; gy += this.uy * f;
          if (!o.h) { this.rx += this.ux * f * 0.02; this.ry += this.uy * f * 0.02; }
        }
      }
      this.vx = (this.vx + (gx - this.x) * 0.02) * 0.8; this.vy = (this.vy + (gy - this.y) * 0.02) * 0.8;
    }
    this.x += this.vx; this.y += this.vy;
    const sx = this.vx / R, sy = this.vy / R;
    // 힘을 모두 구한 뒤에 한꺼번에 움직입니다. 하나씩 바로 움직이면 물결이 한쪽으로 밀려 끝없이 돕니다.
    const force = this.force ??= new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, ca = Math.cos(a), sa = Math.sin(a), rr = base[i];
      let f = -off[i] * 0.07 + (off[(i + 1) % N] + off[(i + N - 1) % N] - 2 * off[i]) * 0.22;
      if (mouse.fine && o.a !== 'none' && near < 2.4) {
        const dx = ca * rr - lx, dy = sa * rr - ly, d = Math.hypot(dx, dy);
        if (d < 0.75) f += (o.a === 'pull' ? 1 : -1) * (0.75 - d) ** 2 * 0.045;
      }
      f += (ca * sx + sa * sy) * 0.16;
      force[i] = f;
    }
    for (let i = 0; i < N; i++) {
      vel[i] = (vel[i] + force[i]) * 0.86;
      off[i] = Math.max(-0.35, Math.min(0.35, off[i] + vel[i]));
      stir += Math.abs(vel[i]) * 4;
    }
    for (const d of this.drops) { d.vx = (d.vx - d.x * 0.05 - sx * 0.5) * 0.84; d.vy = (d.vy - d.y * 0.05 - sy * 0.5) * 0.84; d.x += d.vx; d.y += d.vy; }
    this.bits = this.bits.filter((b) => { b.x += b.vx; b.y += b.vy; b.vx *= 0.9; b.vy *= 0.9; b.t -= 0.009; return b.t > 0; });
    if (this.born < 1) this.born = Math.min(1, this.born + 0.03);
    if (stir + Math.abs(this.vx) + Math.abs(this.vy) > 0.03 || this.bits.length || this.born < 1 || held?.b === this) this.hot = 30; else this.hot--;
    return this.hot > 0;
  }
  points(t, grow = 1, twist = 0, seed = 0) {
    const { o, base, off, R } = this, m = (still.matches ? 0 : o.m / 100) * 0.075, out = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + twist, w = m * (Math.sin(t * 0.00092 + seed) * Math.cos(3 * a + o.s) + 0.6 * Math.sin(t * 0.00063 + seed * 2) * Math.cos(5 * a - o.s)), r = (base[i] + off[i] + w) * grow * R;
      out.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return out;
  }
  /** 눈은 마우스를 따라보고 가끔 깜빡입니다. */
  eyes(t) {
    const { ctx: c, R } = this, [cx, cy] = this.center(), dx = mouse.x - cx, dy = mouse.y - cy, d = Math.hypot(dx, dy) || 1, far = mouse.x < -9e3 ? 0 : Math.min(1, d / 160);
    const blink = this.o.m && !still.matches && (t + this.o.s * 700) % 4300 < 140 ? 0.12 : 1;
    this.paper ||= getComputedStyle(this.el).getPropertyValue('--paper') || '#fff';
    for (const [x, y] of EYES) {
      c.fillStyle = this.paper; c.beginPath(); c.ellipse(x * R, y * R, 0.115 * R, 0.115 * R * blink, 0, 0, TAU); c.fill();
      c.fillStyle = this.color; c.beginPath(); c.ellipse(x * R + (dx / d) * far * 0.05 * R, y * R + (dy / d) * far * 0.05 * R, 0.055 * R, 0.055 * R * blink, 0, 0, TAU); c.fill();
    }
  }
  paint(t = 0) {
    const { ctx: c, o, R, w } = this;
    if (!w) return;
    c.setTransform(this.q, 0, 0, this.q, 0, 0);
    c.clearRect(0, 0, w * 2, w * 2);
    c.translate(w + this.x, w + this.y);
    const e = 1 - (1 - this.born) ** 3;
    c.scale(e, e);
    c.fillStyle = c.strokeStyle = this.color;
    if (o.k === 'image') {
      if (this.img?.naturalWidth) { const k = (w * 0.86) / Math.max(this.img.naturalWidth, this.img.naturalHeight), iw = this.img.naturalWidth * k, ih = this.img.naturalHeight * k, sq = Math.min(0.2, Math.hypot(this.vx, this.vy) / 90), an = Math.atan2(this.vy, this.vx); c.save(); c.rotate(an); c.scale(1 + sq, 1 - sq); c.rotate(-an + this.vx * 0.004); c.drawImage(this.img, -iw / 2, -ih / 2, iw, ih); if (o.tint) { c.globalCompositeOperation = 'source-in'; c.fillRect(-w, -w, w * 2, w * 2); } c.restore(); }
    } else if (o.k === 'spray') {
      const [cx, cy] = this.center(), lx = (mouse.x - cx) / R, ly = (mouse.y - cy) / R;
      for (const [x, y, r] of this.dust) { let px = x, py = y; const dx = x - lx, dy = y - ly, d = Math.hypot(dx, dy); if (o.a !== 'none' && d < 0.7 && !still.matches) { const f = ((0.7 - d) ** 2 / (d + 0.12)) * (o.a === 'pull' ? -0.5 : 0.9); px += dx * f; py += dy * f; } c.beginPath(); c.arc(px * R, py * R, Math.max(0.5, r * R), 0, TAU); c.fill(); }
    } else if (o.k === 'ring') {
      const a = this.points(t, 1), b = this.points(t, 0.9, 0.03, 2), b2 = this.points(t, 0.975, -0.02, 4);
      c.globalAlpha = 0.5; curve(c, a); const p = b.reverse(); c.moveTo(...p[0]); p.forEach((q) => c.lineTo(...q)); c.closePath(); c.fill('evenodd');
      c.globalAlpha = 0.75; c.lineWidth = Math.max(1, R * 0.018); curve(c, b2); c.stroke(); c.globalAlpha = 1;
    } else if (o.k === 'wash') {
      for (let i = 0; i < 6; i++) { c.globalAlpha = 0.2; curve(c, this.points(t, 1.04 - i * 0.075, i * 0.045, i * 1.7)); c.fill(); }
      c.globalAlpha = 0.4; c.lineWidth = Math.max(1, R * 0.012); curve(c, this.points(t, 1.03)); c.stroke(); c.globalAlpha = 1;
    } else { curve(c, this.points(t)); c.fill(); }
    if (o.k !== 'image') {
      if (o.k === 'wash' || o.k === 'ring') c.globalAlpha = 0.6;
      for (const d of this.drops) { c.beginPath(); c.ellipse((Math.cos(d.a) * d.d + d.x) * R, (Math.sin(d.a) * d.d + d.y) * R, d.r * R * 1.15, d.r * R, d.a, 0, TAU); c.fill(); }
      c.globalAlpha = 1;
    }
    if (o.e) this.eyes(t);
    for (const b of this.bits) { c.beginPath(); c.arc(b.x * R, b.y * R, b.r * R * Math.min(1, b.t * 2.2), 0, TAU); c.fill(); }
  }
}

function loop(t) {
  raf = 0;
  let go = false;
  const slow = t - last < 30;
  for (const b of live) {
    if (!b.el.isConnected) { live.delete(b); b.io.disconnect(); continue; }
    if (!b.seen) continue;
    const busy = b.step(t);
    if (busy || (b.o.m && !slow)) b.paint(t);
    if (busy || b.o.m) go = true;
  }
  if (!slow) last = t;
  if (go) raf = requestAnimationFrame(loop);
}
const kick = () => { if (!raf && !still.matches) raf = requestAnimationFrame(loop); };

export const EMPTY = '.sec, .floats, .doodle, .b-doodle, .works, .works li, .books, .books li, .posts, .posts li, .comics, .turn, .talk, .notes, .wrap, .b-group, .b-blot, .blot, .blot canvas, main, body, footer, header, .b-space, .orbit-stage, .orbit-view';
const top = (x, y, use) => [...live].reverse().find((b) => b.seen && b.o[use] && b.hits(x, y));
/** doodle.js가 채웁니다. pop은 빈 종이를 눌렀을 때 낙서를 그리는 일, taken은 낙서가 먼저 받은 누르기 */
export const hooks = { pop: null, taken: null };
let bound = false;
function bind() {
  if (bound) return;
  bound = true;
  addEventListener('pointermove', (e) => {
    mouse.fine = e.pointerType === 'mouse' || e.pointerType === 'pen';
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (mouse.fine && !held && !e.buttons) document.documentElement.classList.toggle('over-blot', e.target.matches?.(EMPTY) && !!top(e.clientX, e.clientY, 'd'));
    kick();
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.x = mouse.y = -1e4; });
  addEventListener('pointerdown', (e) => {
    if (e.button || hooks.taken === e || !e.target.matches?.(EMPTY)) return;
    const b = top(e.clientX, e.clientY, 'd') || top(e.clientX, e.clientY, 'p');
    if (!b) return spill(e);
    if (e.pointerType === 'touch') { if (b.o.p) b.splash(e.clientX, e.clientY, 0.8); return; }
    e.preventDefault();
    mouse.x = e.clientX; mouse.y = e.clientY;
    const from = [e.clientX, e.clientY];
    if (b.o.d) { held = { b, x: e.clientX - b.x, y: e.clientY - b.y }; document.documentElement.classList.add('holding'); }
    const up = (u) => {
      removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      held = null;
      document.documentElement.classList.remove('holding');
      if (b.o.p && Math.hypot(u.clientX - from[0], u.clientY - from[1]) < 5) b.splash(u.clientX, u.clientY);
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    kick();
  });
}
/** 빈 종이를 누르고 있으면 그 자리에 잉크가 번집니다. 잠시 뒤에 마릅니다. */
const spills = [];
function spill(e) {
  const colors = document.body.dataset.ink?.split('|').filter(Boolean), pops = document.body.dataset.pop?.split('|').filter(Boolean), sec = e.target.closest('.sec');
  if (pops?.length && sec && hooks.pop && !still.matches && e.pointerType !== 'touch') return hooks.pop(e, pops, sec);
  if (!colors?.length || !sec || still.matches || e.pointerType === 'touch') return;
  const r = sec.getBoundingClientRect(), el = document.createElement('span'), t0 = performance.now();
  el.className = 'blot spill';
  el.style.cssText = `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px;width:44px;color:${colors[Math.floor(Math.random() * colors.length)]}`;
  el.dataset.blot = JSON.stringify({ s: Math.floor(Math.random() * 9999), r: 55, n: 7, m: 20, a: 'push', d: true, h: false, p: true });
  sec.append(el);
  const b = mountBlot(el);
  b.born = 0.05;
  const grow = setInterval(() => { el.style.width = `${Math.min(260, 44 + (performance.now() - t0) * 0.16)}px`; }, 32);
  const done = () => { clearInterval(grow); removeEventListener('pointerup', done); removeEventListener('pointercancel', done); setTimeout(() => { el.classList.add('dry'); setTimeout(() => { live.delete(b); el.remove(); }, 2600); }, 9000); };
  addEventListener('pointerup', done); addEventListener('pointercancel', done);
  spills.push(el);
  if (spills.length > 14) spills.shift().remove();
}
export function mountBlot(el) { const b = new Blot(el); live.add(b); kick(); return b; }
export function mountBlots(root = document, react = true) {
  root.querySelectorAll('[data-blot]').forEach((el) => { if (!el.querySelector('canvas')) react ? mountBlot(el) : new Blot(el); });
  if (react) bind();
}
