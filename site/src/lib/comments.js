/**
 * 댓글과 좋아요, 싫어요. 사이트에는 서버가 없어서, 주인이 만든 구글 시트에 적고 거기서 읽어 옵니다(studio/renderer/comments.gs).
 * 이어 둔 주소가 없으면 쓴 사람의 브라우저에만 남고, 그 사실을 화면에 적어 둡니다.
 */
import { doodleSvg, crayonOf } from './doodles.js';
import { life } from './life.js';
const FACES = ['smile', 'star', 'heart', 'flower', 'cloud', 'moon', 'fish', 'drop', 'sun'];
const key = (post) => `talk:${post}`;
const mine = (post) => { try { return JSON.parse(localStorage.getItem(key(post)) || '[]'); } catch { return []; } };
const when = (v) => { const d = new Date(v); return Number.isNaN(+d) ? '' : `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}`; };
function note({ name, text, at }) {
  const li = document.createElement('li'), face = document.createElement('span'), b = document.createElement('b'), t = document.createElement('time'), p = document.createElement('p');
  const n = [...String(name)].reduce((s, c) => s * 31 + c.codePointAt(0), 7) >>> 0, k = FACES[n % FACES.length];
  face.className = 'note-face'; face.innerHTML = doodleSvg(k, 1 + (n % 40), crayonOf(k));
  b.textContent = name; t.textContent = when(at); p.textContent = text;
  li.append(face, b, t, p);
  return li;
}
/** 댓글과 좋아요가 한 화면에 있으면 한 번만 물어봅니다. */
const asked = new Map();
function ask(url, post, signal) {
  const k = `${url} ${post}`; if (!asked.has(k)) { asked.set(k, fetch(`${url}${url.includes('?') ? '&' : '?'}post=${encodeURIComponent(post)}`, { signal }).then((r) => r.json())); const drop = () => asked.delete(k); asked.get(k).then(drop, drop); }
  return asked.get(k);
}
// 구글 스크립트는 미리 묻는 요청을 받지 못해서 글자 그대로 보냅니다.
const send = (url, o) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(o) }).then((r) => r.json());
const said = (x, other) => (x?.message && /[가-힣]/.test(x.message) ? x.message : other);

export function mountVotes(root) {
  root.querySelectorAll('[data-vote]').forEach((el) => {
    const { post, url } = JSON.parse(el.dataset.vote), say = el.querySelector('.vote-say'), both = [...el.querySelectorAll('[data-v]')], signal = life.signal, talks = !!root.querySelector('[data-talk]');
    let my = '', n = url ? null : { up: 0, down: 0 }, busy = false; try { my = localStorage.getItem(`vote:${post}`) || ''; } catch {}
    if (!url && my in n) n[my] = 1;
    const tell = (t, bad) => { say.textContent = t; say.classList.toggle('bad', !!bad); };
    const show = () => both.forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.v === my)); b.querySelector('b').textContent = n ? n[b.dataset.v] : ''; });
    show();
    // 아래에 댓글이 있으면 같은 안내가 거기에 나옵니다.
    if (!url && !talks) tell('아직 연결되지 않아 누른 것은 이 브라우저에서만 보입니다.');
    if (url) ask(url, post, signal).then((d) => { if (!d.votes) { el.hidden = true; return; } n = d.votes; show(); }).catch(() => { if (!signal.aborted) tell('좋아요 수를 불러오지 못했습니다.', true); });
    both.forEach((b) => b.addEventListener('click', async () => {
      if (busy || (url && !n)) return; const was = my, old = { ...n }, to = b.dataset.v === my ? '' : b.dataset.v;
      if (was) n[was] = Math.max(0, n[was] - 1); if (to) n[to]++; my = to; show();
      const keep = () => { try { my ? localStorage.setItem(`vote:${post}`, my) : localStorage.removeItem(`vote:${post}`); } catch {} };
      if (!url) return keep();
      busy = true; tell('');
      try { const d = await send(url, { post, vote: to, was }); if (!d.ok) throw new Error(d.message || ''); if (d.votes) n = d.votes; keep(); } catch (x) { my = was; n = old; tell(said(x, '반영하지 못했습니다. 잠시 뒤에 다시 눌러 주세요.'), true); }
      busy = false; show();
    }));
  });
}
export function mountTalk(root) {
  const votes = !!root.querySelector('[data-vote]');
  root.querySelectorAll('[data-talk]').forEach((el) => {
    const { post, url } = JSON.parse(el.dataset.talk), list = el.querySelector('.notes'), form = el.querySelector('form'), say = el.querySelector('.talk-say'), count = el.querySelector('.talk-n'), born = Date.now();
    const tell = (t, bad) => { say.textContent = t; say.classList.toggle('bad', !!bad); };
    const show = (l) => { list.replaceChildren(...l.map(note)); count.textContent = l.length ? ` ${l.length}` : ''; };
    const signal = life.signal;
    let all = [];
    const idle = () => tell(url ? (all.length ? '' : '아직 댓글이 없습니다.') : `아직 연결되지 않아 ${votes ? '좋아요와 ' : ''}댓글은 이 브라우저에서만 보입니다.`);
    if (url) {
      tell('댓글을 불러오는 중입니다.');
      ask(url, post, signal).then((d) => { if (!Array.isArray(d.list)) throw 0; all = d.list; show(all); idle(); }).catch(() => { if (!signal.aborted) tell('댓글을 불러오지 못했습니다. 잠시 뒤에 새로고침해 주세요.', true); });
    } else { all = mine(post); show(all); idle(); }
    try { form.elements.name.value = localStorage.getItem('talk-name') || ''; } catch {}
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = form.elements.name.value.trim(), text = form.elements.text.value.trim(), send = form.querySelector('button');
      if (!name || !text) { tell('이름과 댓글을 모두 적어 주세요.', true); (name ? form.elements.text : form.elements.name).focus(); return; }
      if (form.elements.site.value || Date.now() - born < 1500) return;
      const one = { name, text, at: new Date().toISOString() };
      try { localStorage.setItem('talk-name', name); } catch {}
      if (!url) { all = [...all, one]; try { localStorage.setItem(key(post), JSON.stringify(all)); } catch {} show(all); form.elements.text.value = ''; return idle(); }
      send.disabled = true; tell('남기는 중입니다.');
      try {
        const d = await send(url, { post, name, text });
        if (!d.ok) throw new Error(d.message || '');
        all = [...all, d.item || one]; show(all); form.elements.text.value = ''; tell('댓글을 남겼습니다.');
      } catch (x) { tell(said(x, '댓글을 남기지 못했습니다. 적은 글은 그대로 두었으니 잠시 뒤에 다시 시도해 주세요.'), true); }
      send.disabled = false;
    });
  });
}
