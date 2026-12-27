/** 먹으로 그은 선. 조금씩 다른 그림 몇 장을 번갈아 보여 줘서 선이 살아 있는 것처럼 떨립니다. */
import { rand } from '../lib/shape.js';
import { doodle } from '../lib/doodles.js';
export const INK = '#141414';
const table = new Map();
function grain(seed) { if (!table.has(seed)) { const r = rand(seed + 77); table.set(seed, Float32Array.from({ length: 256 }, () => r() * 2 - 1)); } return table.get(seed); }
/** -1과 1 사이를 부드럽게 오가는 값 */
export function noise(x, seed) { const g = grain(seed & 63), i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return g[i & 255] * (1 - s) + g[(i + 1) & 255] * s; }

/** 점들을 일정한 간격으로 다시 찍습니다. */
function even(p, gap) {
  const out = [p[0]]; let left = gap;
  for (let i = 1; i < p.length; i++) {
    let [ax, ay] = p[i - 1]; const [bx, by] = p[i]; let d = Math.hypot(bx - ax, by - ay);
    while (d >= left) { const t = left / d; ax += (bx - ax) * t; ay += (by - ay) * t; out.push([ax, ay]); d -= left; left = gap; }
    left -= d;
  }
  if (out.length < 2 || Math.hypot(out.at(-1)[0] - p.at(-1)[0], out.at(-1)[1] - p.at(-1)[1]) > gap * 0.3) out.push(p.at(-1));
  return out;
}
/** 굵기가 고르지 않은 선 하나. close이면 처음과 끝을 잇습니다. */
export function line(ctx, pts, w, seed = 1, { close = false, color = INK, shake = 1 } = {}) {
  if (pts.length < 2) return;
  const p = even(close ? [...pts, pts[0]] : pts, Math.max(3, w * 0.42)), n = p.length, L = [], R = [], amp = Math.min(2.6, w * 0.13) * shake;
  if (close && n > 3) p.pop();
  const m = p.length;
  for (let i = 0; i < m; i++) {
    const a = p[close ? (i + m - 1) % m : Math.max(0, i - 1)], b = p[close ? (i + 1) % m : Math.min(m - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d;
    const edge = close ? 1 : Math.min(1, 0.74 + Math.min(i, m - 1 - i) * 0.13), h = (w / 2) * edge * (1 + noise(i * 0.21, seed) * 0.17), jx = noise(i * 0.16, seed + 9) * amp, jy = noise(i * 0.16, seed + 17) * amp, k = w * 0.06;
    L.push([p[i][0] + jx + nx * (h + noise(i * 0.9, seed + 3) * k), p[i][1] + jy + ny * (h + noise(i * 0.9, seed + 3) * k)]);
    R.push([p[i][0] + jx - nx * (h + noise(i * 0.9, seed + 5) * k), p[i][1] + jy - ny * (h + noise(i * 0.9, seed + 5) * k)]);
  }
  ctx.fillStyle = color; ctx.beginPath();
  const run = (l, first) => l.forEach(([x, y], i) => (first && !i ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  if (close) { run(L, true); ctx.closePath(); run(R.reverse(), true); ctx.closePath(); ctx.fill('evenodd'); return; }
  run(L, true); run(R.reverse()); ctx.fill();
  // 선의 양 끝을 둥글게
  for (const [i, k] of [[0, 1], [m - 1, 2]]) { const x = p[i][0] + noise(i * 0.16, seed + 9) * amp, y = p[i][1] + noise(i * 0.16, seed + 17) * amp; ctx.beginPath(); oval(x, y, w * 0.41, w * 0.39, 11, k).forEach(([a, b], j) => (j ? ctx.lineTo(a + noise(j * 0.8, seed + k) * w * 0.05, b) : ctx.moveTo(a, b))); ctx.fill(); }
}
/** 속을 채운 모양 */
export function blob(ctx, pts, color, seed = 1, amp = 1.2) {
  ctx.fillStyle = color; ctx.beginPath();
  pts.forEach(([x, y], i) => { const a = x + noise(i * 0.6, seed) * amp, b = y + noise(i * 0.6, seed + 7) * amp; i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); });
  ctx.closePath(); ctx.fill();
}
/** 점 세 개를 지나는 부드러운 곡선 */
export const bend = (a, b, c, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t, q = [2 * b[0] - (a[0] + c[0]) / 2, 2 * b[1] - (a[1] + c[1]) / 2]; return [u * u * a[0] + 2 * u * t * q[0] + t * t * c[0], u * u * a[1] + 2 * u * t * q[1] + t * t * c[1]]; });
export const oval = (x, y, a, b = a, n = 40, from = 0) => Array.from({ length: n }, (_, i) => { const t = from + (i / n) * Math.PI * 2; return [x + Math.cos(t) * a, y + Math.sin(t) * b]; });

/** 별, 하트 같은 작은 그림 */
export function draw(ctx, kind, x, y, s, rot, fill, seed, w = 0.13, no = 3) {
  const d = doodle(kind, no), c = Math.cos(rot), n = Math.sin(rot), f = (dx = 0) => ([a, b]) => [x + (a * c - b * n) * s + dx, y + (a * n + b * c) * s + dx];
  if (d.body && fill) blob(ctx, d.body.map(f(s * 0.03)), fill, seed);
  for (const l of d.lines) line(ctx, l.map(f()), s * w, seed);
}

/** 손으로 쓴 ZEROIN. 한 글자씩 따로 움직입니다. */
export const LETTERS = {
  Z: [[[-0.6, -0.86], [0, -0.92], [0.62, -0.84], [0.1, -0.1], [-0.62, 0.84], [0, 0.8], [0.68, 0.86]]],
  E: [[[-0.46, -0.9], [-0.5, 0], [-0.44, 0.88]], [[-0.46, -0.86], [0.1, -0.92], [0.54, -0.9]], [[-0.46, -0.04], [0.36, -0.1]], [[-0.46, 0.86], [0.1, 0.9], [0.58, 0.82]]],
  R: [[[-0.46, 0.9], [-0.5, 0], [-0.44, -0.86]], [[-0.62, -0.84], [-0.1, -0.98], [0.36, -0.86], [0.52, -0.5], [0.34, -0.12], [-0.06, 0.02], [-0.44, 0.04]], [[-0.1, 0.04], [0.2, 0.42], [0.62, 0.9]]],
  O: [Array.from({ length: 27 }, (_, i) => { const t = -1.9 + (i / 26) * 6.6; return [Math.cos(t) * 0.68, Math.sin(t) * 0.88]; })],
  I: [[[0.02, -0.9], [-0.03, 0], [0.03, 0.9]], [[-0.34, -0.88], [0.36, -0.92]], [[-0.36, 0.9], [0.36, 0.87]]],
  N: [[[-0.54, 0.9], [-0.56, 0], [-0.5, -0.9]], [[-0.5, -0.88], [0, 0.02], [0.52, 0.86]], [[0.52, 0.9], [0.56, 0], [0.5, -0.92]]],
};

/** Zeroin이 그린 캐릭터. 자리와 크기, 표정을 받아 그립니다. 몸의 반지름이 1입니다. */
export function buddy(ctx, x, y, R, seed, o = {}) {
  const { lean = 0, sx = 1, sy = 1, face = [0, 0], mood = 'calm', blink = 0, hands = null, feet = null, cut = false } = o, w = R * (o.w || 0.105);
  const tip = Math.max(-0.5, Math.min(0.5, lean)), co = Math.cos(tip * 0.8), si = Math.sin(tip * 0.8);
  /** 발을 딛고 기울어집니다. */
  const at = ([a, b]) => { const p = a * sx - (b - 0.9) * tip * 0.22, q = (b - 0.9) * sy; return [x + (p * co - q * si) * R, y + (0.9 + p * si + q * co) * R]; };
  const H = hands || [[-1.38, 0.68], [1.5, 0.62]], F = feet || [[-0.58, 1.7], [0.7, 1.64]];
  const limb = { color: o.limb || INK };
  if (!cut) { line(ctx, bend([-0.42, 0.8], [(-0.42 + F[0][0]) / 2 - 0.03, (0.8 + F[0][1]) / 2], F[0]).map((p, i) => (i < 5 ? at(p) : [x + p[0] * R, y + p[1] * R])), w, seed + 1, limb); line(ctx, bend([0.6, 0.66], [(0.6 + F[1][0]) / 2 + 0.06, (0.66 + F[1][1]) / 2 - 0.06], F[1]).map((p, i) => (i < 5 ? at(p) : [x + p[0] * R, y + p[1] * R])), w, seed + 2, limb); }
  const arm = (s, h, k) => { const mx = (s[0] + h[0]) / 2, my = (s[1] + h[1]) / 2, d = Math.hypot(h[0] - s[0], h[1] - s[1]) || 1; return bend(s, [mx + ((h[1] - s[1]) / d) * 0.13 * k, my - (Math.abs(h[0] - s[0]) / d) * 0.13], h); };
  line(ctx, arm([-0.94, 0.06], H[0], -1).map(at), w, seed + 3, limb); line(ctx, arm([0.93, -0.06], H[1], 1).map(at), w, seed + 4, limb);
  const skin = Array.from({ length: 52 }, (_, i) => { const t = (i / 52) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return at([Math.sign(c) * Math.abs(c) ** 0.94, Math.sign(s) * Math.abs(s) ** 0.94 * 0.93 + 0.02 * c]); });
  blob(ctx, skin, '#ffffff', seed, 0.8); line(ctx, skin, w, seed, { close: true, color: o.limb || INK });
  const g = ([a, b]) => at([a + face[0], b + face[1]]), eye = R * 0.092;
  for (const [ex, ey, dir] of [[-0.42, -0.13, 1], [0.34, -0.18, -1]]) {
    if (mood === 'ouch') { line(ctx, [[ex - 0.1 * dir, ey - 0.1], [ex + 0.09 * dir, ey], [ex - 0.1 * dir, ey + 0.1]].map(g), w * 0.72, seed + 6); continue; }
    if (mood === 'glad') { line(ctx, bend([ex - 0.12, ey + 0.05], [ex, ey - 0.1], [ex + 0.12, ey + 0.05]).map(g), w * 0.74, seed + 6); continue; }
    const [cx, cy] = g([ex, ey]), h = eye * (1 - blink * 0.86);
    blob(ctx, [[-1, -0.86], [0, -1.02], [1.02, -0.92], [0.94, 0.1], [0.7, 0.98], [-0.2, 1.06], [-0.84, 0.8], [-0.96, 0]].map(([a, b]) => [cx + a * eye * dir, cy + b * h]), INK, seed + 6, R * 0.008);
  }
  if (mood === 'ouch') { const m = oval(...g([-0.05, 0.38]), R * 0.09, R * 0.11, 18); blob(ctx, m, INK, seed + 8, 0.6); }
  else if (mood === 'glad') { const m = [...bend([-0.3, 0.24], [-0.05, 0.3], [0.2, 0.22]), ...bend([0.2, 0.22], [-0.04, 0.62], [-0.3, 0.24])].map(g); blob(ctx, m, INK, seed + 8, 0.6); blob(ctx, oval(...g([-0.05, 0.4]), R * 0.09, R * 0.045, 14), '#bdbdbd', seed + 8, 0.4); line(ctx, m, w * 0.7, seed + 8, { close: true }); }
  else line(ctx, [...bend([-0.27, 0.25], [-0.2, 0.45], [-0.06, 0.33], 9), ...bend([-0.06, 0.33], [0.06, 0.46], [0.13, 0.25], 9)].map(g), w * 0.8, seed + 8);
}
/** 화면 크기에 맞춘 캔버스 */
export function fit(c, w, h, max = 2) { const d = Math.min(max, devicePixelRatio || 1), W = Math.round(w * d), H = Math.round(h * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return x; }
