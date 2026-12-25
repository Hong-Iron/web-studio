/** 왼쪽 목록, 파일 고르기, 새 작품, 새 페이지, 페이지 설정 */
import { COLLECTIONS, walk, picturesOf, coverOf } from '/engine/lib/render.js';
import { S, doc, common, isItem, items, itemInfo, edit, flush, forget, find, measure, allSections } from './state.js';
import { NAMES, PALETTE, FONTS, BLOTS, fresh, makeItem, block, uid } from './parts.js';
import { h, toast, dialog, confirmBox, dropZone, shrink } from './ui.js';
import { insert, placeNext, pick, scrollTo, playLeap } from './canvas.js';
import * as I from './inspector.js';

const panel = document.getElementById('panel');
let tab = 'pages', go = () => {}, act = () => {};
export const setHooks = (o) => { go = o.go; act = o.act; };
const src = (n) => `/images/${encodeURIComponent(n)}`;
export const titleOf = (key) => (key === 'page/home' ? '첫 화면' : key === 'page/404' ? '없는 주소 안내' : S.docs[key]?.title || '제목 없음');
const pageKeys = () => { const order = ['home', 'portfolio', 'sketchbook', 'comics', 'writing', 'about']; const at = (k) => { const i = order.indexOf(k.slice(5)); return k === 'page/404' ? 99 : i < 0 ? 50 : i; }; return Object.keys(S.docs).filter((k) => k.startsWith('page/')).sort((a, b) => at(a) - at(b) || a.localeCompare(b)); };
export const pageLinks = () => [...pageKeys().filter((k) => k !== 'page/404').map((k) => [k === 'page/home' ? '/' : `${S.docs[k].slug}/`, titleOf(k)]), ...Object.keys(COLLECTIONS).flatMap((c) => items(c).map((it) => [`${c}/${it.id}/`, `${COLLECTIONS[c]}: ${it.title}`]))];

/* ---------- 왼쪽 ---------- */
export function showTab(name = tab) {
  tab = name;
  document.querySelectorAll('.tabs [role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  const y = panel.parentElement.scrollTop;
  panel.replaceChildren(...{ pages: pagesTab, blocks: blocksTab, design: designTab }[tab]().flat(9).filter(Boolean));
  panel.parentElement.scrollTop = y;
}
export const currentTab = () => tab;
const row = (key, label, extra) => h('button', { class: `row${S.key === key ? ' on' : ''}`, 'data-key': key, onclick: () => go(key) }, extra, h('span', {}, label), S.docs[key].draft && h('small', {}, '임시 저장'), S.docs[key].sample && h('small', {}, '예시'));
function pagesTab() {
  const samples = Object.keys(S.docs).filter((k) => S.docs[k].sample);
  return [
    h('h2', {}, '페이지', h('button', { 'data-new': 'page', onclick: newPage }, '새 페이지')),
    pageKeys().map((k) => row(k, titleOf(k))),
    Object.entries(COLLECTIONS).map(([c, name]) => [
      h('h2', {}, c === 'portfolio' ? `${name} (의뢰 작업)` : name, h('button', { 'data-new': c, onclick: () => newItem(c) }, '올리기')),
      items(c).length ? items(c).map((it) => row(`item/${c}/${it.id}`, it.title, coverOf(it) ? h('img', { src: it.cover ? src(it.cover) : coverOf(it), alt: '' }) : null)) : h('p', { class: 'note' }, '아직 없습니다.'),
    ]),
    samples.length > 0 && h('div', { class: 'note' }, h('p', { style: 'margin:0 0 8px' }, `예시 ${samples.length}개가 들어 있습니다. 내 작품을 올렸다면 지워 주세요.`), h('button', { 'data-do': 'nosample', onclick: dropSamples }, '예시 모두 지우기')),
  ];
}
const short = (b) => { const t = b.type === 'text' ? String(b.html || '').replace(/<[^>]+>/g, ' ').trim() : b.type === 'section' ? { white: '흰 종이', black: '검은 종이' }[b.paper] || '' : b.label || b.src || (b.collection && COLLECTIONS[b.collection]) || (b.type === 'blot' && BLOTS[b.kind || 'ink']) || ''; return t.slice(0, 26); };
const closed = new Set();
function tree(list, depth) {
  return list.map((b) => {
    const kids = b.children?.length, off = S.view === 'pc' ? b.s?.hide : b.m?.hide;
    return [
      h('button', { class: `row${S.sel === b.id ? ' on' : ''}${off ? ' off' : ''}`, 'data-id': b.id, style: `padding-left:${8 + depth * 14}px`, onclick: () => { pick(b.id); scrollTo(b.id); } },
        h('span', {}, NAMES[b.type], ' ', h('small', {}, short(b))),
        kids ? h('small', { role: 'button', title: '접기', onclick: (e) => { e.stopPropagation(); closed.has(b.id) ? closed.delete(b.id) : closed.add(b.id); showTab(); } }, closed.has(b.id) ? '펼치기' : '접기') : null),
      kids && !closed.has(b.id) ? tree(b.children, depth + 1) : null,
    ];
  });
}
function blocksTab() {
  const hit = S.sel && find(S.sel);
  return [
    h('p', { class: 'note' }, hit ? (['group', 'section'].includes(hit.b.type) ? `고른 ${NAMES[hit.b.type]} 안에 넣습니다.` : '고른 블록 바로 아래에 넣습니다.') : '페이지 맨 아래에 넣습니다. 자리를 정하려면 블록을 먼저 고르세요.'),
    PALETTE.map(([name, list]) => [h('h2', {}, name), h('div', { class: 'adds' }, list.map(([k, t]) => h('button', { 'data-add': k, onclick: () => add(k) }, t)))]),
    h('h2', {}, '이 페이지의 블록'), tree(doc().sections, 0),
    h('h2', {}, '모든 페이지 위쪽'), tree(common().header, 0),
    h('h2', {}, '모든 페이지 아래쪽'), tree(common().footer, 0),
  ];
}
async function add(k) {
  if (k === 'blot') { placeNext(fresh.blot()); toast('얼룩을 놓을 자리를 화면에서 눌러 주세요. Esc를 누르면 그만둡니다.', 6000); return; }
  if (k === 'image') { const n = await chooseImage(true); if (!n?.length) return; await measure(n); n.forEach((x) => insert(fresh.image(x))); return; }
  if (k === 'images') { const n = await chooseImage(true); if (!n?.length) return; await measure(n); const b = fresh.images(); b.srcs = n; insert(b); return; }
  if (k === 'audio') { const f = await chooseMedia('audio'); if (!f) return; const b = fresh.audio(); b.src = `uploads/${f}`; insert(b); return; }
  if (k === 'works') { const b = fresh.works(), here = new Set(); walk(doc().sections, (x) => x.type === 'list' && here.add(x.collection)); if (doc().slug !== '' && here.has('portfolio') || isItem() && S.key.includes('/portfolio/')) b.collection = 'portfolio'; insert(b); return; }
  insert(fresh[k]());
}

/* ---------- 사이트 전체 ---------- */
function designTab() {
  const c = common(), t = c.theme, set = (o, k, look = true) => (v, live) => { edit(() => { if (v === undefined) delete o[k]; else o[k] = v; }, { live, look }); };
  const swatch = (label, o, k, put = set(o, k)) => h('label', { class: 'check' }, h('input', { type: 'color', value: o[k] || '#000000', style: 'width:36px;height:30px;padding:0', oninput: (e) => put(e.target.value, true), onchange: () => { edit(() => {}); } }), label);
  const leap = t.leap || {}, setLeap = (k) => (v, live) => { edit(() => { t.leap = { ...t.leap, [k]: v }; if (v === undefined) delete t.leap[k]; }, { live, look: true }); if (!live && ['on', 'word'].includes(k)) showTab(); };
  const names = { red: '빨강', blue: '파랑', green: '초록', yellow: '노랑' };
  const st = S.status, own = t.customFonts || [];
  const families = [...Object.keys(FONTS).filter((f) => !['loud', 'hand', 'plain'].includes(f)), ...own.map((f) => f.name)].map((f) => [f, FONTS[f] || f]);
  return [
    h('h2', {}, '내 사이트'),
    h('div', { class: 'fields', style: 'padding:0 8px' }, st.url && h('button', { onclick: () => window.studio.open('site') }, '공개된 사이트 열기'), h('button', { 'data-do': 'domain', onclick: () => act('domain') }, st.domain ? `도메인: ${st.domain}` : '내 도메인 연결하기'), h('button', { onclick: () => window.studio.guide() }, '도메인 등록 가이드 보기'), st.loggedIn ? h('button', { onclick: () => act('logout') }, `GitHub 로그아웃 (${st.login})`) : h('button', { onclick: () => act('login') }, 'GitHub 로그인'), st.loggedIn && st.repo && h('button', { onclick: () => act('pull') }, '공개된 내용 가져오기'), h('button', { onclick: () => window.studio.openFolder() }, '사이트 폴더 열기')),
    h('h2', {}, '이름과 연락처'),
    h('div', { class: 'fields', style: 'padding:0 8px' }, I.text('사이트 이름', c.name, set(c, 'name', false)), I.area('한 줄 소개 (검색과 공유할 때 보입니다)', c.description, set(c, 'description')), I.text('메일 주소', c.email, set(c, 'email', false), { type: 'email' })),
    h('h2', {}, '글꼴'),
    h('div', { class: 'fields', style: 'padding:0 8px' }, I.select('제목 글꼴', t.fonts.loud, families, (v) => edit(() => (t.fonts.loud = v), { look: true })), I.select('본문 글꼴', t.fonts.hand, families, (v) => edit(() => (t.fonts.hand = v), { look: true })), I.number('기본 글자 크기', t.size, set(t, 'size'), { min: 15, max: 32, base: 17, unit: 'px' }), h('button', { onclick: addFont }, '내 글꼴 파일 넣기'), own.map((f) => h('div', { class: 'item' }, f.name, h('button', { class: 'bad', onclick: () => { edit(() => { t.customFonts = own.filter((x) => x !== f); for (const k of ['loud', 'hand']) if (t.fonts[k] === f.name) t.fonts[k] = k === 'loud' ? 'IBM Plex Sans KR' : 'IBM Plex Sans KR'; }); showTab(); } }, '빼기')))),
    h('h2', {}, '색'), h('div', { style: 'padding:0 8px' }, Object.keys(t.crayons).map((k) => swatch(names[k] || k, t.crayons, k))),
    h('h2', {}, '흰 종이 (개인 작업)'), h('div', { style: 'padding:0 8px' }, swatch('종이', t.white, 'paper'), swatch('글자와 선', t.white, 'ink'), swatch('연한 글씨', t.white, 'soft'), swatch('얼룩', t.white, 'ghost')),
    h('h2', {}, '검은 종이 (의뢰 작업)'), h('div', { style: 'padding:0 8px' }, swatch('종이', t.black, 'paper'), swatch('글자와 선', t.black, 'ink'), swatch('연한 글씨', t.black, 'soft'), swatch('얼룩', t.black, 'ghost')),
    h('h2', {}, '페이지를 넘길 때'), h('div', { class: 'fields leaps', style: 'padding:0 8px' }, I.check('움직임을 씁니다', leap.on !== false, setLeap('on')),
      leap.on !== false && [
        I.select('글자나 메뉴를 눌렀을 때', leap.word || 'ink', [['ink', '잉크가 번지며 바뀌기'], ['fade', '서서히 바뀌기'], ['slide', '옆에서 밀려오기'], ['none', '바로 바뀌기']], setLeap('word')),
        (leap.word || 'ink') === 'ink' && h('div', {}, swatch('번지는 가장자리 색', { ...leap, color: leap.color || '#0c0c0c' }, 'color', setLeap('color'))),
        I.number('걸리는 시간', leap.dur, setLeap('dur'), { min: 200, max: 3000, by: 20, base: 760, unit: '1/1000초' }),
        I.check('그림을 누르면 그 그림이 커지며 넘어갑니다', leap.picture !== false, setLeap('picture')),
        I.check('포트폴리오로 갈 때 작품 고리가 화면을 채웁니다', leap.ring !== false, setLeap('ring')),
        h('button', { 'data-do': 'leap', disabled: !!S.leaping, onclick: async () => { S.leaping = true; showTab(); try { await playLeap(); } finally { S.leaping = false; showTab(); } } }, '움직임 보기'),
        h('p', { class: 'note' }, '여기서는 글자를 눌렀을 때의 움직임만 보입니다. 그림과 고리는 공개한 사이트에서 볼 수 있습니다.')]),
    h('h2', {}, '빈 곳을 누르면 번지는 잉크'), h('div', { class: 'fields', style: 'padding:0 8px' }, I.check('방문자가 빈 종이를 누르고 있으면 잉크가 번집니다', t.spill?.on, (v) => { edit(() => (t.spill = { colors: ['#141414'], ...t.spill, on: v })); showTab(); }),
      t.spill?.on && h('div', { class: 'f' }, h('span', {}, '잉크 색 (누를 때마다 하나씩 나옵니다)'), h('div', { class: 'colors' }, t.spill.colors.map((x, i) => h('input', { type: 'color', value: x, 'aria-label': `잉크 ${i + 1}`, onchange: (e) => edit(() => (t.spill.colors[i] = e.target.value)) })), h('button', { class: 'none', onclick: () => { edit(() => t.spill.colors.push('#2447d8')); showTab(); } }, '더하기'), t.spill.colors.length > 1 && h('button', { class: 'none', onclick: () => { edit(() => t.spill.colors.pop()); showTab(); } }, '빼기')))),
    h('h2', {}, '화면 폭'), h('div', { style: 'padding:0 8px 24px' }, I.number('가장 넓을 때', t.max, set(t, 'max'), { min: 800, max: 2200, by: 20, base: 1560, unit: 'px' })),
  ];
}
async function addFont() {
  const f = await chooseMedia('font');
  if (!f) return;
  const name = f.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N} -]/gu, '').slice(0, 40), t = common().theme;
  if (!(t.customFonts ||= []).some((x) => x.name === name)) edit(() => t.customFonts.push({ name, src: `uploads/${f}` }));
  toast(`${name} 글꼴을 넣었습니다. 글꼴 파일을 웹에 올려도 되는지 사용 조건을 확인해 주세요.`, 7000);
  showTab();
}

/* ---------- 파일 ---------- */
export async function upload(files, kind) {
  const names = [];
  for (const f of files) {
    try {
      if (kind === 'image') { const { name, bytes } = await shrink(f); const n = await window.studio.add('image', name, bytes); names.push(n); S.images.push(n); }
      else { if (f.size > 50 * 1024 * 1024) toast('50MB가 넘는 영상은 늦게 열릴 수 있습니다. 유튜브에 올리고 주소를 넣는 편이 좋습니다.', 8000); const n = await window.studio.add('media', f.name, await f.arrayBuffer()); names.push(n); S.media.push(n); }
    } catch (e) { toast(e.message, 8000); }
  }
  if (kind === 'image') await measure(names);
  return names;
}
const uses = (name, media) => Object.entries(S.docs).filter(([, d]) => JSON.stringify(d).normalize('NFC').includes(media ? `"uploads/${name}"` : `"${name}"`)).map(([k]) => (k === 'common' ? '공통 설정' : titleOf(k)));
const FILES = { audio: [/\.(mp3|m4a|ogg|wav)$/i, 'audio/*,.mp3,.m4a,.ogg,.wav', '소리 파일'], video: [/\.(mp4|webm|mov)$/i, 'video/mp4,video/webm,video/quicktime', '영상 파일'], font: [/\.(woff2?|ttf|otf)$/i, '.woff2,.woff,.ttf,.otf', '글꼴 파일'] };
export function chooseImage(many = false) {
  return dialog((close) => {
    const picked = new Set(), box = h('div', { class: 'grid-pics' }), ok = h('button', { class: 'main', disabled: true, onclick: () => close([...picked]) }, '넣기');
    const draw = () => {
      ok.disabled = !picked.size;
      box.replaceChildren(...[...S.images].reverse().map((n) => h('div', { style: 'display:grid;gap:4px' }, h('button', { type: 'button', 'data-image': n, 'aria-pressed': String(picked.has(n)), onclick: () => { if (!many) return close([n]); picked.has(n) ? picked.delete(n) : picked.add(n); draw(); } }, h('img', { src: src(n), alt: '', loading: 'lazy' }), h('span', {}, n)), h('button', { type: 'button', class: 'quiet bad', style: 'font-size:12px;min-height:26px', onclick: async () => { const u = uses(n); if (u.length) return toast(`쓰고 있는 그림이라 지울 수 없습니다: ${u.slice(0, 3).join(', ')}`); await window.studio.drop('image', n); S.images = S.images.filter((x) => x !== n); picked.delete(n); draw(); } }, '지우기'))));
    };
    draw();
    return h('div', { class: 'body' }, h('h1', {}, '그림 고르기'), dropZone('여기에 그림을 끌어다 놓거나, 눌러서 고르세요', 'image/*', async (f) => { const n = await upload(f, 'image'); if (n.length) { if (!many) return close([n[0]]); n.forEach((x) => picked.add(x)); draw(); } }), box, h('div', { class: 'end' }, h('button', { onclick: () => close(null) }, '닫기'), many && ok));
  });
}
export function chooseMedia(kind) {
  const [re, accept, name] = FILES[kind];
  return dialog((close) => {
    const box = h('div', { class: 'stack' }), draw = () => box.replaceChildren(...S.media.filter((f) => re.test(f)).map((f) => h('div', { class: 'item' }, kind === 'audio' ? h('div', { class: 'stack' }, f, h('audio', { controls: true, preload: 'none', src: `/media/uploads/${encodeURIComponent(f)}` })) : f, h('div', { class: 'tools' }, h('button', { 'data-media': f, onclick: () => close(f) }, '쓰기'), h('button', { class: 'bad', onclick: async () => { const u = uses(f, true); if (u.length) return toast(`쓰고 있는 파일이라 지울 수 없습니다: ${u.slice(0, 3).join(', ')}`); await window.studio.drop('media', f); S.media = S.media.filter((x) => x !== f); draw(); } }, '지우기')))));
    draw();
    return h('div', { class: 'body' }, h('h1', {}, `${name} 고르기`), dropZone(`여기에 ${name}을 끌어다 놓거나, 눌러서 고르세요`, accept, async (f) => { const n = await upload(f.slice(0, 1), 'media'); if (n[0]) close(n[0]); }, false), box, h('div', { class: 'end' }, h('button', { onclick: () => close(null) }, '닫기')));
  });
}

/* ---------- 새로 만들기 ---------- */
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const label = (t, i) => h('label', { class: 'f' }, h('span', {}, t), i);
export async function newItem(col) {
  const v = await dialog((close) => {
    let images = [], video = '';
    const title = h('input', { type: 'text', name: 'title', required: true }), date = h('input', { type: 'date', name: 'date', value: today(), required: true }), role = h('input', { type: 'text', name: 'role', placeholder: '예: 그림, 글자, 편집' }), text = h('textarea', { name: 'text', style: `min-height:${col === 'writing' ? 220 : 90}px`, placeholder: col === 'writing' ? '글을 적어 주세요. 한 줄 비우면 문단이 나뉩니다.' : '설명 (없어도 됩니다)' }), url = h('input', { type: 'text', inputmode: 'url', name: 'video', placeholder: 'https://youtu.be/...' }), box = h('div', { class: 'grid-pics', style: 'max-height:220px' });
    const draw = () => box.replaceChildren(...images.map((n, i) => h('div', {}, h('button', { type: 'button', title: '맨 앞으로', onclick: () => { images.splice(i, 1); images.unshift(n); draw(); } }, h('img', { src: src(n), alt: '' }), h('span', {}, i ? '맨 앞으로' : '대표 그림')), h('button', { type: 'button', class: 'quiet bad', onclick: () => { images.splice(i, 1); draw(); } }, '빼기'))));
    const film = h('button', { type: 'button', onclick: async () => { const f = await pickInside(); if (f) { video = `uploads/${f}`; film.textContent = f; } } }, '영상 파일 넣기');
    const pickInside = async () => { const { chooseFiles } = await import('./ui.js'); const f = await chooseFiles(FILES.video[1], false); return f.length ? (await upload(f, 'media'))[0] : null; };
    return h('form', { onsubmit: (e) => { e.preventDefault(); close({ title: title.value.trim(), date: date.value, role: role.value.trim(), text: text.value, images, video: url.value.trim() || video }); } },
      h('h1', {}, `${COLLECTIONS[col]}에 올리기`), label('제목', title), h('div', { class: 'two' }, label('날짜', date), col === 'portfolio' && label('맡은 일', role)),
      dropZone(col === 'comics' ? '만화 칸을 순서대로 끌어다 놓거나, 눌러서 고르세요' : '그림을 끌어다 놓거나, 눌러서 고르세요', 'image/*', async (f) => { images.push(...(await upload(f.sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true })), 'image'))); draw(); }), box,
      col !== 'writing' && h('div', { class: 'two' }, label('영상 주소 (유튜브, 비메오)', url), label('또는', film)), label(col === 'writing' ? '글' : '설명', text),
      h('div', { class: 'end' }, h('button', { type: 'button', onclick: () => close(null) }, '그만두기'), h('button', { class: 'main', type: 'submit' }, '만들기')));
  });
  if (!v) return;
  const key = `item/${col}/${v.date || today()}-${uid().slice(1, 6)}`;
  S.docs[key] = makeItem(col, v);
  await window.studio.save(key, S.docs[key]);
  go(key);
}
export async function newPage() {
  const v = await dialog((close) => {
    const title = h('input', { type: 'text', name: 'title', required: true }), slug = h('input', { type: 'text', name: 'slug', required: true, pattern: '[a-z0-9][a-z0-9\\-]*', maxlength: '40', placeholder: '예: goods', title: '영어 소문자, 숫자, - 만 쓸 수 있습니다' }), from = h('select', { name: 'from' }, h('option', { value: '' }, '빈 페이지'), pageKeys().filter((k) => k !== 'page/404').map((k) => h('option', { value: k }, `${titleOf(k)} 복사`))), paper = h('select', { name: 'paper' }, h('option', { value: 'white' }, '흰 종이 (개인 작업)'), h('option', { value: 'black' }, '검은 종이 (의뢰 작업)')), menu = h('input', { type: 'checkbox', name: 'menu', checked: true }), bad = h('p', { class: 'note bad', hidden: true });
    menu.checked = true;
    return h('form', { onsubmit: (e) => { e.preventDefault(); if (S.docs[`page/${slug.value}`] || ['home', '404', 'uploads'].includes(slug.value)) { bad.textContent = '이미 있는 주소입니다. 다른 주소를 적어 주세요.'; bad.hidden = false; return; } close({ title: title.value.trim(), slug: slug.value, from: from.value, paper: paper.value, menu: menu.checked }); } },
      h('h1', {}, '새 페이지'), label('페이지 이름', title), label('주소 (영어 소문자와 숫자)', slug), h('div', { class: 'two' }, label('처음 모양', from), label('종이', paper)), h('label', { class: 'check' }, menu, '위쪽 메뉴에도 넣기'), bad, h('div', { class: 'end' }, h('button', { type: 'button', onclick: () => close(null) }, '그만두기'), h('button', { class: 'main', type: 'submit' }, '만들기')));
  });
  if (!v) return;
  const copy = v.from && JSON.parse(JSON.stringify(S.docs[v.from]));
  if (copy) walk(copy.sections, (b) => (b.id = uid()));
  const key = `page/${v.slug}`;
  S.docs[key] = { slug: v.slug, title: v.title, description: '', paper: v.paper, sections: copy ? copy.sections : [{ ...fresh.section(), s: { pt: 72, pb: 112 }, children: [block('text', { tag: 'h1', html: v.title.replace(/[&<>]/g, '') }), fresh.p()] }] };
  if (v.menu) { let m; walk(common().header, (b) => { if (b.type === 'menu') m ??= b; }); m?.items.push({ label: v.title, to: `${v.slug}/` }); }
  await window.studio.save(key, S.docs[key]);
  await window.studio.save('common', common());
  go(key);
}
async function removeDoc(key) {
  const page = key.startsWith('page/'), t = titleOf(key);
  if (!(await confirmBox(`'${t}' 지우기`, page ? '이 페이지와 메뉴의 링크를 지웁니다. 지운 파일은 사이트 폴더의 .trash에 남습니다.' : '이 작품을 지웁니다. 지운 파일은 사이트 폴더의 .trash에 남습니다.', '지우기', true))) return;
  await flush();
  if (page) { const to = `${S.docs[key].slug}/`; [...common().header, ...common().footer].forEach((s) => walk([s], (b) => { if (b.type === 'menu') b.items = b.items.filter((x) => x.to !== to); })); await window.studio.save('common', common()); }
  await window.studio.remove(key);
  delete S.docs[key];
  forget(key);
  go(page ? 'page/home' : `page/${key.split('/')[1]}`);
}
async function dropSamples() {
  const keys = Object.keys(S.docs).filter((k) => S.docs[k].sample);
  if (!(await confirmBox('예시 모두 지우기', `예시 ${keys.length}개를 지웁니다. 내가 올린 작품은 그대로 둡니다.`, '지우기', true))) return;
  await flush();
  for (const k of keys) { await window.studio.remove(k); delete S.docs[k]; forget(k); }
  for (const n of [...S.images]) if (n.startsWith('sample-') && !uses(n).length) { await window.studio.drop('image', n); S.images = S.images.filter((x) => x !== n); }
  for (const n of [...S.media]) if (n.startsWith('sample-') && !uses(n, true).length) { await window.studio.drop('media', n); S.media = S.media.filter((x) => x !== n); }
  go(S.docs[S.key] ? S.key : 'page/home');
  toast('예시를 지웠습니다.');
}

/* ---------- 아무것도 고르지 않았을 때: 페이지 설정 ---------- */
export function pageSettings() {
  const d = doc(), it = isItem(), key = S.key, set = (k) => (v, live) => { edit(() => { if (v === undefined || v === '') { if (['title', 'summary', 'role', 'description', 'cover'].includes(k)) d[k] = ''; else delete d[k]; } else d[k] = v; }, { live }); if (!live) showTab(); };
  const home = key === 'page/home';
  return [
    h('div', { class: 'who' }, h('strong', {}, it ? '작품 설정' : '페이지 설정')),
    h('p', { class: 'note' }, '화면에서 블록을 누르면 여기서 고칩니다. 글은 두 번 누르면 바로 고칠 수 있습니다.'),
    h('div', { class: 'fields' },
      !home && I.text(it ? '제목' : '페이지 이름', d.title, set('title')),
      it && I.text('날짜', d.date, set('date'), { type: 'date' }), it && key.includes('/portfolio/') && I.text('맡은 일', d.role, set('role')),
      I.area(it ? '한 줄 설명 (목록과 공유할 때 보입니다)' : '페이지 설명 (검색과 공유할 때 보입니다)', it ? d.summary : d.description, set(it ? 'summary' : 'description')),
      it && I.imageField('대표 그림', d.cover, set('cover')), it && I.check('임시 저장 (공개하지 않기)', d.draft, set('draft')), it && d.sample && I.check('예시 표시', d.sample, set('sample')),
      !it && I.select('종이', d.paper || 'white', [['white', '흰 종이'], ['black', '검은 종이']], set('paper')),
      h('h2', { style: 'font-size:14px;margin:12px 0 0' }, '배경 소리'), I.soundOf(d, true),
      key !== 'page/404' && !home && h('button', { class: 'bad', 'data-do': 'removedoc', onclick: () => removeDoc(key) }, it ? '이 작품 지우기' : '이 페이지 지우기')),
  ];
}
export { picturesOf, itemInfo, allSections };
