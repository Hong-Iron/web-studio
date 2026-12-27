/** 문서, 고르기, 되돌리기, 저장 */
import { walk } from '/engine/lib/render.js';
import { isNote, LEAVES } from '/engine/note/page.js';
import { toast } from './ui.js';

export const S = { docs: {}, images: [], media: [], sizes: {}, key: 'page/home', view: 'pc', sel: null, trying: false, status: {}, root: '' };
const undo = [], redo = [], dirty = new Set();
let pending = null, timer = null, listeners = [];
export const onChange = (f) => listeners.push(f);
const tell = (kind) => listeners.forEach((f) => f(kind));

export const doc = () => S.docs[S.key];
export const common = () => S.docs.common;
/** 사이트 모양이 '넘기는 공책'이고, 공책의 장을 펴 놓았는지 */
export const note = () => isNote(common());
export const onBook = () => note() && S.key.startsWith('page/') && LEAVES.includes(S.key.slice(5));
export const isItem = () => S.key.startsWith('item/');
export const itemInfo = (key = S.key) => { const [, collection, id] = key.split('/'); return { ...S.docs[key], collection, id }; };
export const items = (col) => Object.keys(S.docs).filter((k) => k.startsWith(`item/${col}/`)).map((k) => itemInfo(k)).sort((a, b) => String(b.date).localeCompare(String(a.date)) || a.id.localeCompare(b.id));
export const allSections = () => [...common().header, ...doc().sections, ...common().footer];
/** 블록과 그 블록이 들어 있는 자리 */
export function find(id) {
  for (const [owner, list] of [['common', common().header], ['doc', doc().sections], ['common', common().footer]]) {
    let hit = null;
    const go = (l, trail) => l.forEach((b, i) => { if (b.id === id) hit = { b, list: l, i, trail, parent: trail.at(-1) || null, owner }; else if (b.children) go(b.children, [...trail, b]); });
    go(list, []);
    if (hit) return hit;
  }
  return null;
}
export const contains = (b, id) => { let y = false; walk([b], (x) => { if (x.id === id) y = true; }); return y; };
/** 공책에서 고른 작품. 작품을 열지 않고도 제목 같은 것을 고칠 수 있어 함께 되돌립니다. */
export const picked = () => { const k = S.sel?.startsWith?.('item:') ? S.sel.replace(':', '/') : null; return k && S.docs[k] ? k : null; };
const snap = (also = picked()) => JSON.stringify({ key: S.key, doc: doc(), common: common(), ...(also && S.docs[also] ? { also, item: S.docs[also] } : {}) });

/** 바꾸기. live면 손을 뗄 때까지 되돌리기 한 번으로 묶습니다. */
export function edit(fn, { live = false, look = false } = {}) {
  pending ??= snap();
  fn();
  tell(look ? 'look' : 'draw');
  if (!live) commit();
}
export function commit() {
  if (!pending) return;
  const was = pending;
  pending = null;
  const { also } = JSON.parse(was);
  if (was === snap(also)) return;
  undo.push(was);
  if (undo.length > 120) undo.shift();
  redo.length = 0;
  touch(also);
  tell('history');
}
function touch(also) { if (also) dirty.add(also); dirty.add(S.key); dirty.add('common'); later(); }
function later() { clearTimeout(timer); mark('저장하는 중'); timer = setTimeout(flush, 500); }
const mark = (t) => (document.getElementById('saved').textContent = t);
let chain = Promise.resolve();
export function flush() {
  clearTimeout(timer);
  commit();
  chain = chain.then(async () => {
    for (const k of [...dirty]) {
      if (!S.docs[k]) { dirty.delete(k); continue; }
      try { dirty.delete(k); await window.studio.save(k, S.docs[k]); } catch (e) { dirty.add(k); mark('저장하지 못함'); toast(`저장하지 못했습니다. ${e.message}`); throw e; }
    }
    mark('저장됨');
  });
  const now = chain;
  chain = chain.catch(() => {});
  return now;
}
export const canUndo = () => undo.length > 0, canRedo = () => redo.length > 0;
function travel(from, to) {
  commit();
  const v = from.pop();
  if (!v) return;
  const { key, also } = JSON.parse(v);
  if (!S.docs[key]) return;
  S.key = key;
  to.push(snap(also));
  const d = JSON.parse(v);
  S.docs[key] = d.doc;
  S.docs.common = d.common;
  if (also && S.docs[also]) S.docs[also] = d.item;
  if (S.sel && !(onBook() ? picked() || S.sel === 'cover' : find(S.sel))) S.sel = null;
  touch(also);
  tell('doc');
}
export const goUndo = () => travel(undo, redo), goRedo = () => travel(redo, undo);
export function forget(key) { for (const l of [undo, redo]) for (let i = l.length; i--; ) if ([JSON.parse(l[i]).key, JSON.parse(l[i]).also].includes(key)) l.splice(i, 1); dirty.delete(key); }
export async function measure(names) {
  await Promise.all(names.filter((n) => !S.sizes[n]).map((n) => new Promise((ok) => { const i = new Image(); i.onload = () => { S.sizes[n] = { w: i.naturalWidth || 800, h: i.naturalHeight || 600 }; ok(); }; i.onerror = ok; i.src = `/images/${encodeURIComponent(n)}`; })));
}
