/**
 * 댓글. 사이트에는 서버가 없어서, 주인이 만든 구글 시트에 적고 거기서 읽어 옵니다(studio/renderer/comments.gs).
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
export function mountTalk(root) {
  root.querySelectorAll('[data-talk]').forEach((el) => {
    const { post, url } = JSON.parse(el.dataset.talk), list = el.querySelector('.notes'), form = el.querySelector('form'), say = el.querySelector('.talk-say'), count = el.querySelector('.talk-n'), born = Date.now();
    const tell = (t, bad) => { say.textContent = t; say.classList.toggle('bad', !!bad); };
    const show = (l) => { list.replaceChildren(...l.map(note)); count.textContent = l.length ? ` ${l.length}` : ''; };
    const signal = life.signal;
    let all = [];
    const idle = () => tell(url ? (all.length ? '' : '아직 댓글이 없습니다.') : '아직 댓글이 연결되지 않아 여기에 쓴 댓글은 이 브라우저에서만 보입니다.');
    if (url) {
      tell('댓글을 불러오는 중입니다.');
      fetch(`${url}${url.includes('?') ? '&' : '?'}post=${encodeURIComponent(post)}`, { signal }).then((r) => r.json()).then((d) => { if (!Array.isArray(d.list)) throw 0; all = d.list; show(all); idle(); }).catch(() => { if (!signal.aborted) tell('댓글을 불러오지 못했습니다. 잠시 뒤에 새로고침해 주세요.', true); });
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
        // 구글 스크립트는 미리 묻는 요청을 받지 못해서 글자 그대로 보냅니다.
        const d = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ post, name, text }) }).then((r) => r.json());
        if (!d.ok) throw new Error(d.message || '');
        all = [...all, d.item || one]; show(all); form.elements.text.value = ''; tell('댓글을 남겼습니다.');
      } catch (x) { tell(x.message && /[가-힣]/.test(x.message) ? x.message : '댓글을 남기지 못했습니다. 적은 글은 그대로 두었으니 잠시 뒤에 다시 시도해 주세요.', true); }
      send.disabled = false;
    });
  });
}
