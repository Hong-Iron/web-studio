/** 가운데 화면: 실제 사이트와 같은 렌더러로 그리고, 고르기·옮기기·크기·글쓰기를 맡습니다. */
import { drawSections, styles, themeCss, floatOf, popOf, esc } from '/engine/lib/render.js';
import { themeOf, noteOf } from '/engine/note/page.js';
import { S, doc, common, isItem, itemInfo, items, allSections, find, contains, edit, commit, note, onBook } from './state.js';
import * as N from './note.js';
import { NAMES, block, fresh } from './parts.js';
import { h } from './ui.js';

const frame = document.getElementById('canvas'), fit = document.getElementById('fit'), stage = document.getElementById('stage');
let D, W, zoom = 1, onPick = () => {}, onOpen = () => {}, art = {}, writing = null;
const el = (id) => D.getElementById(`b-${id}`);
const size = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok({ src, w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => ok(null); i.src = src; });

function ready() {
  return new Promise((ok) => {
    const f = (e) => { if (e.source === frame.contentWindow && e.data === 'preview-ready') { removeEventListener('message', f); ok(); } };
    addEventListener('message', f);
  });
}
let keys = () => {};
export async function boot({ pick, open, keys: k }) {
  keys = k;
  onPick = pick; onOpen = open;
  N.setup({ pick, open, keys });
  if (!frame.contentWindow.engine) await ready();
  art.logo = await size('/engine/assets/logo.webp');
  wire();
  new ResizeObserver(resize).observe(stage);
  resize();
}
export function context() {
  const it = isItem() ? itemInfo() : null, slug = it ? it.collection : doc().slug;
  return {
    common: common(), item: it, here: slug, edit: !S.trying,
    items: (c) => items(c).filter((x) => !x.draft || (it && x.id === it.id)),
    url: (p = '') => `/${String(p).replace(/^\//, '')}`,
    media: (p) => (/^https?:/.test(p) ? p : `/media/${p}`),
    img: (n) => (S.sizes[n] ? { src: `/images/${encodeURIComponent(n)}`, ...S.sizes[n] } : null),
    logo: art.logo,
  };
}
const paper = () => (isItem() ? doc().paper || (S.key.includes('/portfolio/') ? 'black' : 'white') : doc().paper || 'white');
const theme = () => themeOf(common());
export function look() {
  if (onBook()) return N.draw();
  D.getElementById('look').textContent = themeCss(theme(), (p) => `/media/${p}`) + styles(allSections());
  D.documentElement.dataset.paper = paper();
  D.querySelectorAll('.blot').forEach((e) => e.blot?.refresh());
  W.engine.refreshDoodles();
  box();
}
/** 공책의 장은 공책 화면에, 작품과 다른 페이지는 블록 화면에 그립니다. */
function side() {
  const b = onBook(); if (frame.hidden !== b) { frame.hidden = b; N.el.hidden = !b; }
  if (!b) N.rest(); resize();
}
export function draw() {
  side();
  if (onBook()) return N.draw();
  if (writing) return look();
  const c = context(), t = theme(), put = (k, v) => { if (v) D.body.dataset[k] = v; else delete D.body.dataset[k]; };
  put('float', floatOf(t, doc(), c.img)); put('pop', t.spill?.on && t.spill.kind === 'doodle' && popOf(t.spill)); put('ink', t.spill?.on && t.spill.kind !== 'doodle' && t.spill.colors.join('|'));
  look();
  D.documentElement.toggleAttribute('data-note', note());
  D.getElementById('p-header').innerHTML = note() ? '<a class="to-note" href="/#' + (isItem() ? S.key.split('/')[1] : '') + '"><svg viewBox="0 0 12 22" width="10" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2C7 6 4 8.5 2 11c3 3 5 5.5 8 9" /></svg>' + esc((isItem() && noteOf(common()).leaves[S.key.split('/')[1]].name) || '공책') + '</a>' : drawSections(common().header, c);
  D.getElementById('p-main').innerHTML = drawSections(doc().sections, c);
  D.getElementById('p-footer').innerHTML = note() ? '' : drawSections(common().footer, c);
  if (!S.trying) {
    const hidden = (l) => l.forEach((b) => { const e = el(b.id); if (e && (S.view === 'pc' ? b.s?.hide : b.m?.hide)) { e.classList.add('off'); e.style.display = b.type === 'group' ? 'flex' : b.type === 'section' ? 'block' : 'block'; } if (b.children) hidden(b.children); });
    hidden(allSections());
    W.engine.mountAll(D);
  }
  box();
}
export function resize() {
  const w = S.view === 'pc' ? 1440 : 390, room = stage.clientWidth - 32, full = stage.clientHeight - 32, book = onBook();
  zoom = Math.min(1, room / w, book ? full / 700 : 1);
  // 공책은 한 화면에 한 장이라 실제 화면과 비슷한 높이로 봅니다.
  const tall = book ? Math.min(full, Math.round((S.view === 'pc' ? 900 : 844) * zoom)) : full;
  for (const f of [frame, N.el]) Object.assign(f.style, { width: `${w}px`, height: `${Math.round(tall / zoom)}px`, transform: `scale(${zoom})` });
  N.resize(zoom);
  fit.style.width = `${Math.floor(w * zoom)}px`;
  fit.style.height = `${tall}px`;
  if (D) { D.documentElement.style.setProperty('--zoom', zoom); requestAnimationFrame(box); }
}
/** 실제처럼 보기: 편집 표시를 걷고 움직임과 소리를 켭니다. */
export async function setTry(on) {
  stopWriting();
  S.trying = on; side();
  if (onBook()) return N.reset();
  const wait = ready();
  frame.contentWindow.location.reload();
  await wait;
  wire();
  D.documentElement.style.setProperty('--zoom', zoom);
  if (on) { D.documentElement.classList.remove('editing'); D.documentElement.classList.add('js'); }
  draw();
  D.documentElement.toggleAttribute('data-note', note());
  if (on) W.engine.start(doc().sound?.src ? { ...doc().sound, src: `/media/${doc().sound.src}` } : null);
}
export const play = (id) => { const e = el(id); if (e?.dataset.anim) W.engine.playAnim(e); };
/** 페이지를 넘기는 움직임을 다른 페이지로 갔다가 돌아오며 보여 줍니다. 편집하던 페이지는 바뀌지 않습니다. */
export async function playLeap() {
  if (S.trying || note()) return;
  const key = S.key, other = key === 'page/home' ? Object.keys(S.docs).find((k) => k.startsWith('page/') && !/home|404/.test(k)) : 'page/home', o = common().theme.leap;
  if (!other) return;
  stopWriting(); if (S.sel) pick(null);
  const show = (k) => () => { if (S.key !== key) return; S.key = k; try { draw(); } finally { S.key = key; } };
  try {
    await W.engine.demo(o, show(other), false);
    await new Promise((ok) => setTimeout(ok, 500));
    await W.engine.demo(o, show(key), true);
  } finally { draw(); }
}
export function scrollTo(id) { const e = id && el(id); if (e) e.scrollIntoView({ block: 'nearest', behavior: 'instant' }); }
export const toTop = () => (onBook() ? N.show() : W.scrollTo(0, 0));

/* ---------- 고르기 표시 ---------- */
function put(boxEl, target) {
  if (!target) return (boxEl.hidden = true);
  const r = target.getBoundingClientRect();
  boxEl.hidden = false;
  Object.assign(boxEl.style, { left: `${r.left + W.scrollX}px`, top: `${r.top + W.scrollY}px`, width: `${r.width}px`, height: `${r.height}px` });
}
export function box() {
  if (onBook()) return N.box();
  if (!D) return;
  const p = D.getElementById('pick-box'), hit = !S.trying && S.sel && find(S.sel);
  put(p, hit && el(S.sel));
  if (!hit) return;
  p.firstElementChild.textContent = NAMES[hit.b.type];
  p.lastElementChild.hidden = hit.b.type === 'section' || !!writing;
}
const idOf = (t) => t?.closest?.('.b, .sec')?.id?.slice(2) || null;
export function pick(id) { if (onBook()) return N.pick(id); if (writing && writing.id !== id) stopWriting(); S.sel = id; box(); onPick(id); }

/* ---------- 글 바로 고치기 ---------- */
const OK = { B: [], STRONG: [], I: [], EM: [], U: [], S: [], BR: [], P: [], UL: [], OL: [], LI: [], A: ['href'], SPAN: [] };
export function clean(root) {
  const box = document.createElement('div');
  const copy = (from, to) => from.childNodes.forEach((n) => {
    if (n.nodeType === 3) return to.append(n.data);
    if (n.nodeType !== 1) return;
    let tag = n.tagName === 'DIV' ? 'P' : n.tagName === 'STRIKE' ? 'S' : n.tagName === 'FONT' ? 'SPAN' : n.tagName;
    if (!OK[tag]) return copy(n, to);
    const e = document.createElement(tag);
    if (tag === 'A') { const u = n.getAttribute('href') || ''; if (/^(https?:|mailto:|\/|#)/i.test(u)) { e.setAttribute('href', u); if (/^http/i.test(u)) e.rel = 'noopener'; } }
    const color = n.getAttribute('color') || n.style.color;
    if (color && /^[#a-z0-9(),.\s-]+$/i.test(color)) e.style.color = color;
    copy(n, e);
    if (tag === 'SPAN' && !e.getAttribute('style')) to.append(...e.childNodes); else to.append(e);
  });
  copy(root, box);
  return box.innerHTML;
}
export function write(id, at) {
  if (S.trying) return;
  const e = el(id)?.querySelector('[data-edit]'), hit = find(id);
  if (!e || !hit || idOf(e) !== id) return;
  if (writing) stopWriting();
  writing = { id, e, key: e.dataset.edit, rich: e.dataset.edit === 'html' };
  e.contentEditable = writing.rich ? 'true' : 'plaintext-only';
  e.focus();
  D.execCommand('defaultParagraphSeparator', false, 'p');
  if (at) { const r = D.caretRangeFromPoint(at.x, at.y); if (r && e.contains(r.startContainer)) { const s = W.getSelection(); s.removeAllRanges(); s.addRange(r); } }
  else { const s = W.getSelection(); s.selectAllChildren(e); }
  e.addEventListener('input', typed);
  bar();
  box();
}
function typed() {
  const { id, e, key, rich } = writing, hit = find(id);
  if (!hit) return;
  edit(() => {
    if (key[0] === '@') doc()[key.slice(1)] = e.textContent;
    else hit.b[key] = rich ? clean(e) : e.textContent;
  }, { live: true, look: true });
}
export function stopWriting() {
  N.stopWriting();
  if (!writing) return;
  const { e } = writing;
  typed();
  e.removeEventListener('input', typed);
  e.contentEditable = 'false';
  writing = null;
  document.getElementById('format')?.remove();
  commit();
  draw();
}
function bar() {
  document.getElementById('format')?.remove();
  if (!writing.rich) return;
  const cmd = (c, v) => () => { frame.contentWindow.focus(); D.execCommand('styleWithCSS', false, c === 'foreColor'); D.execCommand(c, false, v); typed(); };
  const keep = (e) => e.preventDefault(), many = find(writing.id).b.tag === 'p' || find(writing.id).b.tag === 'list' || !find(writing.id).b.tag;
  const link = h('input', { type: 'text', placeholder: '주소 붙여넣고 Enter', hidden: true, style: 'width:190px;height:30px;padding:4px 8px' });
  let range = null;
  const b = h('div', { id: 'format' },
    h('button', { onmousedown: keep, onclick: cmd('bold'), title: '굵게', style: 'font-weight:700' }, '굵게'),
    h('button', { onmousedown: keep, onclick: cmd('underline'), style: 'text-decoration:underline' }, '밑줄'),
    h('button', { onmousedown: keep, onclick: cmd('strikeThrough'), style: 'text-decoration:line-through' }, '취소선'),
    h('input', { type: 'color', title: '글자 색', value: '#e23b2e', onmousedown: () => { const s = W.getSelection(); range = s.rangeCount ? s.getRangeAt(0).cloneRange() : null; }, onchange: (e) => { const s = W.getSelection(); if (range) { s.removeAllRanges(); s.addRange(range); } cmd('foreColor', e.target.value)(); } }),
    many && h('button', { onmousedown: keep, onclick: cmd('insertUnorderedList') }, '목록'),
    h('button', { onmousedown: keep, onclick: () => { const s = W.getSelection(); range = s.rangeCount ? s.getRangeAt(0).cloneRange() : null; link.hidden = false; link.focus(); } }, '링크'), link,
    h('button', { onmousedown: keep, onclick: cmd('removeFormat') }, '서식 지우기'));
  link.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || !range) return; const s = W.getSelection(); s.removeAllRanges(); s.addRange(range); const v = link.value.trim(); v ? cmd('createLink', /^(https?:|mailto:|\/)/.test(v) ? v : `https://${v}`)() : cmd('unlink')(); link.hidden = true; });
  document.body.append(b);
  const r = writing.e.getBoundingClientRect(), f = frame.getBoundingClientRect(), y = f.top + r.top * zoom - 52;
  b.style.left = `${Math.max(f.left, Math.min(f.left + r.left * zoom, f.right - b.offsetWidth - 8))}px`;
  b.style.top = `${Math.max(f.top + 8, y)}px`;
}

/* ---------- 마우스 ---------- */
const mobile = () => S.view === 'mobile';
/** 지금 화면(PC/모바일)에서 고칠 모양 객체 */
export const shape = (b) => (mobile() ? (b.m ??= {}) : (b.s ??= {}));
const r1 = (v) => Math.round(v * 10) / 10;
function wire() {
  W = frame.contentWindow; D = frame.contentDocument;
  D.addEventListener('keydown', (e) => keys(e));
  D.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (a) {
      e.preventDefault();
      if (S.trying) { const u = a.getAttribute('href'); if (/^(https?:|mailto:)/.test(u)) window.studio.open(u); else onOpen(u); }
    } else if (!S.trying && e.target.closest('button')) e.preventDefault();
  }, true);
  if (S.trying) return;
  D.addEventListener('pointerover', (e) => put(D.getElementById('hover-box'), writing ? null : e.target.closest('.b')));
  D.addEventListener('pointerleave', () => put(D.getElementById('hover-box'), null));
  D.addEventListener('dragstart', (e) => e.preventDefault());
  D.addEventListener('dblclick', (e) => { const id = idOf(e.target); if (id) write(id, { x: e.clientX, y: e.clientY }); });
  D.addEventListener('pointerdown', down);
  D.addEventListener('paste', (e) => { if (writing) { e.preventDefault(); D.execCommand('insertText', false, e.clipboardData.getData('text/plain')); } });
  W.addEventListener('scroll', () => document.getElementById('format')?.remove());
}
function inked(node, e) {
  const r = D.createRange();
  const hit = (q) => e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom, w = D.createTreeWalker(node, 4);
  for (let t; (t = w.nextNode()); ) { r.selectNodeContents(t); if ([...r.getClientRects()].some(hit)) return true; }
  return false;
}
function down(e) {
  if (e.button) return;
  if (writing && writing.e.contains(e.target)) return;
  if (writing) stopWriting();
  if (e.target.hasAttribute('data-grip')) return drag(e, 'grip');
  if (placing) return drop(e);
  // 얼룩처럼 뒤에 깔린 블록도 고를 수 있게, 겹친 것 중 가장 작은 것을 먼저 고릅니다.
  const under = [...D.querySelectorAll('.b')].filter((x) => { const r = x.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
  const free = under.filter((x) => { const f = find(x.id.slice(2)); return f && (f.b.s?.free || f.b.m?.free) && !under.some((y) => y !== x && x.contains(y)); });
  const top = idOf(e.target), topB = top && find(top)?.b;
  // 글자 블록은 칸이 넓습니다. 글자가 없는 빈 곳을 눌렀으면 그 뒤의 얼룩을 고릅니다.
  const blank = topB && ['text', 'title', 'meta', 'button', 'menu', 'line'].includes(topB.type) && !inked(el(top), e);
  const id = free.length && (!topB || blank || ['group', 'section'].includes(topB.type)) ? free.at(-1).id.slice(2) : top;
  if (!id) return pick(null);
  if (S.sel !== id && !(S.sel && find(S.sel)?.b.type === 'group' && contains(find(S.sel).b, id) && e.altKey)) pick(id);
  drag(e, 'move');
}
/* ---------- 얼룩 놓기: 누른 자리에 바로 놓습니다 ---------- */
let placing = null;
export const isPlacing = () => !!placing;
export function placeNext(b) { placing = b; D.documentElement.classList.toggle('placing', !!b); pick(null); }
function drop(e) {
  e.preventDefault();
  const b = placing, sec = e.target.closest('.sec') || [...D.querySelectorAll('.sec')].findLast((x) => x.getBoundingClientRect().top <= e.clientY) || D.querySelector('#p-main .sec');
  placeNext(null);
  const hit = sec && find(sec.id.slice(2));
  if (!hit) return;
  const r = sec.querySelector(':scope > .grid').getBoundingClientRect(), k = Math.min(1, W.innerWidth / 1440), w = b.s.w, px = mobile() ? Math.round(w * 0.62) : Math.max(w * 0.55, w * k), one = (v) => Math.round(v * 10) / 10;
  Object.assign(b.s, { x: one(((e.clientX - r.left - px / 2) / r.width) * 100), y: one(((e.clientY - r.top - px / 2) / r.height) * 100) });
  edit(() => (hit.b.children ??= []).push(b));
  pick(b.id);
}
function drag(e, mode) {
  e.preventDefault();
  const id = S.sel, hit = find(id);
  if (!hit || hit.b.type === 'section') return;
  const b = hit.b, node = el(id), start = { x: e.clientX, y: e.clientY }, r0 = node.getBoundingClientRect();
  const inSection = hit.parent?.type === 'section', free = mobile() ? (b.m && 'free' in b.m ? b.m.free : b.s?.free) : b.s?.free;
  const holder = free ? node.offsetParent : node.parentElement, hr = holder.getBoundingClientRect();
  const col = hr.width / 24, k = mobile() ? 1 : W.innerWidth >= 1440 ? 1 : W.innerWidth / 1440;
  const cs = W.getComputedStyle(node), x0 = parseFloat(cs.left) || 0, y0 = parseFloat(cs.top) || 0;
  let moved = false, target = null;
  const move = (ev) => {
    const dx = ev.clientX - start.x, dy = ev.clientY - start.y;
    if (!moved && Math.hypot(dx, dy) * zoom < 4) return;
    if (!moved) { moved = true; D.documentElement.classList.add('dragging'); }
    if (mode === 'grip') {
      edit(() => {
        const s = shape(b);
        if (!free && inSection) s.span = Math.max(1, Math.min(24, Math.round((r0.width + dx) / col)));
        else s.w = Math.max(16, Math.round((r0.width + dx) / k));
        if (free && mobile()) s.free = true;
      }, { live: true, look: true });
    } else if (free) {
      edit(() => {
        const s = shape(b);
        if (mobile() && !('free' in s)) Object.assign(s, { free: true, x: b.s.x, y: b.s.y, w: b.s.w && Math.round(b.s.w * 0.62) });
        s.x = r1(((x0 + dx) / holder.clientWidth) * 100);
        s.y = r1(((y0 + dy) / holder.clientHeight) * 100);
      }, { live: true, look: true });
    } else { node.style.opacity = 0.4; target = aim(ev, b); line(target); }
  };
  const up = (ev) => {
    D.removeEventListener('pointermove', move);
    D.removeEventListener('pointerup', up);
    D.removeEventListener('pointercancel', up);
    D.documentElement.classList.remove('dragging');
    line(null);
    if (!moved) return; // 누르기만 했을 때 다시 그리면 두 번 누르기가 끊깁니다.
    if (mode === 'move' && !free && moved && target) land(b, target, ev.clientX - (start.x - r0.left));
    commit();
    draw();
    onPick(S.sel);
  };
  D.addEventListener('pointermove', move);
  D.addEventListener('pointerup', up);
  D.addEventListener('pointercancel', up);
}
/** 놓을 자리 찾기: 가장 가까운 블록의 앞이나 뒤, 또는 빈 묶음 안 */
function aim(ev, b) {
  const all = [...D.querySelectorAll('#p-header .b, #p-main .b, #p-footer .b, .sec')].filter((x) => { const id = x.id.slice(2); return !contains(b, id) && !find(id)?.b.s?.free; });
  const over = all.filter((x) => { const r = x.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; }).at(-1);
  if (!over) return null;
  const hit = find(over.id.slice(2)), r = over.getBoundingClientRect();
  if (['section', 'group'].includes(hit.b.type)) {
    const edge = Math.min(14, r.height / 4);
    if (hit.b.type === 'group' && (ev.clientY < r.top + edge || ev.clientY > r.bottom - edge)) return { hit, after: ev.clientY > r.top + r.height / 2, r };
    const kids = (hit.b.children || []).filter((x) => x !== b && !x.s?.free);
    if (!kids.length) return { into: hit.b, r };
    let best = null;
    for (const x of kids) { const q = el(x.id)?.getBoundingClientRect(); if (!q) continue; const d = Math.hypot(Math.max(q.left - ev.clientX, 0, ev.clientX - q.right), Math.max(q.top - ev.clientY, 0, ev.clientY - q.bottom)); if (!best || d < best.d) best = { x, q, d }; }
    return best && { hit: find(best.x.id), after: ev.clientY > best.q.top + best.q.height / 2, r: best.q };
  }
  const row = hit.parent?.dir === 'row';
  return { hit, after: row ? ev.clientX > r.left + r.width / 2 : ev.clientY > r.top + r.height / 2, r, row };
}
function line(t) {
  const l = D.getElementById('drop-line');
  l.hidden = !t;
  if (!t) return;
  const t3 = 4 / zoom, x = t.r.left + W.scrollX, y = t.r.top + W.scrollY;
  Object.assign(l.style, t.into ? { left: `${x}px`, top: `${y}px`, width: `${t.r.width}px`, height: `${t.r.height}px`, opacity: 0.2 } : t.row ? { left: `${x + (t.after ? t.r.width : 0) - t3 / 2}px`, top: `${y}px`, width: `${t3}px`, height: `${t.r.height}px`, opacity: 1 } : { left: `${x}px`, top: `${y + (t.after ? t.r.height : 0) - t3 / 2}px`, width: `${t.r.width}px`, height: `${t3}px`, opacity: 1 });
}
function land(b, t, left) {
  edit(() => {
    const from = find(b.id), list = t.into ? (t.into.children ??= []) : t.hit.list, parent = t.into || t.hit.parent;
    const same = from.list === list;
    from.list.splice(from.i, 1);
    const at = t.into ? 0 : list.indexOf(t.hit.b) + (t.after ? 1 : 0);
    list.splice(at, 0, b);
    if (parent.type === 'section' && !mobile()) {
      const g = el(parent.id).querySelector(':scope > .grid'), cs = W.getComputedStyle(g), pad = parseFloat(cs.paddingLeft), w = g.clientWidth - pad * 2, s = (b.s ??= {});
      s.span = Math.min(24, Number(s.span) || (same ? 24 : 12));
      s.col = Math.max(1, Math.min(25 - s.span, Math.round((left - g.getBoundingClientRect().left - pad) / (w / 24)) + 1));
      const row = !t.into && t.hit.b.s?.row;
      if (row) { s.row = same && s.row ? row : Number(row) + (t.after ? Number(t.hit.b.s.rows || 1) : 0); } else if (!same) { delete s.row; delete s.rows; }
    } else if (parent.type !== 'section' && b.s) { delete b.s.row; delete b.s.rows; delete b.s.col; }
  });
}
/* ---------- 블록 다루기 ---------- */
const renew = (b) => { b.id = block('x').id; (b.children || []).forEach(renew); return b; };
export const cloneOf = (b) => renew(JSON.parse(JSON.stringify(b)));
export function insert(b) {
  const hit = S.sel && find(S.sel);
  edit(() => {
    if (b.type === 'section') {
      const list = doc().sections, own = hit && hit.owner === 'doc' ? hit.trail[0] || hit.b : null;
      list.splice(own ? list.indexOf(own) + 1 : list.length, 0, b);
    } else if (hit && ['group', 'section'].includes(hit.b.type)) (hit.b.children ??= []).push(b);
    else if (hit) { hit.list.splice(hit.i + 1, 0, b); if (hit.b.s?.row && !b.s?.free) (b.s ??= {}).row = Number(hit.b.s.row) + Number(hit.b.s.rows || 1); }
    else { if (!doc().sections.length) doc().sections.push({ ...block('section'), paper: '', s: { pt: 88, pb: 88 }, children: [] }); doc().sections.at(-1).children.push(b); }
  });
  pick(b.id);
  scrollTo(b.id);
}
export function removeSel() {
  const hit = S.sel && find(S.sel);
  if (!hit) return;
  if (hit.owner === 'common' && hit.b.type === 'section') return;
  edit(() => hit.list.splice(hit.i, 1));
  pick(hit.parent?.id || null);
}
export function copySel() { const hit = S.sel && find(S.sel); if (hit) { const b = cloneOf(hit.b); if (b.s?.free) { b.s.x = r1(Number(b.s.x || 0) + 3); b.s.y = r1(Number(b.s.y || 0) + 3); } edit(() => hit.list.splice(hit.i + 1, 0, b)); pick(b.id); } }
export function step(d) {
  const hit = S.sel && find(S.sel);
  if (!hit || hit.i + d < 0 || hit.i + d >= hit.list.length) return;
  edit(() => {
    const o = hit.list[hit.i + d];
    hit.list.splice(hit.i, 1); hit.list.splice(hit.i + d, 0, hit.b);
    if (hit.b.s?.row && o.s?.row) [hit.b.s.row, o.s.row] = [o.s.row, hit.b.s.row];
  });
  scrollTo(S.sel);
}
export function nudge(dx, dy) {
  if (onBook()) return N.nudge(dx, dy);
  const hit = S.sel && find(S.sel);
  if (!hit || !(hit.b.s?.free || hit.b.m?.free)) return false;
  edit(() => { const s = shape(hit.b); if (mobile() && !('free' in s)) Object.assign(s, { free: true, x: hit.b.s.x, y: hit.b.s.y }); s.x = r1(Number(s.x || 0) + dx); s.y = r1(Number(s.y || 0) + dy); }, { look: true });
  return true;
}
export const isWriting = () => !!writing || N.isWriting();
export const frameDoc = () => (onBook() ? N.frameDoc() : D);
