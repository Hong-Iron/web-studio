/** 만화 장의 잡지 표지. 첫 장의 캐릭터가 소년 만화 주인공 둘을 흉내 냅니다. 가로를 37로 나눈 칸으로 그립니다. */
import { line, bend, blob, oval, noise, INK } from './ink.js';
const WHITE = '#ffffff', STRAW = '#cfcfcf', HAIR = '#e2e2e2';
export function cover(x, w, h, s, c) {
  const u = w / 37, hot = c.parentElement.matches(':hover') ? 1 : 0, t = performance.now() / 1000, k = (c._k = (c._k ?? 0) + (hot - (c._k ?? 0)) * 0.5);
  /** 몸의 가운데가 0, 반지름이 1인 자리에서 그리는 붓 */
  const pen = (cx, cy, R, turn, n) => {
    const co = Math.cos(turn), si = Math.sin(turn), P = (p) => p.map(([a, b]) => [(cx + (a * co - b * si) * R) * u, (cy + (a * si + b * co) * R) * u]);
    return {
      line: (p, q = 1, i = 0, o) => line(x, P(p), q * u, s + n + i, o), fill: (p, color, i = 0) => blob(x, P(p), color, s + n + i, 0.5),
      clip(p, f) { x.save(); x.beginPath(); P(p).forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.clip(); f(); x.restore(); },
    };
  };
  const skin = Array.from({ length: 56 }, (_, i) => { const g = (i / 56) * 6.283, a = Math.cos(g), b = Math.sin(g); return [Math.sign(a) * Math.abs(a) ** 0.94, Math.sign(b) * Math.abs(b) ** 0.94 * 0.94]; });
  const eye = (a, b, r) => [[-1, -0.9], [1, -1], [0.95, 0.9], [-0.85, 1]].map(([p, q]) => [a + p * r, b + q * r]);
  const body = (d) => { d.fill(skin, WHITE); d.line(skin, 1.15, 0, { close: true }); };

  /** 늘 짓는 표정. wink면 한쪽 눈을 찡긋합니다. */
  const face = (p, y, wink, o = 0) => {
    const d = { line: (q, ...r) => p.line(q.map(([a, b]) => [a + o, b]), ...r), fill: (q, ...r) => p.fill(q.map(([a, b]) => [a + o, b]), ...r) };
    const shut = t % 4.3 < 0.16 || hot;
    if (wink) d.line([[-0.5, y - 0.09], [-0.29, y], [-0.5, y + 0.09]], 0.8, 7); else if (shut) d.line(bend([-0.52, y + 0.05], [-0.4, y - 0.08], [-0.28, y + 0.05]), 0.8, 7); else d.fill(eye(-0.4, y, 0.092), INK, 7);
    if (shut) d.line(bend([0.24, y + 0.02], [0.36, y - 0.11], [0.48, y + 0.02]), 0.8, 8); else d.fill(eye(0.36, y - 0.03, 0.092), INK, 8);
    d.line([...bend([-0.25, y + 0.35], [-0.18, y + 0.54], [-0.04, y + 0.43], 9), ...bend([-0.04, y + 0.43], [0.08, y + 0.55], [0.15, y + 0.35], 9)], 0.9, 9);
  };
  const arms = (d, l, r) => { d.line(bend([-0.95, 0.1], [(l[0] - 0.95) / 2 - 0.1, (l[1] + 0.1) / 2 - 0.04], l), 1.05, 10); d.line(bend([0.94, 0.04], [(r[0] + 0.94) / 2 + 0.1, (r[1] + 0.04) / 2 - 0.04], r), 1.05, 11); };

  /* 이마 보호대를 한 쪽 */
  const b = pen(25.5 + noise(s, 5) * k * 0.4, 31.4, 6.9, 0.06, 40);
  b.line(bend([-0.36, 0.8], [-0.4, 1.3], [-0.42, 1.8]), 0.95, 1); b.line(bend([0.4, 0.8], [0.46, 1.3], [0.5, 1.76]), 0.95, 2);
  const hair = [[-0.92, 0.1], [-1.42, 0.02], [-1.06, -0.26], [-1.5, -0.52], [-1.04, -0.6], [-1.36, -1.12], [-0.76, -0.92], [-0.74, -1.46], [-0.3, -1.08], [-0.02, -1.54], [0.24, -1.08], [0.7, -1.46], [0.72, -0.94], [1.34, -1.14], [1.02, -0.6], [1.46, -0.54], [1.06, -0.26], [1.42, 0.02], [0.92, 0.1]];
  b.fill(hair, HAIR, 3); b.line(hair, 0.95, 3); arms(b, [-1.3, 0.62], [1.13, 0.66]); body(b);
  b.clip(skin, () => b.fill([...bend([-1.1, -0.64], [0, -0.8], [1.1, -0.64]), ...bend([1.1, -0.2], [0, -0.34], [-1.1, -0.2])], INK, 4));
  const plate = [...bend([-0.52, -0.67], [0, -0.74], [0.52, -0.67]), ...bend([0.5, -0.33], [0, -0.41], [-0.5, -0.33])]; b.fill(plate, WHITE, 5);
  b.line([...bend([-0.17, -0.6], [-0.12, -0.46], [-0.01, -0.55], 7), ...bend([-0.01, -0.55], [0.09, -0.46], [0.15, -0.61], 7)], 0.6, 6); for (const d of [-1, 1]) b.fill(oval(d * 0.4, -0.53, 0.035, 0.035, 10), INK);
  face(b, 0.02, true, 0.15);

  /* 밀짚모자를 쓴 쪽 */
  const a = pen(12, 42.4, 9, -0.07, 0);
  a.line(bend([-0.42, 0.8], [-0.46, 1.1], [-0.48, 1.6]), 1.05, 1); a.line(bend([0.44, 0.8], [0.5, 1.1], [0.52, 1.6]), 1.05, 2); arms(a, [-1.14, 0.66], [1.32, 0.6 - k * 0.9]); body(a);
  // 밀짚모자
  const brim = oval(0, -0.62, 1.26, 0.27, 44), dome = [...bend([-0.76, -0.74], [-0.8, -1.1], [-0.46, -1.38], 9), ...bend([-0.46, -1.38], [0, -1.5], [0.46, -1.38], 9), ...bend([0.46, -1.38], [0.8, -1.1], [0.76, -0.74], 9), ...bend([0.76, -0.74], [0, -0.6], [-0.76, -0.74], 14)];
  a.fill(brim, STRAW, 3); a.line(brim, 1.05, 3, { close: true });
  for (let i = 0; i < 17; i++) { const g = 0.12 + (i / 16) * 2.9, p = [Math.cos(g), Math.sin(g)]; a.line([[p[0] * 1.04, -0.62 + p[1] * 0.15], [p[0] * 1.15, -0.62 + p[1] * 0.2]], 0.34, 60 + i); }
  a.fill(dome, STRAW, 4);
  a.clip(dome, () => { a.fill([...bend([-0.95, -0.94], [0, -0.79], [0.95, -0.94]), ...bend([0.95, -0.6], [0, -0.5], [-0.95, -0.6])], INK, 5); for (const [y, q] of [[-1.05, 0.7], [-1.19, 0.56], [-1.32, 0.34]]) for (const e of [-1, 0, 1]) a.line(bend([e * q * 0.62 - 0.13, y + Math.abs(e) * -0.02], [e * q * 0.62, y + 0.03], [e * q * 0.62 + 0.13, y + Math.abs(e) * -0.02], 6), 0.34, 80 + e); });
  a.line(dome, 1.05, 4, { close: true });
  face(a, 0.02); a.line([[-0.5, 0.2], [-0.29, 0.21]], 0.36, 12); a.line([[-0.43, 0.165], [-0.425, 0.245]], 0.32, 13); a.line([[-0.36, 0.17], [-0.355, 0.25]], 0.32, 14);
}
