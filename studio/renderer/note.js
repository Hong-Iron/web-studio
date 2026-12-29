/** 가운데 화면의 공책. 사이트와 같은 코드로 그리고, 고르기·옮기기·글쓰기를 맡습니다. */
import { drawNote, noteOf, BASE, isNote } from '/engine/note/page.js';
import { S, common, items, edit, commit, onBook } from './state.js';
import { clean } from './canvas.js';

const frame = document.getElementById('book');
let D, W, api = null, stop = null, last = '', writing = null, zoom = 1, slip = false, onPick = () => {}, onOpen = () => {}, keys = () => {}, loading = null, mode = false, dragging = false, stale = false;
export const el = frame, frameDoc = () => D, isWriting = () => !!writing, sheet = () => api?.at || '';

export function setup(o) { onPick = o.pick; onOpen = o.open; keys = o.keys; }
/** 화면을 처음 열거나 다시 읽습니다. */
function load() {
  mode = S.trying; stale = false;
  return (loading = new Promise((ok) => {
    const f = (e) => {
      if (e.source !== frame.contentWindow || e.data !== 'preview-ready') return;
      removeEventListener('message', f); W = frame.contentWindow; D = frame.contentDocument; api = stop = writing = loading = null; last = ''; slip = false;
      D.documentElement.style.setProperty('--zoom', zoom); D.documentElement.classList.toggle('editing', !mode); wire(); ok();
    };
    addEventListener('message', f);
    if (frame.getAttribute('src')) frame.contentWindow.location.replace('note.html'); else frame.src = 'note.html';
  }));
}
const context = () => ({
  common: common(), edit: !S.trying, items: (k) => items(k).filter((x) => !x.draft),
  pages: Object.keys(S.docs).filter((k) => k.startsWith('page/')).map((k) => S.docs[k]),
  url: (p = '') => `/${String(p).replace(/^\//, '')}`, media: (p) => (/^https?:/.test(p) ? p : `/media/${p}`),
  img: (n) => (S.sizes[n] ? { src: `/images/${encodeURIComponent(n)}`, ...S.sizes[n] } : null),
  logo: { src: '/engine/assets/logo.webp' },
});
const shelf = () => S.key.slice(5);
export async function draw() {
  if (loading) await loading; else if (!D || stale || mode !== S.trying) await load();
  if (!onBook() || writing || dragging) return;
  const n = drawNote(context()), mark = n.html + ('still' in n.data);
  if (mode && last && mark !== last) await load();
  const b = D.body.dataset;
  D.getElementById('look').textContent = n.css; b.tones = n.data.tones; b.speed = n.data.speed; if (n.data.still === undefined) delete b.still; else b.still = ''; if (n.data.sound) b.sound = n.data.sound; else delete b.sound;
  D.title = common().name; Object.assign(D.documentElement.dataset, { root: '/', here: W.location.pathname });
  // 글과 그림이 그대로면 색과 종이만 바꿉니다.
  if (mark !== last) {
    const at = api && sheetOf(api.at) === shelf() ? api.at : shelf(), y = scrollers().map((e) => e.scrollTop);
    stop?.abort(); stop = new AbortController(); last = mark; D.getElementById('book').innerHTML = n.html;
    if (mode) { W.history.replaceState(null, '', `${W.location.pathname}${at === 'home' ? '' : `#${at}`}`); W.engine.start({ open: (u) => onOpen(new URL(u).pathname) }); return; }
    api = W.engine.start({ edit: true, at, signal: stop.signal });
    scrollers().forEach((e, i) => (e.scrollTop = y[i] || 0));
    if (slip) api.slip(true);
  } else api?.refresh();
  if (api && sheetOf(api.at) !== shelf()) api.show(shelf());
  box();
}
const scrollers = () => [...D.querySelectorAll('.leaf:not(#item) .area')];
const sheetOf = (id) => D.getElementById(id)?.dataset.shelf || '';
/** 그 장을 폅니다. 한 갈래가 여러 장이면 몇째 장인지까지 정할 수 있습니다. */
export function show(id = shelf()) {
  if (!api || S.trying) return;
  peekSlip(false); if (sheetOf(api.at) !== id.replace(/-\d+$/, '') || id !== shelf()) api.show(id); box();
}
export function peekSlip(v = !slip) { slip = v; api?.slip?.(v); }
export const slipOpen = () => slip;
export const sheets = (k) => (D ? [...D.querySelectorAll(`.leaf[data-shelf="${k}"]`)].map((l) => l.id) : []);
export function resize(z) { zoom = z; if (D) { D.documentElement.style.setProperty('--zoom', z); requestAnimationFrame(box); } }
export async function reset() { await load(); await draw(); }
/** 다른 화면으로 갈 때 움직임을 멈춥니다. */
export function rest() { if (api) { stop.abort(); api = stop = null; last = ''; slip = false; } else if (mode) stale = true; }

/* ---------- 고르기 ---------- */
const part = (id) => D?.querySelector(`[data-part="${CSS.escape(id)}"]`);
const NAME = { cover: '만화책 표지' };
function put(b, t, spot) { if (!t) return (b.hidden = true); const r = (spot || t).getBoundingClientRect(); b.hidden = false; Object.assign(b.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` }); }
export const movable = (id) => S.view === 'pc' && /^item:(portfolio|sketchbook)\//.test(id || '');
export function box() {
  if (!D) return;
  const p = D.getElementById('pick-box'), t = !S.trying && !writing && S.sel && part(S.sel);
  put(p, t); if (!t) return;
  p.firstElementChild.textContent = NAME[S.sel] || S.docs[S.sel.replace(':', '/')]?.title || '작품'; p.lastElementChild.hidden = !movable(S.sel);
}
export function pick(id) { S.sel = id; const t = id && part(id), l = t?.closest('.leaf'); if (l && api && l.id !== api.at) api.show(l.id); if (t && S.view === 'mobile') t.scrollIntoView({ block: 'nearest' }); box(); onPick(id); }

/* ---------- 자리 ---------- */
const r2 = (v) => Math.round(v * 100) / 100;
const place = (id) => { const s = part(id).style, g = (k) => parseFloat(s.getPropertyValue(k)); return { x: g('--x'), y: g('--y'), w: g('--w'), r: g('--r') }; };
export const spotOf = (id) => (part(id) ? place(id) : { x: 0, y: 0, w: 20, r: 0 });
export function setSpot(id, v, live) {
  const now = { ...spotOf(id), ...v }, li = part(id);
  edit(() => { const n = (common().note ??= {}); (n.spots ??= {})[id.slice(5)] = Object.fromEntries(Object.entries(now).map(([k, x]) => [k, r2(x)])); }, { live, look: true });
  for (const k of ['x', 'y', 'w']) li?.style.setProperty(`--${k}`, now[k]); li?.style.setProperty('--r', `${now.r}deg`); box();
}
export function nudge(dx, dy) { if (!movable(S.sel) || !part(S.sel)) return false; const s = spotOf(S.sel); setSpot(S.sel, { x: s.x + dx, y: s.y + dy }); return true; }
function drag(e, grip) {
  const id = S.sel, t = part(id), u = t.parentElement.closest('.comp').getBoundingClientRect().width / 100, from = place(id), at = [e.clientX, e.clientY]; let moved = false;
  const move = (ev) => {
    const dx = (ev.clientX - at[0]) / u, dy = (ev.clientY - at[1]) / u;
    if (!moved && Math.hypot(ev.clientX - at[0], ev.clientY - at[1]) * zoom < 4) return;
    dragging = moved = true; D.documentElement.classList.add('dragging');
    setSpot(id, grip ? { w: Math.max(5, Math.min(60, from.w + dx)) } : { x: Math.max(-4, Math.min(100 - from.w * 0.4, from.x + dx)), y: Math.max(-2, Math.min(54, from.y + dy)) }, true);
  };
  const up = () => { for (const [k, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) D.removeEventListener(k, f); D.documentElement.classList.remove('dragging'); dragging = false; if (moved) { commit(); last = ''; draw(); onPick(S.sel); } };
  for (const [k, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) D.addEventListener(k, f);
}

/* ---------- 글 바로 고치기 ---------- */
/** note 안의 자리에 값을 넣습니다. 배열은 처음 값을 옮겨 적은 뒤에 고칩니다. */
export function setIn(path, v) {
  const keys = path.split('.'), end = keys.pop(); let o = (common().note ??= {}), b = BASE;
  for (const k of keys) { b = b?.[k]; o = o[k] ??= Array.isArray(b) ? [...b] : {}; }
  if (v === undefined) delete o[end]; else o[end] = v;
}
export const getIn = (path) => path.split('.').reduce((o, k) => o?.[k], noteOf(common()));
function write(e, at) {
  if (writing) stopWriting();
  const rich = 'rich' in e.dataset; writing = { e, rich, path: e.dataset.set };
  e.contentEditable = rich ? 'true' : 'plaintext-only'; e.focus(); D.execCommand('defaultParagraphSeparator', false, 'p');
  const s = W.getSelection(); if (rich && at) { const r = D.caretRangeFromPoint(at.x, at.y); if (r && e.contains(r.startContainer)) { s.removeAllRanges(); s.addRange(r); } } else s.selectAllChildren(e);
  e.addEventListener('input', typed); e.addEventListener('keydown', enter); box();
}
const enter = (e) => { if (e.key === 'Enter' && !writing?.rich) { e.preventDefault(); stopWriting(); } };
function typed() { const { e, rich, path } = writing; const v = rich ? clean(e) : e.textContent.replace(/\s+/g, ' ').trim(); edit(() => setIn(path, v || !path.endsWith('.name') ? v : undefined), { live: true, look: true }); }
export function stopWriting() {
  if (!writing) return; const { e } = writing; typed(); e.removeEventListener('input', typed); e.removeEventListener('keydown', enter); e.contentEditable = 'false'; writing = null; commit(); last = ''; draw(); onPick(S.sel);
}

/* ---------- 마우스 ---------- */
function wire() {
  D.addEventListener('keydown', (e) => keys(e));
  D.addEventListener('click', (e) => {
    const a = e.target.closest('a'), inner = a?.getAttribute('href') || '';
    if (S.trying) { if (/^(https?:|mailto:)/.test(inner)) { e.preventDefault(); window.studio.open(inner); } return; }
    e.preventDefault(); if (writing?.e.contains(e.target)) return;
    if (e.target.closest('.shut') || e.target.id === 'about') return peekSlip(false), onPick(S.sel);
    if (e.target.closest('.me')) { peekSlip(true); return onPick(null); }
    if (e.target.closest('.corner') && api?.next) return turn(api.next);
    const t = a?.closest('.tabs, .prev'); if (!t && !a?.closest('.end')) return;
    if (a.dataset.to) return sheets(a.dataset.to).length ? turn(a.dataset.to) : onOpen(`/${a.dataset.to}`); if (inner.startsWith('#')) turn(inner.slice(1));
  }, true);
  D.addEventListener('cancel', () => { slip = false; }, true);
  D.addEventListener('dragstart', (e) => e.preventDefault());
  D.addEventListener('dblclick', (e) => { if (S.trying) return; const t = e.target.closest('[data-set]') || D.elementsFromPoint(e.clientX, e.clientY).find((x) => x.dataset?.set); if (t && !t.isContentEditable) return write(t, { x: e.clientX, y: e.clientY }); const p = e.target.closest('[data-part^="item:"]'); if (p && !writing) onOpen(`/${p.dataset.part.slice(5)}`); });
  D.addEventListener('pointerover', (e) => put(D.getElementById('hover-box'), S.trying || writing ? null : e.target.closest('[data-part], [data-set]')));
  D.addEventListener('pointerleave', () => put(D.getElementById('hover-box'), null));
  D.addEventListener('scroll', () => { box(); D.getElementById('hover-box').hidden = true; }, true);
  D.addEventListener('paste', (e) => { if (writing) { e.preventDefault(); D.execCommand('insertText', false, e.clipboardData.getData('text/plain')); } });
  D.addEventListener('pointerdown', (e) => {
    if (S.trying || e.button || writing?.e.contains(e.target)) return; if (writing) stopWriting();
    if (e.target.hasAttribute('data-grip')) return drag(e, true);
    if (e.target.closest('#about, .tabs, .prev, .corner, .me, .end')) return;
    const p = e.target.closest('[data-part]'); if (!p) { if (S.sel) pick(null); return; }
    if (S.sel !== p.dataset.part) pick(p.dataset.part);
    if (movable(S.sel)) { e.preventDefault(); W.focus(); drag(e, false); }
  });
}
function turn(id) { const k = sheetOf(id); if (k !== shelf()) onOpen(`/#${id}`); else { S.sel = null; api.show(id); box(); onPick(null); } }
export { turn, isNote };
