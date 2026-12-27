/** 공책에서만 하는 일: 글자를 줄 위에 앉히기, 손가락으로 볼 때 책 펼치기 */
import { life } from './life.js';
const pen = document.createElement('canvas').getContext('2d'), low = new Map();
/** 글꼴마다 글자 아래쪽이 기준선에서 얼마나 내려오는지 */
function descent(cs) {
  const f = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  if (!low.has(f)) { pen.font = f; low.set(f, pen.measureText('가').fontBoundingBoxDescent); }
  return low.get(f);
}
const LINES = '.rt, .b-text :is(h1, h2, h3, blockquote), .b-title :is(h1, h2, h3), .b-meta .meta';
/** 줄에 가장 가까운 자리로 글자를 조금씩 옮깁니다. 배치는 그대로 두고 보이는 자리만 바꿉니다. */
export function settle(root = document) {
  const gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--row'));
  const run = () => {
    const moves = [], r = document.createRange();
    for (const el of (root.body || root).querySelectorAll(LINES)) {
      const t = document.createTreeWalker(el, 4); let n = t.nextNode(); while (n && !n.data.trim()) n = t.nextNode();
      if (!n) continue;
      r.setStart(n, 0); r.setEnd(n, 1);
      const b = r.getBoundingClientRect(), sheet = el.closest('.sec[data-paper=white], .sec[data-paper=black]') || document.body;
      if (!b.height) continue;
      const base = b.bottom - descent(getComputedStyle(n.parentElement)) - (parseFloat(el.dataset.sit) || 0) - sheet.getBoundingClientRect().top;
      let d = (((gap - 7 - base) % gap) + gap) % gap; if (d > gap / 2) d -= gap;
      moves.push([el, d]);
    }
    for (const [el, d] of moves) { el.dataset.sit = d.toFixed(1); el.style.translate = `0 ${d.toFixed(1)}px`; }
  };
  if (!gap) return;
  run();
  if (document.documentElement.classList.contains('editing')) return;
  document.fonts?.ready.then(() => { low.clear(); run(); });
  let w = 0, last = document.body.offsetHeight; const eye = new ResizeObserver(() => { clearTimeout(w); w = setTimeout(() => { if (document.body.offsetHeight !== last) { last = document.body.offsetHeight; run(); } }, 120); });
  eye.observe(document.body);
  life.signal.addEventListener('abort', () => eye.disconnect());
}
/** 마우스가 없는 기기에서는 화면 가운데로 온 책이 저절로 펼쳐집니다. */
export function mountBooks(root) {
  const books = [...root.querySelectorAll('.book')];
  if (!books.length || matchMedia('(hover: hover)').matches) return;
  const eye = new IntersectionObserver((l) => l.forEach((e) => e.target.classList.toggle('open', e.isIntersecting)), { rootMargin: '-32% 0px -32% 0px' });
  books.forEach((b) => eye.observe(b));
  life.signal.addEventListener('abort', () => eye.disconnect());
}
