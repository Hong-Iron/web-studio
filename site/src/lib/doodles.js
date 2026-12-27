/** 떠다니는 낙서의 모양과 공책 종이. 사이트를 만들 때(Node)와 브라우저가 함께 쓰므로 순수 계산만 둡니다. */
import { rand } from './shape.js';
const TAU = Math.PI * 2;
export const DOODLES = { star: '별', heart: '하트', sun: '태양', moon: '달', cloud: '구름', flower: '꽃', bolt: '번개', smile: '웃는 얼굴', spiral: '소용돌이', note: '음표', drop: '물방울', fish: '물고기' };
const COLOR = { star: 'yellow', heart: 'red', sun: 'yellow', moon: 'yellow', cloud: 'blue', flower: 'red', bolt: 'yellow', smile: '', spiral: 'green', note: '', drop: 'blue', fish: 'green' };
/** 모양마다 어울리는 크레용. 비어 있으면 색을 칠하지 않습니다. */
export const crayonOf = (k) => (COLOR[k] ? `var(--${COLOR[k]})` : '');

const arc = (cx, cy, rx, ry, a, b, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; });
/** 점 몇 개를 부드럽게 잇습니다. */
function soft(p, n = 7) {
  const out = [], at = (i) => p[Math.max(0, Math.min(p.length - 1, i))];
  for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < n; k++) {
    const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push([0, 1].map((x) => 0.5 * (2 * b[x] + (c[x] - a[x]) * t + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t * t + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * t ** 3)));
  }
  return [...out, p.at(-1)];
}
const RAW = {
  star: (j) => { const p = Array.from({ length: 11 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.4 : 0.92; return [Math.cos(a) * r + j(0.05), Math.sin(a) * r + j(0.05)]; }); p.push([p[1][0] * 0.6 + p[0][0] * 0.4, p[1][1] * 0.6 + p[0][1] * 0.4 - 0.05]); return { body: p.slice(0, 11), lines: [p] }; },
  heart: () => { const p = Array.from({ length: 41 }, (_, i) => { const t = 0.08 + (i / 40) * (TAU + 0.1); return [0.056 * 16 * Math.sin(t) ** 3, -0.056 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) - 0.06]; }); return { body: p, lines: [p] }; },
  sun: (j) => { const c = arc(0, 0, 0.45, 0.43, -1.7, TAU - 1.35), n = 9; return { body: c, lines: [c, ...Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + 0.2 + j(0.1), r = 0.88 + j(0.09); return [[Math.cos(a) * 0.62, Math.sin(a) * 0.62], [Math.cos(a + 0.03) * r, Math.sin(a + 0.03) * r]]; })] }; },
  moon: () => { const p = [...arc(0, 0, 0.82, 0.84, -1.15, -TAU + 1.25, 30), ...arc(0.38, -0.06, 0.62, 0.7, 1.55, TAU - 1.75, 24)]; return { body: p, lines: [[...p, p[0]]] }; },
  cloud: () => { const p = soft([[-0.6, 0.4], [-0.95, 0.18], [-0.78, -0.16], [-0.5, -0.14], [-0.34, -0.5], [0.08, -0.56], [0.3, -0.24], [0.62, -0.32], [0.86, 0.0], [0.74, 0.36], [0.4, 0.42], [-0.1, 0.38], [-0.66, 0.42]]); return { body: p, lines: [p] }; },
  flower: (j) => { const out = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - 1.3; for (let k = 0; k <= 12; k++) { const t = a + (k / 12) * (TAU / 5), r = 0.36 + 0.5 * Math.sin((k / 12) * Math.PI) ** 0.7; out.push([Math.cos(t) * r + j(0.015), Math.sin(t) * r + j(0.015)]); } } return { body: out, lines: [out, arc(0.01, 0, 0.17, 0.16, 0, TAU + 0.4)] }; },
  bolt: (j) => { const p = [[0.2, -0.92], [-0.46, 0.1], [-0.04, 0.06], [-0.24, 0.92], [0.5, -0.2], [0.08, -0.16], [0.36, -0.88], [0.14, -0.9]].map(([x, y]) => [x + j(0.04), y + j(0.04)]); return { body: p, lines: [p] }; },
  smile: () => ({ body: null, lines: [arc(0, 0, 0.8, 0.76, -1.9, TAU - 1.6, 40), [[-0.26, -0.24], [-0.25, -0.06]], [[0.24, -0.26], [0.25, -0.08]], arc(0, 0.06, 0.42, 0.36, 2.75, 0.35, 16)] }),
  spiral: () => ({ body: null, lines: [Array.from({ length: 80 }, (_, i) => { const t = (i / 79) * TAU * 3.1, r = 0.05 + (i / 79) * 0.8; return [Math.cos(t) * r, Math.sin(t) * r * 0.94]; })] }),
  note: () => ({ body: null, lines: [[[-0.36, 0.56], [-0.32, -0.62], [0.52, -0.82], [0.5, 0.36]], [[-0.32, -0.36], [0.5, -0.56]], arc(-0.56, 0.62, 0.21, 0.16, 0, TAU + 0.6, 14), arc(-0.55, 0.62, 0.1, 0.07, 0, TAU, 8), arc(0.3, 0.42, 0.21, 0.16, 0, TAU + 0.6, 14), arc(0.31, 0.42, 0.1, 0.07, 0, TAU, 8)] }),
  drop: () => { const p = soft([[0.02, -0.88], [-0.32, -0.24], [-0.56, 0.24], [-0.4, 0.68], [0.02, 0.84], [0.44, 0.66], [0.56, 0.22], [0.3, -0.28], [0, -0.92]]); return { body: p, lines: [p, arc(0, 0.26, 0.34, 0.34, 1.0, 0.2, 8)] }; },
  fish: () => { const p = soft([[0.9, -0.02], [0.52, -0.38], [0, -0.44], [-0.44, -0.14], [-0.88, -0.44], [-0.78, 0.02], [-0.9, 0.44], [-0.44, 0.14], [0.02, 0.42], [0.54, 0.34], [0.92, -0.04]]); return { body: p, lines: [p, [[0.54, -0.12], [0.55, -0.04]], arc(0.12, 0, 0.16, 0.24, -1.2, 1.2, 8)] }; },
};
/** 같은 번호는 언제나 같은 그림입니다. lines는 그은 순서대로의 선, body는 색을 칠할 자리 */
export function doodle(kind, seed = 1) {
  const r = rand(seed + 301), j = (n) => (r() - 0.5) * 2 * n, k = 1 + j(0.04), t = j(0.12), c = Math.cos(t), s = Math.sin(t), o = (RAW[kind] || RAW.star)(j), f = ([x, y]) => [(x * c - y * s) * k, (x * s + y * c) * (2 - k)];
  return { body: o.body && o.body.map(f), lines: o.lines.map((l) => l.map(f)) };
}
const n2 = (v) => +v.toFixed(2);
const poly = (p) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${n2(x)} ${n2(y)}`).join('');
/** 자바스크립트가 켜지기 전이나 작은 자리에 쓰는 낙서 */
export function doodleSvg(kind, seed = 1, color = '', cls = '') {
  const d = doodle(kind, seed);
  return `<svg${cls ? ` class="${cls}"` : ''} viewBox="-1.12 -1.12 2.24 2.24" fill="none" stroke="currentColor" stroke-width=".085" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.body && color ? `<path d="${poly(d.body)}" fill="${color}" stroke="none" transform="translate(.05 .05)"/>` : ''}<path d="${d.lines.map(poly).join('')}"/></svg>`;
}

/* ---------- 공책 종이 ---------- */
/** 자를 대지 않고 그은 가로줄. 왼쪽 끝과 오른쪽 끝의 높이가 같아서 옆으로 이어 붙여도 끊기지 않습니다. */
function shaky(w, y, amp, r, step = 60) {
  const a = [1, 2, 3, 5].map((f) => [f, r() * TAU, (amp * (0.5 + r())) / f ** 0.55]), n = Math.round(w / step), at = (x) => y + a.reduce((s, [f, p, h]) => s + Math.sin((x / w) * TAU * f + p) * h, 0);
  let d = `M0 ${n2(at(0))}`;
  for (let i = 0; i < n; i++) { const x = (i / n) * w, m = ((i + 0.5) / n) * w, e = ((i + 1) / n) * w; d += `Q${n2(m)} ${n2(2 * at(m) - (at(x) + at(e)) / 2)} ${n2(e)} ${n2(at(e))}`; }
  return d;
}
const hex = (c, d) => (/^#[\da-f]{3,8}$/i.test(String(c)) ? c : d);
const uri = (w, h, body, more = '') => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke-linecap="round"${more}>${body}</svg>`).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%2F/g, '/').replace(/%3A/g, ':').replace(/%22/g, "'").replace(/%2C/g, ',')}")`;
export const SHEET = { kind: 'none', gap: 40, rough: 40, margin: true, wire: true };
export function sheetOf(t = {}) { const s = { ...SHEET, ...(t.sheet || {}) }; s.gap = Math.max(20, Math.min(90, Number(s.gap) || 40)); s.rough = Math.max(0, Math.min(100, Number(s.rough) || 0)); return s; }
/** 한 가지 종이의 줄, 여백 선, 스프링, 펜 선을 CSS 변수로 만듭니다. */
export function paperVars(t = {}, tone = 'white') {
  const s = sheetOf(t), c = t[tone] || {}, black = tone === 'black', ink = hex(c.ink, black ? '#ffffff' : '#141414'), rule = hex(c.rule, black ? '#2e3743' : '#bcd3ea'), edge = hex(c.edge, black ? '#7c3d38' : '#eda39c');
  const g = s.gap, amp = (s.rough / 100) * 3.2, r = rand(black ? 71 : 17), W = 1200, out = {};
  const row = (y) => `<path d="${shaky(W, y, amp, r)}" stroke="${rule}" stroke-width="${n2(1.1 + r() * 0.7)}" opacity="${n2(0.78 + r() * 0.22)}"/>`;
  if (s.kind === 'lines') out.sheet = uri(W, g * 8, Array.from({ length: 8 }, (_, i) => row(g * i + g - 5)).join(''));
  if (s.kind === 'grid') { const S = g * 12, line = (y) => shaky(S, y, amp * 0.6, r, 80); out.sheet = uri(S, S, Array.from({ length: 12 }, (_, i) => `<path d="${line(g * i + g - 5)}" stroke="${rule}" stroke-width="1.1"/><path d="${line(g * i + g / 2)}" transform="matrix(0 1 1 0 0 0)" stroke="${rule}" stroke-width="1.1"/>`).join('')); }
  if (s.kind === 'dots') { const S = g * 6; out.sheet = uri(S, S, Array.from({ length: 36 }, (_, i) => `<circle cx="${n2((i % 6) * g + g / 2 + (r() - 0.5) * amp)}" cy="${n2(Math.floor(i / 6) * g + g - 5 + (r() - 0.5) * amp)}" r="${n2(1.5 + r() * 0.8)}" fill="${rule}"/>`).join('')); }
  if (s.margin && s.kind !== 'none') { const H = 900, l = (x) => `<path d="${shaky(H, x, amp * 0.8, r)}" transform="matrix(0 1 1 0 0 0)" stroke="${edge}" stroke-width="1.6"/>`; out.margin = uri(22, H, l(9) + l(13.5)); }
  if (s.wire && s.kind !== 'none') {
    // 스프링 공책의 윗부분. 구멍과 구멍을 지나는 철사를 하나씩 그립니다.
    const w = 44, k = 8; let b = '';
    for (let i = 0; i < k; i++) { const x = i * w + w / 2 + (r() - 0.5) * 3, y = 32 + (r() - 0.5) * 2; b += `<path d="M${n2(x - 6)} ${n2(y)}q6 ${n2(-7 - r() * 2)} 12 0q-5 ${n2(7 + r() * 2)}-12 0" fill="${ink}" stroke="${ink}" stroke-width="1"/><path d="M${n2(x - 3)} ${n2(y - 1)}C${n2(x - 11)} 12 ${n2(x - 7)} -6 ${n2(x + 2)} -8M${n2(x + 3)} ${n2(y - 1)}C${n2(x - 4)} 14 ${n2(x)} -4 ${n2(x + 9)} -8" stroke="${ink}" stroke-width="2.2"/>`; }
    out.wire = uri(w * k, 44, b);
  }
  out.pen = uri(W, 8, `<path d="${shaky(W, 4, 1.5, r, 50)}" stroke="${ink}" stroke-width="1.9"/>`);
  out.under = uri(160, 9, `<path d="M2 ${n2(4 + r())}C30 ${n2(2.4 + r())} 62 ${n2(6.4 + r())} 96 ${n2(4 + r())}S140 ${n2(3 + r())} 158 5" stroke="${ink}" stroke-width="2" vector-effect="non-scaling-stroke"/>`, ' preserveAspectRatio="none"');
  return out;
}
