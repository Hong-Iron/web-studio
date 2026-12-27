/** 크레용 선. 종이 결(grain)보다 누르는 힘이 센 곳에만 점이 찍힙니다. */
const G = 256;
let grain;

function rand(seed) {
  let a = seed * 2654435761;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function tooth() {
  if (grain) return grain;
  const r = rand(7), raw = Float32Array.from({ length: G * G }, r), mix = new Float32Array(G * G);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    let s = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += raw[((y + j + G) % G) * G + ((x + i + G) % G)];
    mix[y * G + x] = s;
  }
  const order = Array.from(mix.keys()).sort((a, b) => mix[a] - mix[b]);
  grain = new Float32Array(G * G);
  order.forEach((at, i) => (grain[at] = i / order.length));
  return grain;
}
function wave(r) {
  const k = Array.from({ length: 64 }, r);
  return (t) => {
    const i = Math.floor(t), f = t - i, e = f * f * (3 - 2 * f);
    return k[i & 63] * (1 - e) + k[(i + 1) & 63] * e;
  };
}

/**
 * 점 목록 [x, y, x, y, ...]를 선을 따라가는 순서대로 돌려줍니다.
 * type: pen 펜(아래 strokes가 따로 그립니다) | crayon 크레용 | pencil 연필 | marker 매직 | dash 끊어진 선 | dots 점선 | double 두 줄 | wave 물결 | zigzag 지그재그
 */
export function dots(pts, width, seed, wobble = 4, type = 'crayon') {
  if (type === 'double') {
    const gap = Math.max(4, width * 0.75), move = (d) => pts.map(([x, y]) => [x + d, y + d]);
    return [...dots(move(-gap / 2), width * 0.42, seed, wobble * 0.7), ...dots(move(gap / 2), width * 0.42, seed + 3, wobble * 0.7)];
  }
  const g = tooth(), r = rand(seed + 1), wx = wave(r), wy = wave(r), wp = wave(r), ww = wave(r), out = [];
  const soft = type === 'pencil' ? 0.7 : type === 'marker' ? 1.7 : 0.92, thin = type === 'pencil' ? 0.36 : 1;
  const passes = type === 'pencil' ? 2 : 1, w0 = Math.max(1, width * thin);
  for (let pass = 0; pass < passes; pass++) {
    let s = pass * 900;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay) || 1;
      const nx = -(by - ay) / len, ny = (bx - ax) / len;
      for (let d = 0; d < len; d++, s++) {
        if (type === 'dash' && s % (width * 5) > width * 3) continue;
        if (type === 'dots' && s % (width * 2.4) > width * 0.9) continue;
        const swing = type === 'wave' ? Math.sin(s / (width * 0.9)) * width * 0.7 : type === 'zigzag' ? (Math.abs(((s / width) % 4) - 2) - 1) * width * 0.9 : 0;
        const x = ax + ((bx - ax) * d) / len + nx * swing + (wx(s / 46) - 0.5) * 2 * wobble;
        const y = ay + ((by - ay) * d) / len + ny * swing + (wy(s / 46) - 0.5) * 2 * wobble;
        const body = type === 'wave' || type === 'zigzag' ? w0 * 0.5 : w0;
        const force = soft * (0.5 + 0.62 * wp(s / 120)), w = body * (type === 'marker' ? 0.85 + 0.2 * ww(s / 70) : 0.66 + 0.6 * ww(s / 70));
        for (let n = Math.ceil(body * (type === 'marker' ? 2.6 : 1.7)) + 1; n--; ) {
          const u = r() * 2 - 1, px = x + (nx * u * w) / 2 + r() - 0.5, py = y + (ny * u * w) / 2 + r() - 0.5;
          if (g[(((py | 0) + G * 8) % G) * G + (((px | 0) + G * 8) % G)] < force * (1 - 0.45 * u ** 4)) out.push(px, py);
        }
      }
    }
  }
  return out;
}
export function stamp(ctx, d, from = 0, to = d.length) {
  for (let i = from; i < to; i += 2) ctx.fillRect(d[i], d[i + 1], 1.15, 1.15);
}

const PAD = 16;
const still = matchMedia('(prefers-reduced-motion: reduce)');

function shape(kind, w, h, seed) {
  const r = rand(seed + 40), j = (n) => (r() - 0.5) * 2 * n;
  if (kind === 'line') {
    const n = Math.max(2, Math.round(w / 130));
    return Array.from({ length: n + 1 }, (_, i) => [PAD + (w * i) / n, PAD + h / 2 + (i % n ? j(3) : 0)]);
  }
  const c = Math.min(12, w / 8), k = 4;
  return [
    [c, j(k)], [w * 0.36, j(k)], [w * 0.7, j(k)], [w - c, j(k)], [w + j(2), c], [w + j(k), h * 0.4], [w + j(k), h * 0.75],
    [w + j(2), h - c], [w - c, h + j(2)], [w * 0.6, h + j(k)], [w * 0.25, h + j(k)], [c, h + j(2)], [j(2), h - c],
    [j(k), h * 0.62], [j(k), h * 0.3], [j(2), c * 0.4], [c * 1.6, j(3) - 2],
  ].map(([x, y]) => [x + PAD, y + PAD]);
}

/**
 * 펜으로 그은 선. 자를 대지 않아서 휘고, 모서리에서는 선이 조금씩 지나치거나 못 미칩니다.
 * kind: line 가로줄 | frame 네모 | book 오른쪽 모서리가 둥근 책 표지
 */
export function strokes(kind, w, h, seed, wobble = 2.5) {
  const r = rand(seed + 40), j = (n) => (r() - 0.5) * 2 * n, list = [];
  const run = (pts) => {
    const a = wave(r), b = wave(r), p = wave(r), out = []; let s = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay) || 1, n = Math.max(1, Math.round(len / 5));
      for (let k = i > 1 ? 1 : 0; k <= n; k++) { const d = s + (len * k) / n, big = (a(d / 110) - 0.5) * 2 * wobble, tiny = (b(d / 17) - 0.5) * 0.18 * wobble, nx = -(by - ay) / len, ny = (bx - ax) / len; out.push([ax + ((bx - ax) * k) / n + nx * (big + tiny) + PAD, ay + ((by - ay) * k) / n + ny * (big + tiny) + PAD, 0.72 + 0.56 * p(d / 60)]); }
      s += len;
    }
    list.push(out);
  };
  const over = () => 2 + r() * 5;
  if (kind === 'line') {
    const y = h / 2;
    if (w < 520) run([[j(3), y + j(1.4)], [w + j(3), y + j(1.4)]]);
    else { const m = w * (0.35 + r() * 0.3); run([[0, y + j(1.5)], [m + 14, y + j(1.5)]]); run([[m - 10, y + j(1.5)], [w, y + j(1.5)]]); }
  } else if (kind === 'book') {
    const c = Math.min(24, w * 0.09), turn = (x, y, a) => Array.from({ length: 5 }, (_, i) => { const t = a + (i / 4) * (Math.PI / 2); return [x + Math.cos(t) * c, y + Math.sin(t) * c]; });
    run([[-over(), j(2) + 2], [w - c, j(2)], ...turn(w - c, c, -Math.PI / 2), ...turn(w - c, h - c, 0), [-over() * 0.5, h + j(2)]]);
    run([[j(2), over()], [j(2), h * 0.5], [j(2) + 1, h + over() * 0.5]]);
  } else {
    run([[-over(), j(2)], [w + over() * 0.5, j(2)]]); run([[w + j(1.5), -over() * 0.6], [w + j(1.5), h + over() * 0.7]]);
    run([[w + over() * 0.6, h + j(1.5)], [-over() * 0.6, h + j(1.5)]]); run([[j(1.5), h + over() * 0.5], [j(1.5), -over()]]);
  }
  return list;
}
/** 펜 선을 from번째 토막부터 to번째 토막까지 긋습니다. */
export function ink(ctx, list, width, from = 0, to = Infinity) {
  ctx.lineCap = ctx.lineJoin = 'round';
  let n = 0;
  for (const l of list) for (let i = 1; i < l.length; i++, n++) {
    if (n < from || n >= to) continue;
    ctx.lineWidth = width * l[i][2]; ctx.beginPath(); ctx.moveTo(l[i - 1][0], l[i - 1][1]); ctx.lineTo(l[i][0], l[i][1]); ctx.stroke();
  }
}

function mount(el, i) {
  if (el.querySelector(':scope > canvas.crayon')) return;
  let opt = {};
  try { opt = JSON.parse(el.dataset.line || '{}'); } catch {}
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const kind = el.dataset.crayon, seed = opt.s ?? i * 13 + 5;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'crayon';
  canvas.width = canvas.height = 0;
  el.append(canvas);
  let w = 0, h = 0, seen = false, raf = 0;
  const draw = (animate) => {
    cancelAnimationFrame(raf);
    const q = Math.min(devicePixelRatio || 1, 2);
    canvas.width = (w + PAD * 2) * q;
    canvas.height = (h + PAD * 2) * q;
    canvas.style.width = `${w + PAD * 2}px`;
    canvas.style.height = `${h + PAD * 2}px`;
    ctx.scale(q, q);
    canvas.style.color = opt.c || '';
    ctx.fillStyle = ctx.strokeStyle = getComputedStyle(canvas).color;
    const base = opt.w ?? (kind === 'line' ? 7 : 10), size = innerWidth < 700 ? base * 0.72 : base;
    const pen = opt.t === 'pen', d = pen ? strokes(kind, w, h, seed, opt.b ?? 2.5) : dots(shape(kind, w, h, seed), size, seed, opt.b ?? 3, opt.t);
    const put = pen ? (a, b) => ink(ctx, d, opt.w ?? 2.4, a, b) : (a, b) => stamp(ctx, d, a, b), all = pen ? d.reduce((n, l) => n + l.length - 1, 0) : d.length;
    if (!animate || opt.d === false || still.matches) return put(0, all);
    const t0 = performance.now(), time = Math.min(900, 300 + (w + h) * 0.5);
    let at = 0;
    const step = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / time)), to = Math.floor((all * (1 - (1 - p) ** 3)) / 2) * 2;
      put(at, p < 1 ? to : all);
      at = to;
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  new ResizeObserver(() => {
    const nw = el.clientWidth, nh = el.clientHeight;
    if (nw === w && nh === h) return;
    w = nw; h = nh;
    if (seen) draw(false);
  }).observe(el);
  // 편집 중에는 기다리거나 움직이지 않고 바로 그립니다.
  if (document.documentElement.classList.contains('editing')) {
    seen = true;
    el.classList.add('is-drawn');
    w = el.clientWidth; h = el.clientHeight;
    return draw(false);
  }
  const io = new IntersectionObserver((e) => {
    if (!e.some((x) => x.isIntersecting)) return;
    io.disconnect();
    seen = true;
    el.classList.add('is-drawn');
    w = el.clientWidth; h = el.clientHeight;
    draw(true);
  }, { rootMargin: '0px 0px -4% 0px' });
  io.observe(el);
}
export const mountAll = (root = document) => root.querySelectorAll('[data-crayon]').forEach(mount);
