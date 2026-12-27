/** 장마다 다른 꾸밈 그림. 화면에 보일 때만 천천히 떨립니다. */
import { buddy, draw, fit, line, bend, blob, oval, noise, INK } from './ink.js';
import { cover } from './cover.js';
const DARK = '#141414', WHITE = '#ffffff', GRAY = '#c4c4c4';
const unit = (c) => parseFloat(getComputedStyle(c.parentElement).getPropertyValue('--px')) || c.clientWidth / 100;
const wideNow = () => document.documentElement.dataset.axis !== 'x';
const box = (e, o) => { let x = 0, y = 0, n = e; while (n && n !== o) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return [x, y, e.offsetWidth, e.offsetHeight]; };

const ART = {
  cover,
  sketchbook(x, w, h, s, c) {
    if (wideNow()) {
      // 그림이나 제목과 겹치는 낙서는 그리지 않습니다.
      const u = w / 100, comp = c.parentElement, busy = [...comp.querySelectorAll('.scraps :is(.scrap, b, small)')].map((e) => box(e, comp));
      [['star', 30.5, 23, 1.9, 0.2, DARK, 0.15], ['heart', 72.6, 22.6, 1.7, -0.2, DARK, 0.15], ['spiral', 94.5, 24, 1.6, 0, '', 0.15], ['fish', 24, 33, 2.4, 0.1, GRAY, 0.15], ['cloud', 9, 29.5, 3, 0, WHITE, 0.14]].forEach(([k, a, b, z, r, fill, t], i) => {
        if (!busy.some(([p, q, m, n]) => (a + z) * u > p && (a - z) * u < p + m && (b + z) * u > q && (b - z) * u < q + n)) draw(x, k, a * u, b * u, z * u, r, fill, s + i, t);
      });
      // 배를 깔고 그림을 그리는 캐릭터
      buddy(x, 86 * u, 48.4 * u, 4.3 * u, s, { w: 0.13, lean: -0.12, face: [-0.12, 0.05], hands: [[-1.5, 0.62], [1.36, 0.7]], feet: [[-0.5, 1.6], [0.62, 1.56]] });
      const px = 79.4 * u, py = 51 * u; line(x, [[px, py], [px - 2.6 * u, py + 3.4 * u]], 0.95 * u, s + 5, { color: DARK }); line(x, [[px - 2.4 * u, py + 3.1 * u], [px - 2.9 * u, py + 3.8 * u]], 0.55 * u, s + 5);
      line(x, Array.from({ length: 40 }, (_, i) => [px - 3 * u - i * 0.1 * u + Math.sin(i * 0.8) * 0.9 * u, py + 4 * u + Math.cos(i * 0.8) * 0.55 * u + i * 0.015 * u]), 0.36 * u, s + 6, { color: DARK });
    }
  },
  comics(x, w, h, s, c) {
    const comp = c.parentElement, all = [...comp.querySelectorAll('.panel')], lw = wideNow() ? w / 200 : 4.6;
    for (const [i, p] of all.entries()) {
      const [a, b, m, n] = box(p, comp), t = 0.012 * (i % 2 ? 1 : -1) * m, q = [[a, b + (i === 0 ? 0 : t * 0.3)], [a + m, b - t * 0.2], [a + m + t * 0.2, b + n], [a - t * 0.2, b + n + t * 0.2]];
      if (p.matches('.p-title')) for (const o of [2, 1]) { const e = o * lw * 1.5, A = [q[1][0] + e, q[1][1] + e], B = [q[2][0] + e, q[2][1] + e], C = [q[3][0] + e, q[3][1] + e], z = lw * 1.5; blob(x, [[A[0] - z, A[1]], A, B, C, [C[0], C[1] - z], [B[0] - z, B[1] - z]], WHITE, s, 0.3); line(x, [A, [A[0], (A[1] + B[1]) / 2], B, [(B[0] + C[0]) / 2, B[1]], C], lw * 0.5, s + o); }
      if (p.matches('.p-run')) {
        x.save(); x.beginPath(); q.forEach(([e, f], k) => (k ? x.lineTo(e, f) : x.moveTo(e, f))); x.clip();
        const R = Math.min(n * 0.27, m * 0.13), t2 = ((performance.now() / 130) | 0) * 0.9, y = b + n * 0.5 - R * 0.35 + Math.abs(Math.sin(t2)) * -R * 0.18, X = a + m * 0.6;
        for (let k = 0; k < 11; k++) { const yy = b + n * (0.1 + (k / 11) * 0.84), e = a + m * (0.04 + 0.12 * Math.abs(noise(k * 2 + t2, 6))), f = X - R * (1.8 + 1.1 * Math.abs(noise(k + 3, 2))); line(x, [[e, yy], [f, yy]], lw * (0.42 + 0.3 * Math.abs(noise(k, 9))), s + k); }
        const l = Math.sin(t2); buddy(x, X, y, R, s, { w: 0.12, lean: -0.22, mood: 'glad', face: [0.13, 0], hands: [[-1.34, -0.35 - l * 0.5], [1.44, -0.3 + l * 0.5]], feet: [[-0.42 - l * 0.6, 1.62 - Math.max(0, l) * 0.34], [0.6 + l * 0.6, 1.62 - Math.max(0, -l) * 0.34]] });
        for (let k = 0; k < 3; k++) line(x, oval(X - R * (1.7 + k * 0.62), b + n * 0.86 - (k % 2) * R * 0.12, R * (0.3 - k * 0.06), R * (0.24 - k * 0.05), 16), lw * 0.7, s + k, { close: true }); x.restore();
      }
      line(x, q.flatMap((e, k) => { const f = q[(k + 1) % 4]; return [e, [(e[0] + f[0]) / 2, (e[1] + f[1]) / 2]]; }), lw, s + i, { close: true, shake: 1.3 });
    }
  },
  writing(x, w, h, s) {
    if (!wideNow()) return; const u = w / 100;
    // 책상에 놓인 연필
    const a = [19.5, 31], b = [8.5, 50.5], d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d), n = [-d[1] / L, d[0] / L], at = (k, o) => [(a[0] + d[0] * k + n[0] * o) * u, (a[1] + d[1] * k + n[1] * o) * u], z = 1.25;
    blob(x, [at(0.12, -z), at(0.84, -z), at(0.84, z), at(0.12, z)], WHITE, s, 0.8); blob(x, [at(0, -z), at(0.12, -z), at(0.12, z), at(0, z)], GRAY, s, 0.8); blob(x, [at(0.84, -z), at(1, 0), at(0.84, z)], WHITE, s, 0.5); blob(x, [at(0.945, -z * 0.35), at(1, 0), at(0.945, z * 0.35)], INK, s, 0.3);
    line(x, [at(0, -z), at(0.84, -z), at(1, 0), at(0.84, z), at(0, z)], 0.52 * u, s, { close: true }); line(x, [at(0.12, -z), at(0.12, z)], 0.42 * u, s + 1); line(x, [at(0.84, -z), at(0.81, -z * 0.3), at(0.85, 0.1), at(0.81, z * 0.4), at(0.84, z)], 0.42 * u, s + 2); line(x, [at(0.15, 0), at(0.8, 0)], 0.3 * u, s + 3);
    line(x, Array.from({ length: 46 }, (_, i) => [(8.6 + i * 0.32) * u, (52.2 + Math.sin(i * 0.72) * 0.75 - i * 0.012) * u]), 0.34 * u, s + 4);
  },
};
export function decor(c, n = 0) { const w = c.clientWidth, h = c.clientHeight; if (w && h) ART[c.dataset.decor](fit(c, w, h, 1.75), w, h, 1 + n * 11, c); }
/** 그림 없는 만화의 표지 */
export function face(c, n = 0) { const w = c.clientWidth, h = c.clientHeight; if (w) draw(fit(c, w, h), c.dataset.face, w / 2, h * 0.6, w * 0.27, 0, '', 1 + n * 11, 0.17); }

/** 소개 쪽지 위로 고개를 내민 캐릭터 */
export function peek(c, t) {
  const w = c.clientWidth, h = c.clientHeight; if (!w) return; const x = fit(c, w, h), s = 1 + (Math.floor(t * 7) % 4) * 11, R = h * 0.42, edge = h * 0.82, k = Math.max(0, Math.min(1, (t - 0.28) / 0.5)), up = 1 - (1 - k) ** 3, look = Math.sin(t * 0.9) * 0.1, cx = w * 0.5;
  x.save(); x.beginPath(); x.rect(0, 0, w, edge); x.clip(); buddy(x, cx, edge + R * (1.3 - up * 1.52), R, s, { cut: true, w: 0.1, lean: look * 0.4, face: [look, 0.02], mood: t % 5.2 > 4.2 ? 'glad' : 'calm', blink: t % 3.1 < 0.14 ? 1 : 0, hands: [[-1.3, 0.34], [1.34, 0.3]] }); x.restore();
  if (k > 0.5) for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const a = cx + d * R * (1.17 + i * 0.13), y = edge - R * 0.05; line(x, [[a, y], [a + d * R * 0.01, y + R * (0.24 - i * 0.03)]], R * 0.115, s + i); }
}
/** 공책을 묶은 스프링 */
export function wire(e, axis) {
  if (e.dataset.axis === axis) return; e.dataset.axis = axis; const W = 384, k = 8, y = axis === 'y', H = y ? 54 : 34, c = document.createElement('canvas'), z = 2, g = W / k; c.width = (y ? W : H) * z; c.height = (y ? H : W) * z;
  const x = c.getContext('2d'); if (y) x.scale(z, z); else x.setTransform(0, z, z, 0, 0, 0);
  for (let i = 0; i < k; i++) { const a = i * g + g / 2 + noise(i * 3, 2) * 1.6, m = H * 0.8, r = y ? 6 : 4.4; blob(x, oval(a, m, r * 1.3, r, 16), INK, i + 1, 0.8); for (const o of [-3.2, 4.6]) { const p = bend([a + o * 0.5, m - 1], [a + o - 5.5, H * 0.34], [a + o + 1, -5], 10); line(x, p, y ? 7 : 5.6, i + 3); line(x, p, y ? 2.8 : 2, i + 3, { color: WHITE }); } }
  e.style.backgroundImage = `url(${c.toDataURL()})`; e.style.backgroundSize = y ? `${W}px ${H}px` : `${H}px ${W}px`;
}

/** 포스트잇 플래그. 투명한 쪽은 종이에 붙고, 글씨를 쓰는 쪽이 밖으로 나옵니다. 펼친 장이 아니면 투명한 쪽은 종이 뒤에 가려집니다. */
export function flag(c, axis, film, active, seed) {
  const y = axis === 'y', W = c.clientWidth, H = c.clientHeight; if (!W) return; const x = fit(c, W, H), L = (y ? W : H) - 4, T = (y ? H : W) - 3, r = y ? 13 : 9, band = y ? 11 : 6, m = (p) => p.map(([a, b]) => (y ? [a, b] : [b, a]));
  // 종이에 붙은 투명한 쪽
  if (!active) film += y ? -3 - (parseFloat(c.parentNode.style.getPropertyValue('--s')) || 0) : 1;
  else { const tail = m([[2, 4], [film + 2, 3], [film + 2, T], [2, T - 1]]); blob(x, tail, 'rgba(255,255,255,.66)', seed, 0.5); x.strokeStyle = 'rgba(110,110,110,.75)'; x.lineWidth = 1.2; x.beginPath(); m([[film, 3], [2, 4], [2, T - 1], [film, T]]).forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); }
  const round = (e) => [[film, 3], [(film + e) / 2, 2.6], [e - r, 3], ...bend([e - r, 3], [e - r * 0.26, 3 + r * 0.26], [e, 3 + r], 6), [e, T / 2], ...bend([e, T - r], [e - r * 0.26, T - r * 0.26], [e - r, T], 6), [(film + e) / 2, T + 0.4], [film, T]], body = m(round(L));
  blob(x, body, active ? DARK : WHITE, seed, 0.6);
  if (!active) { x.save(); x.beginPath(); body.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.clip(); blob(x, m([[L - band, 0], [L + 6, 0], [L + 6, T + 6], [L - band, T + 6]]), DARK, seed, 1.2); x.restore(); }
  line(x, body, 3, seed, { close: true });
}
