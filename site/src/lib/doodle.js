/**
 * 떠다니는 낙서. 두 가지가 같은 그림을 씁니다.
 * - 화면 전체를 떠다니는 낙서: body의 data-float. 글자를 피해 다니고, 마우스가 다가오면 비켜나고, 잡아서 던질 수 있습니다.
 * - 페이지에 붙여 둔 낙서 블록: data-doodle. 제자리에서 꿈틀거리고, 밀리면 돌아오고, 누르면 폴짝 뜁니다.
 * 설정: k 모양(DOODLES의 이름 또는 image), c 색칠할 색, s 모양 번호, w 선 굵기, m 움직이는 정도, a 반응(push | pull | none), d 끌 수 있음, src 그림, face 얼굴만 따로 있는 그림(마우스를 쳐다봅니다)
 */
import { dots, stamp } from './crayon.js';
import { doodle, crayonOf } from './doodles.js';
import { EMPTY, hooks } from './blot.js';
import { life } from './life.js';
const TAU = Math.PI * 2, still = matchMedia('(prefers-reduced-motion: reduce)'), FRAMES = 3;
const mouse = { x: -1e4, y: -1e4, fine: false, vx: 0, vy: 0, t: 0 };
const live = new Set(), cache = new Map(), kept = [];
let held = null, raf = 0, last = 0, seenY = 0, texts = [];
const editing = () => document.documentElement.classList.contains('editing');
const later = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 700 }) : (f) => setTimeout(f, 60);
const pictures = new Map();
const picture = (src) => { if (!pictures.has(src)) pictures.set(src, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; })); return pictures.get(src); };
/** 'var(--red)' 같은 색을 실제 색으로 바꿉니다. */
const real = (c, el) => { const m = String(c || '').match(/^var\((--[\w-]+)\)$/); return m ? getComputedStyle(el).getPropertyValue(m[1]).trim() : c; };

/** 낙서 한 장을 점으로 찍어 둡니다. 선이 살짝 다른 세 장을 번갈아 보여 주면 꿈틀거립니다. */
function plan(o, size, n) {
  const g = doodle(o.k, o.s), R = size / 2, w = (o.w || 5) * Math.max(0.7, size / 120), out = [], put = (l, dx = 0) => l.map(([x, y]) => [(x + dx) * R, (y + dx) * R]);
  if (g.body && o.fill) {
    // 색칠은 테두리에서 조금 비껴 나갑니다.
    const p = g.body.map(([x, y]) => [x + 0.05, y + 0.05]), t = -0.7, c = Math.cos(t), s = Math.sin(t), gap = 0.15;
    const turned = p.map(([x, y]) => [x * c - y * s, x * s + y * c]), zig = [];
    for (let y = Math.min(...turned.map((q) => q[1])) + gap * 0.6, k = 0; y < Math.max(...turned.map((q) => q[1])); y += gap, k++) {
      const hit = []; for (let i = 0; i < turned.length; i++) { const [ax, ay] = turned[i], [bx, by] = turned[(i + 1) % turned.length]; if (ay > y !== by > y) hit.push(ax + ((bx - ax) * (y - ay)) / (by - ay)); }
      hit.sort((a, b) => a - b);
      for (let i = 0; i + 1 < hit.length; i += 2) { const l = [[hit[i] + 0.03, y], [hit[i + 1] - 0.03, y + gap * 0.5]]; if (l[1][0] > l[0][0]) zig.push((k % 2 ? l.reverse() : l).map(([x, z]) => [x * c + z * s, -x * s + z * c])); }
    }
    out.push({ color: o.fill, d: zig.flatMap((l, i) => dots(put(l), w * 1.5, o.s * 7 + i + n * 31, 1, 'crayon')) });
  }
  out.push({ color: o.ink, d: g.lines.flatMap((l, i) => dots(put(l), w, o.s * 11 + i + n * 53, 1.2 + size / 160, 'marker')) });
  return out;
}
const blank = (w, h = w) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
function sheet(o, size, q, n) {
  const key = [o.k, o.s, o.w, o.fill, o.ink, size, q, n].join('|');
  if (!cache.has(key)) {
    const c = blank(size * 1.3 * q), x = c.getContext('2d');
    x.setTransform(q, 0, 0, q, size * 0.65 * q, size * 0.65 * q);
    for (const { color, d } of plan(o, size, n)) { x.fillStyle = color; stamp(x, d); }
    if (cache.size > 90) cache.delete(cache.keys().next().value);
    cache.set(key, c);
  }
  return cache.get(key);
}
/** 검은 종이에서는 그림의 검정과 하양을 뒤집습니다. */
function toned(img, w, h, black) {
  const key = [img.src, w, h, black].join('|');
  if (!cache.has(key)) {
    const c = blank(w, h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
    if (black) { x.globalCompositeOperation = 'difference'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0, c.width, c.height); }
    cache.set(key, c);
  }
  return cache.get(key);
}

class Doodle {
  /** free면 화면을 떠다니고, 아니면 el 안의 제자리에 붙어 있습니다. */
  constructor(el, o, free) {
    Object.assign(this, { el, free, o: { k: 'star', s: 1, w: 5, m: 40, a: 'push', d: true, ...o } });
    this.canvas = document.createElement('canvas'); this.ctx = this.canvas.getContext('2d');
    this.canvas.className = 'doodle-ink'; el.append(this.canvas);
    this.x = this.y = this.vx = this.vy = this.hop = this.hv = 0; this.turn = (this.o.s % 7) * 0.05 - 0.15; this.spin = 0; this.lx = this.ly = 0; this.alpha = 1; this.seen = true; this.n = 0;
    this.phase = (this.o.s * 1.7) % TAU; this.way = (this.o.s * 2.39996) % TAU; this.t0 = (this.o.s * 97) % 170;
    if (!free) { this.size = el.clientWidth; new ResizeObserver(() => { if (el.clientWidth !== this.size) { this.size = el.clientWidth; this.make(); } }).observe(el); this.io = new IntersectionObserver((l) => { this.seen = l.at(-1).isIntersecting; if (this.seen) kick(); }, { rootMargin: '15%' }); this.io.observe(el); }
    else this.size = o.size;
    this.make();
  }
  make() {
    if (!this.size) return;
    const { o, el } = this, q = (this.q = Math.min(devicePixelRatio || 1, 2)), S = this.size * 1.3;
    this.canvas.width = this.canvas.height = Math.round(S * q); this.canvas.style.width = this.canvas.style.height = `${S}px`;
    this.black = !!el.closest('[data-paper=black]') && !el.closest('.sec[data-paper=white]');
    o.ink = getComputedStyle(el).color; o.fill = o.c === 'none' ? '' : real(o.c || crayonOf(o.k), el);
    this.frames = [];
    if (o.k === 'image') Promise.all([picture(o.src), o.face && picture(o.face)]).then(([a, b]) => { this.img = a; this.faceImg = b; if (a) { const k = (this.size * q) / Math.max(a.naturalWidth, a.naturalHeight); this.iw = a.naturalWidth * k; this.ih = a.naturalHeight * k; this.paint(); } });
    else { const size = Math.round(this.size); this.frames[0] = sheet(o, size, q, 0); this.paint(); if (!still.matches && !this.rising) for (let n = 1; n < FRAMES; n++) later(() => { if (el.isConnected && Math.round(this.size) === size) this.frames[n] = sheet(o, size, q, n); }); }
  }
  /** 화면에서 그림의 가운데 */
  center() { if (this.free) return [this.x, this.y]; const b = this.el.getBoundingClientRect(); return [b.left + b.width / 2 + this.x, b.top + b.height / 2 + this.y - this.hop]; }
  hits(px, py) { const [x, y] = this.center(); return Math.hypot(px - x, py - y) < this.size * (this.free ? 0.6 : 0.5); }
  paint() {
    const { ctx: c, canvas: v } = this, W = v.width;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, W); c.translate(W / 2, W / 2);
    if (this.o.k !== 'image') { const f = this.frames[this.n] || this.frames[0]; if (f) c.drawImage(f, -W / 2, -W / 2); return; }
    if (!this.img) return;
    const wig = [0, 0.011, -0.009][this.n], big = [1, 1.008, 0.994][this.n], { iw, ih } = this;
    c.rotate(wig); c.scale(big, 2 - big);
    c.drawImage(toned(this.img, iw, ih, this.black), -iw / 2, -ih / 2);
    if (this.faceImg) { const f = this.size * this.q * 0.035; c.drawImage(toned(this.faceImg, iw, ih, this.black), -iw / 2 + this.lx * f, -ih / 2 + this.ly * f); }
  }
  /** 처음 나타날 때 선이 그려지는 모습 */
  rise() {
    const list = plan(this.o, this.size, 0), all = list.reduce((n, l) => n + l.d.length, 0), t0 = performance.now(), c = this.ctx, q = this.q; let at = 0;
    this.rising = true; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 1e4, 1e4);
    list.reverse();
    const f = (t) => {
      if (!this.el.isConnected) return;
      const to = Math.min(all, Math.floor((Math.max(0, t - t0) / 620) * all / 2) * 2);
      c.setTransform(q, 0, 0, q, this.size * 0.65 * q, this.size * 0.65 * q);
      let base = 0; for (const { color, d } of list) { const a = Math.max(0, at - base), b = Math.min(d.length, to - base); if (b > a) { c.fillStyle = color; stamp(c, d, a, b); } base += d.length; }
      at = to;
      if (at < all) return void requestAnimationFrame(f);
      this.rising = false; this.make();
    };
    requestAnimationFrame(f);
  }
  step(t, dt) {
    const { o } = this, m = o.m / 100, [cx, cy] = this.center();
    const dx = mouse.x - cx, dy = mouse.y - cy, d = Math.hypot(dx, dy) || 1, near = mouse.fine && o.a !== 'none' && d < this.size * 1.25;
    if (this.faceImg) { const f = mouse.x < -9e3 ? 0 : Math.min(1, d / 200), a = this.lx, b = this.ly; this.lx += ((dx / d) * f - this.lx) * 0.12; this.ly += ((dy / d) * f - this.ly) * 0.12; if (Math.abs(a - this.lx) + Math.abs(b - this.ly) > 0.004) this.dirty = true; }
    if (held?.b === this) {
      const nx = mouse.x - held.x, ny = mouse.y - held.y;
      this.vx = this.vx * 0.6 + ((nx - this.x) / dt) * 0.4; this.vy = this.vy * 0.6 + ((ny - this.y) / dt) * 0.4;
      this.x += (nx - this.x) * 0.45; this.y += (ny - this.y) * 0.45;
    } else if (this.free) {
      const v = 16 * (o.speed / 100), H = innerHeight, W = innerWidth, r = this.size * 0.5;
      this.way += Math.sin(t * 0.00021 + this.phase) * 0.006 * dt * 60;
      let ax = (Math.cos(this.way) * v - this.vx) * 0.9, ay = (Math.sin(this.way) * v - this.vy) * 0.9;
      // 다가가면 비키지만, 한가운데를 잡으면 잡히도록 안쪽에서는 미는 힘이 약해집니다.
      if (near) { const u = d / (this.size * 1.25), f = (1 - u) * Math.min(1, (u / 0.5) ** 2) * 900 * (o.a === 'pull' ? 0.5 : -1); ax += (dx / d) * f; ay += (dy / d) * f; }
      // 글자 위로 올라가면 가장 가까운 바깥쪽으로 비켜나고, 다 비켜날 때까지 흐려집니다.
      let over = 0;
      for (const b of texts) {
        const top = b.y - scrollY, l = this.x - (b.x - r), rr = b.x + b.w + r - this.x, u = this.y - (top - r), dn = top + b.h + r - this.y;
        if (l <= 0 || rr <= 0 || u <= 0 || dn <= 0) continue;
        const k = Math.min(l, rr, u, dn), f = 60 + Math.min(k, 160) * 2.2; over = Math.max(over, Math.min(1, k / (r * 0.7)));
        const left = b.x - r > -r * 0.2, right = b.x + b.w + r < W + r * 0.2;
        if (k === l && left) ax -= f; else if (k === rr && right) ax += f; else if (k === u) ay -= f; else if (k === dn) ay += f; else (l < rr && left) || !right ? (ax -= f) : (ax += f);
      }
      this.alpha += ((over > 0.25 ? 0.16 : 1) - this.alpha) * Math.min(1, dt * 5);
      if (this.x < r * 0.7) { ax += (r * 0.7 - this.x) * 6; if (Math.cos(this.way) < 0) this.way = Math.PI - this.way; }
      if (this.x > W - r * 0.7) { ax -= (this.x - W + r * 0.7) * 6; if (Math.cos(this.way) > 0) this.way = Math.PI - this.way; }
      this.vx += ax * dt; this.vy += ay * dt;
      const s = Math.hypot(this.vx, this.vy), top = 900; if (s > top) { this.vx *= top / s; this.vy *= top / s; }
      const drag = Math.exp(-dt * (s > 60 ? 1.6 : 0.2)); this.vx *= drag; this.vy *= drag;
      this.x += this.vx * dt; this.y += this.vy * dt;
      const pad = this.size * 0.75, all = H + pad * 2; if (this.y < -pad || this.y > H + pad) this.y = ((((this.y + pad) % all) + all) % all) - pad;
      this.turn = Math.sin(t * 0.0006 + this.phase) * 0.14 + Math.max(-0.5, Math.min(0.5, this.vx * 0.0012));
    } else {
      let gx = 0, gy = 0;
      if (near) { const f = (1 - d / (this.size * 1.25)) * this.size * (o.a === 'pull' ? 0.3 : -0.34); gx = (dx / d) * f; gy = (dy / d) * f; }
      gy += Math.sin(t * 0.0011 + this.phase) * this.size * 0.03 * m * 2.5;
      this.vx = (this.vx + (gx - this.x) * 1.5) * 0.86; this.vy = (this.vy + (gy - this.y) * 1.5) * 0.86;
      this.x += this.vx * dt; this.y += this.vy * dt;
      if (this.hop || this.hv) { this.hv -= 2100 * dt; this.hop += this.hv * dt; if (this.hop <= 0) { this.hop = 0; this.hv = this.hv < -260 ? -this.hv * 0.32 : 0; } }
      this.turn = Math.sin(t * 0.0008 + this.phase) * 0.05 * m * 2 + Math.max(-0.4, Math.min(0.4, this.vx * 0.0009));
    }
    if (o.m && !this.rising) { const n = Math.floor((t + this.t0) / 170) % FRAMES; if (n !== this.n) { this.n = n; this.dirty = true; } }
    if (this.dirty && !this.rising) { this.dirty = false; this.paint(); }
    this.place();
  }
  place() {
    const s = this.canvas.style, h = this.size * 0.65, air = this.hop ? 1 + Math.min(0.08, Math.abs(this.hv) / 9000) : 1;
    s.transform = this.free ? `translate3d(${(this.x - h).toFixed(2)}px,${(this.y - h).toFixed(2)}px,0) rotate(${this.turn.toFixed(4)}rad)` : `translate3d(${this.x.toFixed(2)}px,${(this.y - this.hop).toFixed(2)}px,0) rotate(${this.turn.toFixed(4)}rad) scale(${(2 - air).toFixed(3)},${air.toFixed(3)})`;
    if (this.free) s.opacity = this.alpha.toFixed(2);
  }
  jump() { if (!still.matches) { this.hv = 520 + this.size; this.hop = Math.max(this.hop, 0.1); kick(); } }
}

function loop(t) {
  raf = 0;
  const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000)); last = t;
  const moved = scrollY - seenY; seenY = scrollY;
  let go = false;
  for (const b of live) {
    if (!b.el.isConnected) { live.delete(b); b.io?.disconnect(); continue; }
    if (b.free) { if (moved && Math.abs(moved) < innerHeight) b.y -= moved * 0.4; } else if (!b.seen) continue;
    b.step(t, dt); go = true;
  }
  if (go) raf = requestAnimationFrame(loop);
}
const kick = () => { if (!raf && !still.matches) { last = performance.now(); raf = requestAnimationFrame(loop); } };

/** 글자가 놓인 자리. 문서 기준 좌표로 적어 두고 화면 크기나 내용이 바뀔 때만 다시 잽니다. */
function survey() {
  const list = [], r = document.createRange();
  for (const e of document.querySelectorAll('.top .menu, .top .logo, main :is(h1, h2, h3, blockquote, .meta, .plain, .btn, .lines a, .posts p, .posts time, .turn a, .talk form, .notes li, .hint), main .rt > *, footer :is(.menu a, p)')) {
    r.selectNodeContents(e); const b = e.matches('.logo, .btn, form, .notes li') ? e.getBoundingClientRect() : r.getBoundingClientRect();
    if (b.width && b.height && !e.closest('.orbit')) list.push({ x: b.left, y: b.top + scrollY, w: b.width, h: b.height });
    if (list.length > 160) break;
  }
  texts = list;
}

/** 떠다니는 낙서들 */
function mountFloats() {
  let o; try { o = JSON.parse(document.body.dataset.float || ''); } catch { return; }
  const cast = [...(o.pics || []).map((p) => ({ k: 'image', src: p.src, face: p.face, big: 1.35 })), ...(o.kinds || []).map((k) => ({ k }))];
  const small = innerWidth < 760, n = Math.min(24, Math.max(0, Math.round(small ? Math.ceil(o.n * 0.5) : o.n)));
  if (!cast.length || !n) return;
  const box = document.createElement('div'); box.className = 'floats'; box.setAttribute('aria-hidden', 'true');
  document.body.prepend(box);
  survey();
  const cols = small ? 2 : Math.ceil(Math.sqrt(n * 1.7)), rows = Math.ceil(n / cols);
  for (let i = 0; i < n; i++) {
    const c = cast[i % cast.length], seed = 3 + i * 5, size = Math.round((o.size || 90) * (small ? 0.72 : 1) * (c.big || 0.78 + ((i * 37) % 50) / 100)), was = kept[i];
    const b = new Doodle(box, { ...c, s: seed, size, speed: o.speed ?? 100, a: o.a || 'push', d: o.d !== false, w: 4.4 }, true);
    if (was) Object.assign(b, { x: Math.min(was.x, innerWidth), y: Math.min(was.y, innerHeight), vx: was.vx, vy: was.vy, way: was.way, turn: was.turn });
    else { const k = (i * 7 + 3) % (cols * rows); b.x = ((k % cols) + 0.3 + ((i * 53) % 40) / 100) * (innerWidth / cols); b.y = (Math.floor(k / cols) + 0.3 + ((i * 29) % 40) / 100) * (innerHeight / rows); }
    kept[i] = b; live.add(b);
    if (!was) for (let k = 0; k < 90; k++) b.step(0, 0.04);
    b.place();
  }
  let wait = 0; const again = () => { clearTimeout(wait); wait = setTimeout(survey, 250); };
  const eye = new ResizeObserver(again); eye.observe(document.getElementById('main') || document.body);
  life.signal.addEventListener('abort', () => eye.disconnect());
  document.fonts?.ready.then(again);
}

/** 빈 종이를 누르면 그 자리에 낙서 하나를 그립니다. 잠시 뒤에 지워집니다. */
const pops = [];
function pop(e, kinds, sec) {
  const r = sec.getBoundingClientRect(), el = document.createElement('span'), size = 64 + Math.random() * 46;
  el.className = 'doodle pop'; el.style.cssText = `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px;width:${size}px`;
  sec.append(el);
  const b = new Doodle(el, { k: kinds[Math.floor(Math.random() * kinds.length)], s: 1 + Math.floor(Math.random() * 900), m: 40, w: 4.4 });
  live.add(b); b.rise(); kick();
  setTimeout(() => { el.classList.add('dry'); setTimeout(() => { live.delete(b); b.io.disconnect(); el.remove(); }, 1300); }, 8000);
  pops.push(el); if (pops.length > 16) pops.shift().remove();
}

/** 글자 칸은 넓습니다. 글자가 없는 빈 곳이면 종이로 봅니다. */
const SOLID = 'a, button, input, textarea, label, select, summary, img, video, iframe, dialog, [data-pad], .frame, .orbit';
const paper = (e) => !!e.target.matches?.(EMPTY) || (!!e.target.closest?.('main, header, footer') && !e.target.closest(SOLID) && !texts.some((t) => e.pageX >= t.x && e.pageX <= t.x + t.w && e.pageY >= t.y && e.pageY <= t.y + t.h));
const top = (x, y) => [...live].reverse().find((b) => b.o.d && (b.free || b.seen) && !b.el.classList.contains('pop') && b.hits(x, y));
let bound = false;
function bind() {
  if (bound) return;
  bound = true;
  hooks.pop = pop;
  addEventListener('pointermove', (e) => {
    mouse.fine = e.pointerType !== 'touch'; mouse.x = e.clientX; mouse.y = e.clientY;
    if (mouse.fine && !held && !e.buttons) document.documentElement.classList.toggle('over-doodle', paper(e) && !!top(e.clientX, e.clientY));
    kick();
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.x = mouse.y = -1e4; });
  addEventListener('pointerdown', (e) => {
    if (e.button || editing() || !paper(e)) return;
    const b = top(e.clientX, e.clientY);
    if (!b) return;
    if (e.pointerType === 'touch') { b.free ? (b.vy -= 420) : b.jump(); hooks.taken = e; return; }
    e.preventDefault(); hooks.taken = e;
    mouse.x = e.clientX; mouse.y = e.clientY; held = { b, x: e.clientX - b.x, y: e.clientY - b.y };
    document.documentElement.classList.add('holding');
    const from = [e.clientX, e.clientY], up = (u) => {
      removeEventListener('pointerup', up); removeEventListener('pointercancel', up); held = null; document.documentElement.classList.remove('holding');
      if (Math.hypot(u.clientX - from[0], u.clientY - from[1]) < 5) b.free ? (b.vy -= 520) : b.jump();
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up); kick();
  }, true);
  addEventListener('resize', () => { for (const b of live) if (b.free) b.x = Math.min(b.x, innerWidth); survey(); });
}
export function mountDoodles(root = document) {
  root.querySelectorAll('[data-doodle]').forEach((el) => { if (el.querySelector('canvas')) return; let o = {}; try { o = JSON.parse(el.dataset.doodle); } catch {} const b = new Doodle(el, o); live.add(b); if (still.matches) b.place(); });
  document.querySelectorAll('.floats').forEach((e) => e.remove());
  mountFloats(); bind(); kick();
}
export function refreshDoodles() { for (const b of live) if (b.el.isConnected) b.make(); }
