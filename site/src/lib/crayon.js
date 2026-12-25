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
 * type: crayon 크레용 | pencil 연필 | marker 매직 | dash 끊어진 선 | dots 점선 | double 두 줄 | wave 물결 | zigzag 지그재그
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
    ctx.fillStyle = getComputedStyle(canvas).color;
    const base = opt.w ?? (kind === 'line' ? 7 : 10), size = innerWidth < 700 ? base * 0.72 : base;
    const d = dots(shape(kind, w, h, seed), size, seed, opt.b ?? 3, opt.t);
    if (!animate || opt.d === false || still.matches) return stamp(ctx, d);
    const t0 = performance.now(), time = Math.min(900, 300 + (w + h) * 0.5);
    let at = 0;
    const step = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / time)), to = Math.floor((d.length * (1 - (1 - p) ** 3)) / 2) * 2;
      stamp(ctx, d, at, to);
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
