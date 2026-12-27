import { S, onBook, onChange, doc, find, edit, commit, flush, canUndo, canRedo, goUndo, goRedo, measure } from './state.js';
import { h, toast } from './ui.js';
import * as C from './canvas.js';
import * as N from './note.js';
import * as I from './inspector.js';
import * as P from './panels.js';
import * as G from './publish.js';

const api = window.studio, $ = (s) => document.querySelector(s);
if (/Mac/.test(navigator.platform)) document.body.classList.add('mac');
const head = () => {
  $('#where').textContent = P.titleOf(S.key);
  $('[data-do=undo]').disabled = !canUndo();
  $('[data-do=redo]').disabled = !canRedo();
};
async function load() {
  const d = await api.load();
  Object.assign(S, { docs: d.docs, images: d.images, media: d.media, root: d.root });
  if (!S.docs[S.key]) S.key = 'page/home';
  await measure(S.images);
}
async function go(key) {
  C.stopWriting();
  commit();
  S.key = key; S.sel = null;
  if (S.trying) await C.setTry(true); else await C.draw();
  C.toTop();
  P.showTab(); I.show(); head();
}
async function act(what) {
  C.stopWriting();
  if (what === 'undo') return goUndo();
  if (what === 'redo') return goRedo();
  if (what === 'update') { await flush(); return api.update().catch((e) => toast(e.message)); }
  if (what === 'publish') await G.publish();
  if (['domain', 'login', 'logout', 'pull'].includes(what)) await G[what]();
  if (what === 'try') {
    const on = !S.trying;
    $('[data-do=try]').setAttribute('aria-pressed', String(on));
    S.sel = null;
    await C.setTry(on);
    I.show();
  }
  P.showTab();
}
/** 새 버전 소식. 알림을 놓쳐도 위쪽 단추가 남아 있습니다. */
function news(m) {
  if (m.state === 'none') return toast(`현재 ${m.version} 버전이 최신입니다.`);
  if (m.state === 'error') return toast('업데이트를 확인하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.');
  const b = $('[data-do=update]');
  b.hidden = false; b.disabled = m.state === 'loading';
  b.textContent = { new: m.install ? `새 버전 ${m.version} 받기` : `새 버전 ${m.version} 보기`, loading: `다운로드 중 ${m.percent}%`, ready: '재시작 후 설치하기' }[m.state];
  if (m.go) act('update');
}
P.setHooks({ go, act });
I.setPageView(P.pageSettings);
G.onReload(async () => { S.status = await api.status(); await load(); await go(S.key); });
api.on((m) => {
  if (m.step === 'update') return news(m);
  if (m.step !== 'menu') return G.said(m);
  if ($('#dialog').open) return;
  if (m.what === 'undo' || m.what === 'redo') {
    const a = document.activeElement;
    if (C.isWriting()) return C.frameDoc().execCommand(m.what);
    if (a?.matches?.('input[type=text], textarea') && S.sel === null) commit();
  }
  act(m.what);
});
// 이어지는 입력은 화면만 새로 그리고, 끝났을 때 목록까지 맞춥니다.
onChange((kind) => {
  if (kind === 'look') return C.look();
  if (kind === 'draw') { C.draw(); if (!document.activeElement?.matches?.('#right input, #right textarea')) P.showTab(); return; }
  if (kind === 'history') return head();
  if (kind === 'doc') { C.draw(); P.showTab(); I.show(); head(); }
});
const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
tabs.forEach((b, i) => {
  b.addEventListener('click', () => P.showTab(b.dataset.tab));
  b.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); n.click(); } });
});
$('#bar').addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) act(b.dataset.do); });
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
  C.stopWriting();
  S.view = b.dataset.view;
  document.querySelectorAll('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  C.resize(); C.draw(); I.show(); P.showTab();
}));
function keys(e) {
  if ($('#dialog').open || S.trying) return;
  const typing = C.isWriting() || e.target.closest?.('input:not([type=range],[type=checkbox],[type=color]), textarea, select');
  if (e.key === 'Escape') { if (C.isPlacing()) C.placeNext(null); else if (C.isWriting()) C.stopWriting(); else C.pick(S.sel ? find(S.sel)?.parent?.id || null : null); return; }
  if (typing) return;
  const cmd = e.metaKey || e.ctrlKey, by = e.shiftKey ? 5 : 0.5, moves = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] };
  if (cmd && e.key.toLowerCase() === 'd') { e.preventDefault(); C.copySel(); }
  else if (cmd && e.key.toLowerCase() === 'c' && S.sel && find(S.sel)) clip = JSON.stringify(find(S.sel).b);
  else if (cmd && e.key.toLowerCase() === 'v' && clip) { e.preventDefault(); C.insert(C.cloneOf(JSON.parse(clip))); }
  else if (['Delete', 'Backspace'].includes(e.key)) { e.preventDefault(); C.removeSel(); }
  else if (e.key === 'Enter' && S.sel && !e.target.closest?.('button')) { e.preventDefault(); C.write(S.sel); }
  else if (moves[e.key] && !e.target.closest?.('input')) { if (C.nudge(...moves[e.key])) e.preventDefault(); else if (e.altKey && e.key === 'ArrowUp') C.step(-1); else if (e.altKey && e.key === 'ArrowDown') C.step(1); }
}
let clip = null;
addEventListener('keydown', keys);
addEventListener('beforeunload', () => { flush(); });
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => e.preventDefault());

try {
  [S.status] = await Promise.all([api.status(), load()]);
  await C.boot({
    pick: () => { I.show(); P.showTab(P.currentTab()); if (S.sel) $(`#panel [data-id="${S.sel}"]`)?.scrollIntoView({ block: 'nearest' }); },
    keys: (e) => keys(e),
    open: async (u) => { const leaf = u.split('#')[1]; if (/^\/?#/.test(u) && leaf) { const k = `page/${leaf.replace(/-\d+$/, '')}`; if (S.docs[k]) { await go(k); if (onBook()) N.show(leaf); } return; } const p = u.split('#')[0].replace(/^\/|\/$/g, ''), [a, b] = p.split('/'), k = b ? `item/${a}/${b}` : `page/${a || 'home'}`; if (S.docs[k]) go(k); },
  });
  await go('page/home');
  document.body.dataset.ready = '1';
} catch (e) { document.body.replaceChildren(h('p', { style: 'padding:48px' }, `사이트를 불러오지 못했습니다. ${e.message}`)); }
export { S, edit, doc, toast };
