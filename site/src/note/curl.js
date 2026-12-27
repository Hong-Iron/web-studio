/**
 * 말려 넘어가는 종이. 종이가 원통에 감겨 넘어간다고 보고 뒷면이 보이는 자리를 계산해 그립니다.
 * 넘어가는 쪽은 페이지를 clip-path로 잘라 두므로 글과 그림은 진짜 HTML 그대로입니다.
 */
import { line, noise, INK } from './ink.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t);
/** 다각형에서 dot(p, n)이 at보다 큰 쪽(또는 작은 쪽)만 남깁니다. */
function slice(poly, n, at, more) {
  const out = [], v = ([x, y]) => (x * n[0] + y * n[1] - at) * (more ? 1 : -1);
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], p = v(a), q = v(b); if (p >= 0) out.push(a); if (p >= 0 !== q >= 0) { const t = p / (p - q); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
  return out;
}
export class Curl {
  constructor(canvas) { this.c = canvas; }
  /** axis: 'y'면 아래에서 위로, 'x'면 오른쪽에서 왼쪽으로 */
  size(w, h, axis) { this.w = w; this.h = h; this.axis = axis; const d = Math.min(2, devicePixelRatio || 1); this.d = d; this.c.width = Math.round(w * d); this.c.height = Math.round(h * d); this.full = axis === 'y' ? h : w; this.dirty = false; }
  wipe() { if (this.dirty) { this.c.getContext('2d').setTransform(1, 0, 0, 1, 0, 0); this.c.getContext('2d').clearRect(0, 0, this.c.width, this.c.height); this.dirty = false; } }
  /** 접힌 자리가 모서리에서 px만큼 들어온 상태의 p */
  rest(px) { return px / (this.reach(0) + this.R * 1.7); }
  get R() { return clamp(this.full * 0.085, 34, 92); }
  tilt(p) { return 0.78 * (1 - ease(clamp(p / 0.42, 0, 1))) + 0.045 * (1 - p); }
  dir(p) { const a = this.tilt(p); return this.axis === 'y' ? [Math.sin(a), Math.cos(a)] : [Math.cos(a), Math.sin(a)]; }
  reach(p) { const n = this.dir(p); return this.w * n[0] + this.h * n[1]; }
  /** p(0 펼침, 1 다 넘어감)만큼 넘긴 모습. 앞장에 씌울 clip-path를 돌려줍니다. */
  draw(p, tone, seed = 1) {
    const { w, h, R } = this, x = this.c.getContext('2d'), n = this.dir(p), t = [n[1], -n[0]], L = this.reach(p), f = L - p * (L + R * 1.7), r = Math.min(R, (L - f) * 0.15), page = [[0, 0], [w, 0], [w, h], [0, h]];
    this.wipe(); x.setTransform(this.d, 0, 0, this.d, 0, 0);
    const D = 2300, cx = w / 2, cy = h / 2, split = (q) => { const v = q[0] * n[0] + q[1] * n[1], u = q[0] * t[0] + q[1] * t[1]; return [u, v]; };
    const roll = (q) => { const [u, v] = split(q), s = v - f, a = s / r, up = a < Math.PI ? r * (1 - Math.cos(a)) : 2 * r, to = a < Math.PI ? f + r * Math.sin(a) : f - (s - Math.PI * r), k = 1 + up / D, X = u * t[0] + to * n[0], Y = u * t[1] + to * n[1]; return [cx + (X - cx) * k, cy + (Y - cy) * k]; };
    const part = slice(page, n, f + (r * Math.PI) / 2, true), front = slice(page, n, f + 1, false);
    if (part.length > 2) {
      this.dirty = true;
      const flap = []; part.forEach((a, i) => { const b = part[(i + 1) % part.length], m = Math.max(2, Math.min(36, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 26))); for (let k = 0; k < m; k++) flap.push(roll([a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m])); });
      const trace = () => { x.beginPath(); flap.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); }, along = (a, b) => x.createLinearGradient(n[0] * a, n[1] * a, n[0] * b, n[1] * b), lift = Math.min(1, r / R);
      // 아랫장에 지는 그림자
      const wide = 26 + 90 * lift, g = along(f + r, f + r + wide); g.addColorStop(0, `rgba(0,0,0,${0.34 * lift + 0.08})`); g.addColorStop(0.4, `rgba(0,0,0,${0.12 * lift})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      const under = slice(page, n, f, true); x.fillStyle = g; x.beginPath(); under.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.fill();
      // 들린 종이가 앞면에 드리우는 그림자
      x.lineJoin = 'round'; x.strokeStyle = 'rgba(0,0,0,.034)'; trace(); for (let k = 1; k < 7; k++) { x.lineWidth = k * 13 * lift; x.stroke(); }
      // 막 들리기 시작한 앞면. 접힌 자리와 종이 끝 사이에 조금 보입니다.
      const face = slice(slice(page, n, f - 1, true), n, f + (r * Math.PI) / 2, false);
      if (face.length > 2) { const q = []; face.forEach((a, i) => { const b = face[(i + 1) % face.length]; for (let k = 0; k < 14; k++) q.push(roll([a[0] + ((b[0] - a[0]) * k) / 14, a[1] + ((b[1] - a[1]) * k) / 14])); }); x.beginPath(); q.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fillStyle = tone.bg; x.fill(); const z = along(f, f + r); z.addColorStop(0, 'rgba(0,0,0,0)'); z.addColorStop(1, 'rgba(0,0,0,.34)'); x.fillStyle = z; x.fill(); }
      trace(); x.fillStyle = tone.back; x.fill();
      x.save(); x.clip();
      // 뒷면에 비치는 줄
      if (tone.rule) {
        x.strokeStyle = tone.rule; x.lineWidth = 1.5; x.beginPath();
        for (let y = 36, i = 0; y < h; y += 40, i++) { let on = false; for (let k = 0; k <= 24; k++) { const q = [(w * k) / 24, y + noise(k * 0.6 + i * 9, 5) * 2], v = q[0] * n[0] + q[1] * n[1]; if (v < f + (r * Math.PI) / 2) { on = false; continue; } const [a, b] = roll(q); on ? x.lineTo(a, b) : x.moveTo(a, b); on = true; } }
        x.stroke();
      }
      const s = along(f + r, f - r * 1.5); s.addColorStop(0, `rgba(0,0,0,${tone.dark ? 0.6 : 0.36})`); s.addColorStop(0.16, `rgba(0,0,0,${tone.dark ? 0.3 : 0.15})`); s.addColorStop(0.42, 'rgba(255,255,255,.14)'); s.addColorStop(0.66, 'rgba(255,255,255,.05)'); s.addColorStop(1, 'rgba(0,0,0,.05)');
      x.fillStyle = s; x.fillRect(-200, -h, w + 400, h * 3);
      // 말린 자리의 빗금
      if (r > 9) {
        const us = part.map((q) => split(q)[0]), a = Math.min(...us), b = Math.max(...us); x.strokeStyle = tone.line; x.lineWidth = 1.9; x.lineCap = 'round'; x.globalAlpha = 0.62; x.beginPath();
        for (let u = a + 6, i = 0; u < b; u += 13 + noise(i * 0.7, 3) * 5, i++) { const e = f + r - 3, l = r * (0.24 + 0.22 * Math.abs(noise(i * 0.37, 11)) + 0.12 * noise(i * 0.05, 4)); x.moveTo(u * t[0] + e * n[0], u * t[1] + e * n[1]); x.lineTo((u + 5) * t[0] + (e - l) * n[0], (u + 5) * t[1] + (e - l) * n[1]); }
        x.stroke(); x.globalAlpha = 1;
      }
      x.restore();
      line(x, flap, 4.4, seed, { close: true, color: tone.line, shake: 1.2 });
    }
    return front.length > 2 ? `polygon(${front.map(([a, b]) => `${a.toFixed(1)}px ${b.toFixed(1)}px`).join(',')})` : 'polygon(0 0,0 0,0 0)';
  }
}
export { INK };
