/** 얼룩의 모양. 사이트를 만들 때(Node)와 브라우저가 함께 쓰므로 순수 계산만 둡니다. */
const TAU = Math.PI * 2;
export function rand(seed) {
  let a = (seed * 2654435761) | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** 한 바퀴 도는 얼룩의 반지름들. 같은 번호는 언제나 같은 모양입니다. */
export function outline(seed, rough = 45, count = 56) {
  const r = rand(seed + 11), g = rough / 100, wave = [2, 3, 4, 5, 7, 9].map((f) => [f, r() * TAU, ((0.6 + r() * 0.8) * 0.42 * g) / f ** 0.75]);
  const arms = Array.from({ length: Math.round(g * 7) }, () => [r() * TAU, 0.1 + r() * 0.5 * g, 0.07 + r() * 0.1]);
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * TAU;
    let v = 1;
    for (const [f, p, w] of wave) v += Math.sin(a * f + p) * w;
    for (const [at, w, wide] of arms) { const d = Math.abs(((a - at + Math.PI * 3) % TAU) - Math.PI); v += w * Math.exp(-((d / wide) ** 2)); }
    return Math.max(0.3, v);
  });
}
export function dropsOf(seed, n, base) {
  const r = rand(seed + 77), N = base.length;
  return Array.from({ length: n }, () => { const a = r() * TAU, d = 1.12 + r() ** 1.6 * 0.72, i = Math.round((a / TAU) * N) % N; return { a, d: Math.min(1.95, d * base[i]), r: 0.018 + r() ** 3 * 0.12, x: 0, y: 0, vx: 0, vy: 0 }; });
}
export const EYES = [[-0.2, -0.12], [0.2, -0.12]];
const f = (n) => +n.toFixed(3);
function path(rs, grow = 1, twist = 0) {
  const p = rs.map((v, i) => { const a = (i / rs.length) * TAU + twist; return [Math.cos(a) * v * grow, Math.sin(a) * v * grow]; }), n = p.length;
  const mid = (a, b) => `${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2)}`;
  return `M${mid(p[n - 1], p[0])}${p.map((q, i) => `Q${f(q[0])} ${f(q[1])} ${mid(q, p[(i + 1) % n])}`).join('')}Z`;
}
/** 자바스크립트가 켜지기 전에 보이는 얼룩 */
export function still(o) {
  const base = outline(o.s, o.r), dots = dropsOf(o.s, o.n, base).map((d) => `<circle cx="${f(Math.cos(d.a) * d.d)}" cy="${f(Math.sin(d.a) * d.d)}" r="${f(d.r)}"/>`).join('');
  const body = o.k === 'ring' ? `<path fill-rule="evenodd" opacity=".55" d="${path(base)}${path(base, 0.9, 0.03)}"/>`
    : o.k === 'wash' ? [0, 2, 4].map((i) => `<path opacity=".36" d="${path(base, 1.04 - i * 0.075, i * 0.045)}"/>`).join('')
    : o.k === 'spray' ? '' : `<path d="${path(base)}"/>`;
  const eyes = o.e ? EYES.map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".115" fill="var(--paper)"/><circle cx="${x}" cy="${y}" r=".055"/>`).join('') : '';
  return `<svg viewBox="-1.389 -1.389 2.778 2.778" fill="currentColor" aria-hidden="true">${body}${dots}${eyes}</svg>`;
}
/** 그림을 얼룩 모양으로 드러낼 때 쓰는 clip-path */
export function clip(seed, size, rough = 55) {
  return `polygon(${outline(seed, rough, 40).map((v, i, l) => { const a = (i / l.length) * TAU; return `${f(50 + Math.cos(a) * v * size)}% ${f(50 + Math.sin(a) * v * size)}%`; }).join(',')})`;
}
