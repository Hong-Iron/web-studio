/** 오른쪽: 고른 블록의 모든 설정 */
import { COLLECTIONS, DOODLES, crayonOf, doodleSvg, mixProblem } from '/engine/lib/render.js';
import { S, doc, common, isItem, find, edit, commit, measure } from './state.js';
import { still } from '/engine/lib/shape.js';
import { NAMES, TAGS, BLOTS, DOODLE_NAMES, LINES, ANIMS, FONTS, uid } from './parts.js';
import { h, toast } from './ui.js';
import { shape, play, pick, copySel, removeSel, step, write } from './canvas.js';
import { chooseImage, chooseMedia, pageLinks } from './panels.js';
import { talkDialog, VOTE_OLD } from './talk.js';

const root = document.getElementById('inspector'), open = new Set(['내용', '배치']);
export const crayon = () => { const c = common().theme.crayons || {}; return [['var(--ink)', '기본'], ...Object.keys(c).map((k) => [`var(--${k})`, { red: '빨강', blue: '파랑', green: '초록', yellow: '노랑' }[k] || k]), ['var(--paper)', '종이'], ['var(--soft)', '연한 글씨'], ['var(--ghost)', '얼룩 회색']]; };
const real = (v) => { const m = String(v || '').match(/^var\(--(\w+)\)$/); if (!m) return v; const t = common().theme, p = doc().paper === 'black' ? 'black' : 'white'; return t.crayons?.[m[1]] || t[p]?.[m[1]] || '#888888'; };

/* ---------- 입력칸 ---------- */
export const wrap = (label, input, reset) => h('label', { class: 'f' }, h('span', {}, label, reset), input);
export const text = (label, v, set, o = {}) => wrap(label, h(o.long ? 'textarea' : 'input', { ...(o.long ? {} : { type: o.type || 'text' }), placeholder: o.hint || '', value: v ?? '', oninput: (e) => set(e.target.value, true), onchange: () => commit() }));
const fill = (e, v) => { e.value = v ?? ''; return e; };
export const area = (label, v, set, hint) => wrap(label, fill(h('textarea', { placeholder: hint || '', oninput: (e) => set(e.target.value, true), onchange: () => commit() }), v));
export function number(label, v, set, { min = 0, max = 100, by = 1, base, unit = '' } = {}) {
  const shown = v ?? base, r = h('input', { type: 'range', min: String(min), max: String(max), step: String(by), 'aria-label': label }), n = h('input', { type: 'number', step: String(by), placeholder: base === undefined ? '자동' : String(base) });
  r.value = shown ?? min; n.value = v ?? '';
  r.oninput = () => { n.value = r.value; set(Number(r.value), true); };
  n.oninput = () => { if (n.value !== '') r.value = n.value; set(n.value === '' ? undefined : Number(n.value), true); };
  r.onchange = n.onchange = () => commit();
  const reset = v !== undefined && v !== '' && h('button', { type: 'button', onclick: (e) => { e.preventDefault(); set(undefined); show(); } }, '기본값');
  return h('div', { class: 'f' }, h('span', {}, `${label}${unit && ` (${unit})`}`, reset), h('div', { class: 'pair' }, r, n));
}
export const select = (label, v, list, set) => { const s = h('select', { onchange: (e) => { set(e.target.value); show(); } }, list.map(([k, t]) => h('option', { value: String(k) }, t))); s.value = String(v ?? ''); return wrap(label, s); };
export const check = (label, v, set) => { const i = h('input', { type: 'checkbox', onchange: (e) => { set(e.target.checked); show(); } }); i.checked = !!v; return h('label', { class: 'check' }, i, label); };
export function color(label, v, set, { none = '기본' } = {}) {
  const pickr = h('input', { type: 'color', 'aria-label': `${label} 직접 고르기`, oninput: (e) => set(e.target.value, true), onchange: () => { commit(); show(); } });
  const c = real(v); pickr.value = /^#[\da-f]{6}$/i.test(c || '') ? c : '#141414';
  return h('div', { class: 'f' }, h('span', {}, label), h('div', { class: 'colors' }, none && h('button', { type: 'button', class: 'none', 'aria-pressed': String(!v), onclick: () => { set(undefined); show(); } }, none), crayon().map(([k, n]) => h('button', { type: 'button', title: n, 'aria-label': n, 'aria-pressed': String(v === k), style: `--c:${real(k)}`, onclick: () => { set(k); show(); } })), pickr));
}
export function link(label, v, set) {
  const pages = pageLinks(), own = v && v !== 'mail' && !pages.some(([k]) => k === v);
  const s = h('select', { onchange: (e) => { set(e.target.value === '*' ? 'https://' : e.target.value === '-' ? '' : e.target.value); show(); } }, h('option', { value: '-' }, '연결 안 함'), pages.map(([k, t]) => h('option', { value: k || '/' }, t)), h('option', { value: 'mail' }, '메일 쓰기'), h('option', { value: '*' }, '다른 사이트 주소'));
  s.value = own ? '*' : v || '-';
  return h('div', { class: 'stack' }, wrap(label, s), own && text('주소', v, set, { hint: 'https://' }));
}
const image = (label, v, set) => h('div', { class: 'f' }, h('span', {}, label), h('button', { type: 'button', class: 'thumb', onclick: async () => { const n = await chooseImage(); if (n?.length) { await measure(n); set(n[0]); show(); } } }, v ? h('img', { src: `/images/${encodeURIComponent(v)}`, alt: '' }) : null, v || '그림 고르기'));
function images(b) {
  const swap = (i, d) => { edit(() => { const [x] = b.srcs.splice(i, 1); b.srcs.splice(i + d, 0, x); }); show(); };
  return h('div', { class: 'stack' }, (b.srcs || []).map((n, i) => h('div', { class: 'item' }, h('img', { src: `/images/${encodeURIComponent(n)}`, alt: n }), h('div', { class: 'tools' }, h('button', { disabled: i === 0, onclick: () => swap(i, -1) }, '앞으로'), h('button', { disabled: i === b.srcs.length - 1, onclick: () => swap(i, 1) }, '뒤로'), h('button', { class: 'bad', onclick: () => { edit(() => b.srcs.splice(i, 1)); show(); } }, '빼기')))), h('button', { onclick: async () => { const n = await chooseImage(true); if (n?.length) { await measure(n); edit(() => (b.srcs ??= []).push(...n)); show(); } } }, '그림 넣기'));
}
export const media = (label, kind, v, set, hint) => h('div', { class: 'stack' }, h('div', { class: 'f' }, h('span', {}, label), h('button', { type: 'button', onclick: async () => { const f = await chooseMedia(kind); if (f) { set(`uploads/${f}`); show(); } } }, v ? String(v).replace('uploads/', '') : kind === 'audio' ? '소리 파일 고르기' : '영상 파일 고르기')), hint && text('또는 유튜브, 비메오 주소', v && !String(v).startsWith('uploads/') ? v : '', set, { hint }));
const list = (o) => Object.entries(o);
/** 낙서 고르기. many면 여러 개를 켜고 끕니다. */
export function doodles(label, on, tap, seed = 1) {
  return h('div', { class: 'f' }, h('span', {}, label), h('div', { class: 'blots' }, Object.keys(DOODLES).map((k) => { const x = h('button', { type: 'button', title: DOODLE_NAMES[k], 'aria-label': DOODLE_NAMES[k], 'data-kind': k, 'aria-pressed': String(on(k)), onclick: () => tap(k) }); x.innerHTML = doodleSvg(k, seed, crayonOf(k)); return x; })));
}

/* ---------- 블록마다 다른 내용 ---------- */
function content(b) {
  const set = (k) => (v, live) => edit(() => { if (v === undefined || v === '') delete b[k]; else b[k] = v; }, { live });
  const words = h('button', { onclick: () => write(b.id) }, '화면에서 글 고치기');
  switch (b.type) {
    case 'section': return [select('종이', b.paper || '', [['', '페이지와 같게'], ['white', '흰 종이'], ['black', '검은 종이']], set('paper')), check('화면 끝까지 꽉 채우기', b.wide, set('wide'))];
    case 'text': return [select('종류', b.tag || 'p', list(TAGS), (v) => edit(() => { const plain = !['p', 'list'].includes(v); if (plain && ['p', 'list', undefined].includes(b.tag)) b.html = String(b.html || '').replace(/<\/(p|li)>\s*<(p|li)>/g, '<br>').replace(/<\/?(p|ul|ol|li)>/g, ''); else if (!plain && !['p', 'list', undefined].includes(b.tag)) b.html = v === 'list' ? `<ul><li>${b.html}</li></ul>` : `<p>${b.html}</p>`; b.tag = v; })), words, ['h1', 'h2', 'h3', 'quote'].includes(b.tag) && link('이동할 곳', b.to, set('to'))];
    case 'title': return [select('종류', b.tag || 'h1', list(TAGS).slice(0, 3), set('tag')), words];
    case 'meta': return [check('큰 글씨로 읽기 버튼', b.reader, set('reader'))];
    case 'image': return [image('그림', b.src, set('src')), text('그림 설명 (화면을 못 보는 사람에게 읽어 줍니다)', b.alt, set('alt')), select('자르기', b.ratio || '', [['', '원래 비율'], ['1:1', '정사각형'], ['4:3', '가로 4:3'], ['16:9', '가로 16:9'], ['3:4', '세로 3:4'], ['9:16', '세로 9:16']], set('ratio')), b.ratio && number('보이는 부분 가로', b.fx, set('fx'), { base: 50 }), b.ratio && number('보이는 부분 세로', b.fy, set('fy'), { base: 50 }), link('이동할 곳', b.to, set('to'))];
    case 'images': return [images(b), select('배치 방식', b.layout || 'stack', [['stack', '아래로 이어서 (만화)'], ['row', '옆으로'], ['grid', '바둑판']], set('layout')), b.layout && b.layout !== 'stack' && number('한 줄 개수', b.cols, set('cols'), { min: 1, max: 6, base: 3 })];
    case 'video': return [media('영상', 'video', b.src, set('src'), 'https://youtu.be/...'), image('첫 장면 그림 (비워 두면 유튜브의 첫 장면)', b.cover, set('cover')), check('소리 없이 자동으로 반복 재생', b.auto, set('auto'))];
    case 'audio': return [media('소리 파일', 'audio', b.src, set('src')), text('버튼 글씨', b.label, set('label')), number('소리 크기', b.volume, set('volume'), { base: 80 }), check('반복 재생', b.loop, set('loop'))];
    case 'button': return [text('글씨', b.label, set('label')), link('이동할 곳', b.to, set('to')), check('테두리 없이 밑줄만', b.plain, set('plain')), !b.plain && check('검게 채우기', b.fill, set('fill'))];
    case 'blot': {
      const pic = b.kind === 'image', off = (k, label) => check(label, b[k] !== false, (v) => edit(() => { if (v) delete b[k]; else b[k] = false; }));
      const seeds = Array.from({ length: 8 }, (_, i) => i + 1 + Math.floor(((b.seed || 1) - 1) / 8) * 8);
      return [select('종류', b.kind || 'ink', list(BLOTS), async (v) => { if (v === 'image' && !b.src) { const n = await chooseImage(); if (!n?.length) return show(); await measure(n); edit(() => { b.kind = v; b.src = n[0]; }); show(); } else edit(() => (b.kind = v)); }),
        pic && image('그림 (배경이 투명한 PNG가 좋습니다)', b.src, set('src')), pic && check('한 가지 색으로 칠하기', b.tint, set('tint')),
        !pic && h('div', { class: 'f' }, h('span', {}, '모양'), h('div', { class: 'blots' }, seeds.map((n) => { const x = h('button', { type: 'button', 'aria-label': `모양 ${n}`, 'aria-pressed': String((b.seed || 1) === n), onclick: () => { edit(() => (b.seed = n)); show(); } }); x.innerHTML = still({ k: 'ink', s: n, r: b.rough ?? 45, n: 0 }); return x; }))),
        !pic && h('button', { type: 'button', 'data-do': 'reblot', onclick: () => { edit(() => (b.seed = Math.floor(Math.random() * 900) + 1)); show(); } }, '다른 모양 보기'),
        !pic && check('열 때마다 다른 모양 (실제 사이트에서만)', b.vary, set('vary')),
        !pic && b.kind !== 'spray' && number('거친 정도', b.rough, set('rough'), { base: 45 }), !pic && number('튄 방울', b.drops, set('drops'), { max: 30, base: 6, unit: '개' }),
        !pic && number('혼자 일렁이는 정도', b.move, set('move'), { base: 30 }),
        select('마우스 반응', b.react || 'push', [['push', '밀려납니다'], ['pull', '끌려옵니다'], ['none', '가만히 있습니다']], set('react')),
        off('drag', '방문자가 끌어서 옮길 수 있음'), b.drag !== false && off('home', '놓으면 제자리로 돌아오기'), off('splash', '누르면 잉크 튀기'), !pic && b.kind !== 'spray' && check('눈 달기 (마우스를 쳐다봅니다)', b.eyes, set('eyes'))];
    }
    case 'doodle': {
      const own = b.shape === 'image';
      return [select('그림 종류', own ? 'image' : 'drawn', [['drawn', '기본 낙서'], ['image', '내 그림 (캐릭터)']], async (v) => { if (v !== 'image') { edit(() => (b.shape = 'star')); return show(); } let n = b.src; if (!n) { const l = await chooseImage(); if (!l?.length) return show(); await measure(l); n = l[0]; } edit(() => { b.shape = 'image'; b.src = n; }); show(); }),
        own && image('그림 (배경이 투명한 PNG나 WebP)', b.src, set('src')), own && image('따로 움직일 얼굴 (없어도 됩니다)', b.face, set('face')), own && b.face && h('button', { type: 'button', onclick: () => { edit(() => delete b.face); show(); } }, '얼굴 빼기'), own && h('p', { class: 'note' }, '얼굴은 몸과 같은 크기의 투명한 그림으로 넣어 주세요. 눈과 입이 마우스를 따라 움직입니다.'),
        !own && doodles('모양', (k) => (b.shape || 'star') === k, (k) => { edit(() => (b.shape = k)); show(); }, b.seed || 1),
        !own && h('button', { type: 'button', 'data-do': 'redoodle', onclick: () => { edit(() => (b.seed = Math.floor(Math.random() * 900) + 1)); show(); } }, '다시 그리기'),
        !own && color('색칠', b.fill === 'none' ? '' : b.fill, set('fill'), { none: '원래 색' }), !own && check('선만 그리기', b.fill === 'none', (v) => edit(() => { if (v) b.fill = 'none'; else delete b.fill; })), !own && number('선 굵기', b.width, set('width'), { min: 1, max: 14, by: 0.5, base: 5 }),
        number('혼자 움직이는 정도', b.move, set('move'), { base: 40 }), select('마우스 반응', b.react || 'push', [['push', '밀려납니다'], ['pull', '끌려옵니다'], ['none', '가만히 있습니다']], set('react')),
        check('방문자가 집어서 던질 수 있음', b.drag !== false, (v) => edit(() => { if (v) delete b.drag; else b.drag = false; }))];
    }
    case 'vote': return [text('왼쪽 버튼 이름', b.up, set('up'), { hint: '좋아요' }), text('오른쪽 버튼 이름', b.down, set('down'), { hint: '싫어요' }), h('button', { type: 'button', 'data-do': 'talk', onclick: async () => { if (await talkDialog()) show(); } }, common().comments?.url ? '댓글 연결 바꾸기' : '댓글 연결하기'), h('p', { class: 'note' }, !common().comments?.url ? '아직 연결하지 않았습니다. 지금은 방문자가 누른 기록이 그 브라우저에만 남습니다.' : !(common().comments.v >= 2) ? VOTE_OLD : '누른 수는 댓글을 모으는 구글 시트에 함께 쌓입니다.')];
    case 'comments': return [text('제목', b.label, set('label'), { hint: '댓글' }), text('입력칸 안내 글', b.hint, set('hint')), h('button', { type: 'button', 'data-do': 'talk', onclick: async () => { if (await talkDialog()) show(); } }, common().comments?.url ? '댓글 연결 바꾸기' : '댓글 연결하기'), !common().comments?.url && h('p', { class: 'note' }, '아직 연결하지 않았습니다. 지금은 방문자가 쓴 댓글이 그 방문자의 브라우저에만 남습니다.')];
    case 'pad': return [text('안내 글', b.hint, set('hint')), select('종이 모양', b.ratio || '5:4', [['5:4', '가로 5:4'], ['16:9', '가로 16:9'], ['1:1', '정사각형'], ['3:4', '세로 3:4']], set('ratio')), h('div', { class: 'f' }, h('span', {}, '색'), h('div', { class: 'colors' }, (b.colors || []).map((c, i) => h('input', { type: 'color', value: c, 'aria-label': `색 ${i + 1}`, onchange: (e) => edit(() => (b.colors[i] = e.target.value)) })), h('button', { class: 'none', onclick: () => { edit(() => (b.colors ??= []).push('#ff7a00')); show(); } }, '추가'), b.colors?.length > 1 && h('button', { class: 'none', onclick: () => { edit(() => b.colors.pop()); show(); } }, '빼기')))];
    case 'list': {
      const choose = (v) => { const was = b.collection; b.collection = v; const bad = !isItem() && mixProblem(doc()); b.collection = was; if (bad) return toast('의뢰 작업과 개인 작업은 한곳에 섞을 수 없습니다. 첫 화면에서는 구역을 나누고 다른 페이지에서는 따로 두세요.'); edit(() => (b.collection = v)); };
      return [select('보여 줄 내용', b.collection, list(COLLECTIONS), choose), select('보여 주는 방법', b.layout || 'scatter', [['scatter', '크기를 섞은 갤러리'], ['orbit', '돌아가는 작품 목록 (한 장씩 넘기기)'], ['ring', '돌아가는 작품 목록 (첫 화면용)'], ['book', '만화책 (마우스를 올리면 펼쳐짐)'], ['cover', '그림만'], ['reel', '만화 칸 미리 보기'], ['cuts', '긴 만화 한 장'], ['titles', '글 제목 크게'], ['lines', '글 제목 줄 목록']], set('layout')), number('개수 (0이면 모두)', b.count, set('count'), { max: 24, base: 0 }), number('앞에서 건너뛰기', b.skip, set('skip'), { max: 24, base: 0 }), (b.layout || 'scatter') === 'scatter' && check('그림 작게', b.dense, set('dense')), b.layout === 'titles' && check('썸네일 보이기', b.thumb !== false, (v) => edit(() => { if (v) delete b.thumb; else b.thumb = false; })), b.layout === 'book' && number('뒤에 겹쳐 둘 장 수', b.leaves, set('leaves'), { min: 1, max: 4, base: 3 }), b.layout === 'book' && text('펼친 장에 적을 글', b.peek, set('peek'), { hint: '이미지 보기' }), b.layout === 'book' && check('제목과 설명 숨기기', b.plain, set('plain')), (b.layout || 'scatter') === 'scatter' && !b.dense && select('한 줄 개수', b.cols || '', [['', '크기를 섞어서'], [1, '1개'], [2, '2개'], [3, '3개'], [4, '4개']], set('cols')), !['orbit', 'ring'].includes(b.layout) && select('이동할 곳', b.to || '', [['', '작품을 엽니다'], ['index', '목록 페이지를 엽니다']], set('to')), ...orbit(b, set), text('빈 상태 문구', b.empty, set('empty'), { hint: '아직 비어 있습니다.' })];
    }
    case 'logo': return [image('로고 이미지 (비우면 기본 로고)', b.src, set('src')), b.src && check('글자색으로 칠하기', b.mono, set('mono')), b.src && h('button', { onclick: () => { edit(() => { delete b.src; }); show(); } }, '기본 로고로')];
    case 'menu': return [h('div', { class: 'stack' }, (b.items ??= []).map((it, i) => h('div', { class: 'item' }, h('div', { class: 'stack' }, text('글씨', it.label, (v, live) => edit(() => (it.label = v), { live })), link('이동할 곳', it.to, (v, live) => edit(() => (it.to = v), { live }))), h('div', { class: 'tools' }, h('button', { disabled: !i, 'aria-label': '앞으로', onclick: () => { edit(() => { b.items.splice(i, 1); b.items.splice(i - 1, 0, it); }); show(); } }, '앞'), h('button', { class: 'bad', onclick: () => { edit(() => b.items.splice(i, 1)); show(); } }, '빼기')))), h('button', { onclick: () => { edit(() => b.items.push({ label: '새 메뉴', to: '' })); show(); } }, '메뉴 추가')), check('밑줄 메뉴로', b.under, set('under'))];
    case 'space': return [number('높이', b.height, set('height'), { max: 400, base: 40, unit: 'px' })];
    case 'group': return [select('배치 방향', b.dir || '', [['', '위에서 아래로'], ['row', '옆으로']], set('dir'))];
    default: return [];
  }
}
const orbit = (b, set) => !['orbit', 'ring'].includes(b.layout) ? [] : [
  text('가운데 제목', b.title, set('title')),
  number('표시할 그림 수', b.cards, set('cards'), { min: 8, max: 80, base: 46 }), number('기울기', b.tilt, set('tilt'), { min: 0, max: 88, base: b.layout === 'ring' ? 62 : 58, unit: '도' }),
  number('목록 크기', b.radius, set('radius'), { min: 50, max: 200, by: 5, base: 100, unit: '%' }),
  b.layout === 'ring' && number('회전 속도', b.speed, set('speed'), { max: 200, base: 30 }), b.layout === 'orbit' && check('처음 열 때 돌며 다가오기', b.intro !== false, (v) => edit(() => { if (v) delete b.intro; else b.intro = false; })),
  h('p', { class: 'note' }, '움직이는 모습은 위의 미리 보기에서 볼 수 있습니다.')];
function style(b) {
  const s = shape(b), pc = b.s || {}, mob = S.view === 'mobile', base = (k, d) => (mob ? pc[k] ?? d : d);
  const set = (k) => (v, live) => edit(() => { const o = shape(b); if (v === undefined || v === '') delete o[k]; else o[k] = v; }, { live, look: !['hide'].includes(k) });
  const n = (label, k, o) => number(label, s[k], set(k), { ...o, base: base(k, o.base) });
  if (b.type === 'section') return { 배치: [n('위 여백', 'pt', { max: 300, base: 0, unit: 'px' }), n('아래 여백', 'pb', { max: 300, base: 0, unit: 'px' }), n('줄 간격', 'gap', { max: 200, base: 0, unit: 'px' }), n('최소 높이', 'minh', { max: 100, base: 0, unit: '화면 %' }), !mob && n('내용 폭', 'maxw', { min: 400, max: 2000, by: 10, base: 1560, unit: 'px' })], '색과 투명도': [color('바탕색', s.bg, set('bg')), color('글자와 선 색', s.color, set('color')), n('투명도', 'opacity', { base: 100, unit: '%' })], hide: [check(mob ? '모바일에서 숨기기' : 'PC에서 숨기기', s.hide, set('hide'))] };
  const hit = find(b.id), inSec = hit.parent?.type === 'section', free = mob ? ('free' in s ? s.free : pc.free) : s.free;
  const toFree = (v) => edit(() => { const o = shape(b); if (v) { const e = document.getElementById('canvas').contentDocument.getElementById(`b-${b.id}`), p = e.offsetParent, r = e.getBoundingClientRect(), q = p.getBoundingClientRect(); Object.assign(o, { free: true, x: Math.round(((r.left - q.left) / q.width) * 1000) / 10, y: Math.round(((r.top - q.top) / q.height) * 1000) / 10, w: Math.round(r.width), z: o.z ?? 1 }); } else { if (mob) o.free = false; else delete o.free; } });
  const place = [check('겹쳐서 자유롭게 배치', free, toFree),
    ...(free ? [n('가로 위치', 'x', { min: -20, max: 120, by: 0.5, base: 0, unit: '%' }), n('세로 위치', 'y', { min: -60, max: 160, by: 0.5, base: 0, unit: '%' }), n('크기', 'w', { min: 16, max: 1400, base: undefined, unit: 'px' })]
      : [inSec && n('시작 칸', 'col', { min: 1, max: 24, base: 1 }), inSec && n('차지하는 칸 (24칸 중)', 'span', { min: 1, max: 24, base: 24 }), inSec && !mob && n('줄 번호', 'row', { min: 1, max: 20, base: undefined }), inSec && !mob && s.row && n('차지하는 줄', 'rows', { min: 1, max: 8, base: 1 }), n('너비 고정', 'w', { min: 16, max: 1400, base: undefined, unit: 'px' }), mob && n('순서', 'order', { min: -5, max: 20, base: 0 }), select('가로 맞춤', s.side || '', [['', '기본'], ['start', '왼쪽'], ['center', '가운데'], ['end', '오른쪽']], set('side')), select('세로 맞춤', s.valign || '', [['', '위'], ['center', '가운데'], ['end', '아래'], ['stretch', '꽉 채우기']], set('valign')), n('위 여백', 'mt', { min: -200, max: 300, base: 0, unit: 'px' }), n('아래 여백', 'mb', { min: -200, max: 300, base: 0, unit: 'px' })]),
    n('들여쓰기', 'indent', { max: 300, base: 0, unit: 'px' }), n('안쪽 여백', 'pad', { max: 120, base: 0, unit: 'px' }), ['group', 'images', 'menu'].includes(b.type) && n('간격', 'gap', { max: 160, base: 0, unit: 'px' }), n('기울기', 'rotate', { min: -45, max: 45, by: 0.5, base: 0, unit: '도' }), n('앞뒤 순서', 'z', { min: -5, max: 20, base: 0 })];
  const words = ['text', 'title', 'meta', 'button', 'audio', 'menu', 'list', 'logo'].includes(b.type) && [n(b.type === 'logo' ? '로고 높이' : '글자 크기', 'size', { min: 12, max: 240, base: undefined, unit: 'px' }), b.type !== 'logo' && select('글꼴', s.font || '', [['', '기본'], ...list(FONTS), ...(common().theme.customFonts || []).map((f) => [f.name, f.name])], set('font')), b.type !== 'logo' && select('굵기', s.weight || '', [['', '기본'], ['400', '보통'], ['500', '조금 굵게'], ['600', '굵게'], ['700', '아주 굵게']], set('weight')), n('줄 간격', 'lh', { min: 0.8, max: 3, by: 0.05, base: undefined }), n('글자 간격', 'ls', { min: -10, max: 50, base: 0 }), b.type === 'text' && n('첫 줄 들여쓰기', 'hang', { min: -40, max: 120, base: 0, unit: 'px' }), n('최대 폭', 'maxw', { min: 5, max: 60, base: undefined, unit: '글자' })];
  return { 배치: place, 글자: [...(words || []), select('정렬', s.align || '', [['', '기본'], ['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']], set('align'))], '색과 투명도': [color('글자와 선 색', s.color, set('color')), color('바탕색', s.bg, set('bg'), { none: '없음' }), n('투명도', 'opacity', { base: 100, unit: '%' }), b.type === 'blot' && check('겹친 곳을 진하게', s.blend, set('blend')), b.type !== 'blot' && n('모서리 둥글기', 'radius', { max: 200, base: 0, unit: 'px' })], hide: [check(mob ? '모바일에서 숨기기' : 'PC에서 숨기기', s.hide, set('hide'))] };
}
const LINE_BASE = { image: { type: 'none' }, video: { type: 'none' }, list: { type: 'none' }, button: { type: 'pen', width: 2.4 }, pad: { type: 'none' }, line: { type: 'pen', width: 2.4 } };
function lines(b) {
  const now = b.line || LINE_BASE[b.type] || { type: 'none' }, set = (k) => (v, live) => edit(() => { b.line = { ...now, ...b.line, [k]: v }; if (v === undefined) delete b.line[k]; }, { live });
  const own = !LINE_BASE[b.type] && b.type !== 'images';
  return [select('선 종류', now.type || 'pen', list(LINES), (v) => edit(() => { b.line = { ...now, ...b.line, type: v }; if (v === 'plain') b.line.width = 1; else if (v === 'pen') b.line.width = 2.6; else if (v !== 'none' && !(b.line.width > 1)) b.line.width = 8; })), ...(now.type === 'none' ? [] : [number('굵기', now.width, set('width'), { min: 1, max: 40, by: 0.2, base: now.type === 'pen' ? 2.4 : 1, unit: 'px' }), now.type !== 'plain' && number('삐뚤빼뚤', now.wobble, set('wobble'), { max: 20, by: 0.5, base: 2.5 }), color('선 색', now.color, set('color')), own && select('위치', now.side || 'all', [['all', '네 면'], ['top', '위'], ['bottom', '아래']], set('side')), now.type !== 'plain' && check('그려지는 모습 보이기', now.draw !== false, set('draw')), now.type !== 'plain' && h('button', { onclick: () => { edit(() => { b.line = { ...now, seed: Math.floor(Math.random() * 900) + 1 }; }); } }, '선 다시 긋기')])];
}
function motion(b) {
  const a = b.anim || {}, set = (k) => (v, live) => { edit(() => { b.anim = { ...a, ...b.anim, [k]: v }; if (b.anim.type === 'none') delete b.anim; }, { live }); if (!live) setTimeout(() => play(b.id), 30); };
  const loop = ['wiggle', 'float', 'boil', 'pulse', 'shake', 'spin'].includes(a.type);
  return [select('애니메이션', a.type || 'none', list(ANIMS), (v) => { edit(() => { if (v === 'none') delete b.anim; else { const l = ['wiggle', 'float', 'boil', 'pulse', 'shake', 'spin'].includes(v); b.anim = { on: 'view', ...b.anim, type: v, dur: l ? { float: 3000, spin: 4000, boil: 450 }[v] || 900 : 800, repeat: l ? 'loop' : 1 }; } }); setTimeout(() => play(b.id), 30); }), ...(a.type ? [select('시작 시점', a.on || 'view', [['view', '화면에 보일 때'], ['load', '페이지를 열 때'], ['hover', '마우스를 올릴 때'], ['click', '누를 때']], set('on')), number('걸리는 시간', a.dur, set('dur'), { min: 100, max: 8000, by: 50, base: 700, unit: '1/1000초' }), number('대기 시간', a.delay, set('delay'), { max: 5000, by: 50, base: 0, unit: '1/1000초' }), number('세기', a.power, set('power'), { max: 300, by: 5, base: 100, unit: '%' }), select('반복', a.repeat || 1, [[1, '한 번'], [2, '두 번'], [3, '세 번'], ['loop', '계속']], set('repeat')), h('button', { onclick: () => play(b.id) }, '애니메이션 보기'), loop && h('p', { class: 'note' }, '방문자가 기기에서 동작 줄이기를 켜 두면 움직이지 않습니다.')] : [])];
}
export function soundOf(o, whole) {
  const s = o.sound || {}, set = (k) => (v, live) => edit(() => { o.sound = { ...s, ...o.sound, [k]: v }; }, { live });
  return [media(whole ? '배경 소리' : '소리 파일', 'audio', s.src, (v) => edit(() => { o.sound = { on: 'click', volume: whole ? 50 : 80, ...o.sound, src: v }; })), ...(s.src ? [!whole && select('시작 시점', s.on || 'click', [['click', '누를 때'], ['hover', '마우스를 올릴 때'], ['view', '화면에 보일 때']], set('on')), number('소리 크기', s.volume, set('volume'), { base: 80, unit: '%' }), !whole && check('반복 재생', s.loop, set('loop')), h('button', { onclick: () => { const a = new Audio(`/media/${s.src}`); a.volume = (s.volume ?? 80) / 100; a.play(); setTimeout(() => a.pause(), 6000); } }, '들어 보기'), h('button', { class: 'bad', onclick: () => { edit(() => delete o.sound); show(); } }, '소리 빼기'), (whole || s.on !== 'click') && h('p', { class: 'note' }, "자동 재생 소리는 방문자가 화면 구석의 '소리 켜기'를 눌렀을 때만 납니다. 브라우저가 자동 재생을 막기 때문입니다.")] : [])];
}
const fold = (name, kids) => { const l = (kids || []).filter(Boolean); if (!l.length) return null; const d = h('details', { ontoggle: () => (d.open ? open.add(name) : open.delete(name)) }, h('summary', {}, name), h('div', { class: 'fields' }, l)); d.open = open.has(name); return d; };

let pageView = () => [];
export const setPageView = (f) => (pageView = f);
export function show() {
  const y = root.parentElement.scrollTop, hit = S.sel && find(S.sel);
  if (!hit) { root.replaceChildren(...pageView().flat(9).filter(Boolean)); return; }
  const b = hit.b, st = style(b), sec = b.type === 'section', fixed = hit.owner === 'common' && sec;
  root.replaceChildren(...[
    h('div', { class: 'trail' }, h('button', { onclick: () => pick(null) }, hit.owner === 'common' ? '모든 페이지 공통' : '페이지'), hit.trail.map((t) => h('button', { onclick: () => pick(t.id) }, `› ${NAMES[t.type]}`))),
    h('div', { class: 'who' }, h('strong', {}, NAMES[b.type]), h('button', { onclick: () => step(-1), disabled: hit.i === 0 }, '위로'), h('button', { onclick: () => step(1), disabled: hit.i === hit.list.length - 1 }, '아래로'), !fixed && h('button', { onclick: copySel }, '복제'), !fixed && h('button', { class: 'bad', onclick: removeSel }, '삭제')),
    S.view === 'mobile' && h('p', { class: 'note' }, '배치, 글자, 색은 모바일에서만 바뀝니다. 내용, 선, 애니메이션, 소리는 PC와 함께 바뀝니다.'),
    fold('내용', content(b)), fold('배치', st['배치']), !sec && !['blot', 'doodle'].includes(b.type) && fold('글자', st['글자']), fold('색과 투명도', st['색과 투명도']), !sec && !['blot', 'doodle', 'comments', 'vote', 'space', 'logo', 'turn', 'menu'].includes(b.type) && fold('선', lines(b)), !sec && fold('애니메이션', motion(b)), !sec && fold('소리', soundOf(b)), fold('보이기', st.hide),
  ].filter(Boolean));
  root.parentElement.scrollTop = y;
}
export { image as imageField, media as mediaField, uid };
