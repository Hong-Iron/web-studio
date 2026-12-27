/** 그림이 놓이는 자리. 가로 100, 세로 58로 나눈 칸에서 왼쪽 위와 너비, 기울기를 정합니다. */
// 여덟 점일 때의 자리 [x, y, 너비, 기울기, 높이]. 그림이 자리보다 길쭉하면 높이에 맞춰 줄입니다.
const DARK = [[31, 4, 15.6, -2, 21.9], [77, 27.5, 14.8, 2, 21.1], [54, 26, 15.2, -1.5, 21.4], [77.5, 3.5, 14.6, 1.5, 14.8], [51.5, 4.5, 20.5, 1.2, 14.5], [5, 20.5, 15.5, 2, 15.7], [26.5, 36.5, 21, -1.2, 15.6], [9, 40.5, 9.6, -2.2, 12.9]];
const LIGHT = [[5, 4.5, 23, -3, 16], [34, 3.5, 13, 2.4, 16.7], [53, 5, 17, -2, 12.9], [77, 6, 16.5, 3, 12.6], [30, 28, 12.6, -2.6, 15.9], [48, 26, 20, 1.6, 13.5], [75, 27, 17, -2.4, 13.2], [60, 41, 11.6, 3, 11.8]];
const TILT = [-2.2, 1.8, -1.4, 2.4, 1.2, -2.6, 1.6, -1.2], OFF = [[-0.4, -0.5], [0.5, 0.6], [0.2, -0.3], [-0.5, 0.4]];
/** 줄마다 [x, y, 너비, 높이, 몇 칸] */
const rows = (n, first, dark) => {
  if (!first) return n < 4 ? [[5, 5, 90, 47, n]] : [[4, 5, 92, 24, Math.ceil(n / 2)], [4, 31, 92, 24, Math.floor(n / 2)]];
  if (dark) return n < 3 ? [[34, 4, 61, 50, n]] : n === 3 ? [[5, 17, 90, 37, 3]] : [[34, 3, 62, 26, n < 6 ? 2 : 3], [5, 30.5, 90, 25, n - (n < 6 ? 2 : 3)]];
  return n < 4 ? [[5, 3, 90, 34, n]] : [[4, 3, 92, 23, Math.min(4, n - 1)], [30, 29, 46, 25, n - Math.min(4, n - 1)]];
};
/** ratios: 그림마다의 가로/세로 */
export function spots(ratios, first, dark) {
  const n = ratios.length, cells = n === 8 && first ? (dark ? DARK : LIGHT) : rows(n, first, dark).flatMap(([x, y, w, h, k]) => Array.from({ length: k }, (_, i) => { const c = w / k, W = Math.min(34, c * 0.84), t = h - 6; return [x + c * i + (c - W) / 2, y + 0.8, W, null, t]; })).map((c, i) => [c[0] + OFF[i % 4][0], c[1] + OFF[i % 4][1], c[2], TILT[i % 8], c[4]]);
  return cells.slice(0, n).map(([x, y, w, r, h], i) => { const W = Math.min(w, h * ratios[i]); return { x: +(x + (w - W) / 2).toFixed(2), y: +(y + (n === 8 && first ? 0 : Math.max(0, (h - W / ratios[i]) / 2))).toFixed(2), w: +W.toFixed(2), r }; });
}
export const chunks = (list, n) => { const out = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out.length ? out : [[]]; };
