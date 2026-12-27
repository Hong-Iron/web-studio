/** 만화 편수에 맞춰 칸을 나눕니다. 단위는 가로 100, 세로 58. 표지가 있는 첫 장에는 여섯 편, 그다음 장부터 여덟 편씩 들어갑니다. */
const FIRST = [[], ['b', 'r'], ['b', 'br'], ['b', 'bb'], ['bb', 'bb'], ['bb', 'bbb'], ['bbb', 'bbb']], NEXT = [[], ['b', 'r'], ['bb', 'r'], ['bbb', 'r'], ['bb', 'bb'], ['bb', 'bbb'], ['bbb', 'bbb'], ['bbb', 'bbbb'], ['bbbb', 'bbbb']];
export function split(list) { const out = [list.slice(0, 6)]; for (let i = 6; i < list.length; i += 8) out.push(list.slice(i, i + 8)); return out; }
export function frames(n, first) {
  const rows = (first ? FIRST : NEXT)[n], x0 = first ? 42.5 : 3, W = 97 - x0, top = 1.8, H = 53.6, gap = 2.1, tall = rows.length === 2 && rows[0].length < rows[1].length ? [0.54, 0.46] : rows.length === 2 && rows[1] === 'r' ? [0.66, 0.34] : [0.5, 0.5], out = []; let y = top;
  rows.forEach((row, i) => {
    const h = rows.length === 1 ? H : (H - gap) * tall[i], k = [...row].map((_, j) => (row.length === 1 ? 1 : (i + j) % 2 ? 0.92 : 1.08)), sum = k.reduce((a, b) => a + b), free = W - gap * (row.length - 1); let x = x0;
    [...row].forEach((c, j) => { const w = (free * k[j]) / sum; out.push({ run: c === 'r', x, y, w, h, book: Math.min(h * 0.78, w * 0.86) }); x += w + gap; }); y += h + gap;
  });
  return out;
}
