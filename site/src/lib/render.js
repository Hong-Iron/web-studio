/**
 * 블록 데이터를 HTML로 바꿉니다. 사이트(Astro)와 관리 프로그램이 이 파일을 함께 씁니다.
 * 여기에는 브라우저나 Node 전용 코드를 넣지 않습니다.
 *
 * 블록: { id, type, ...내용, s: 모양, m: 모바일에서만 다른 모양, line, anim, sound, children }
 */
import { still, clip } from './shape.js';
import { DOODLES, crayonOf, doodleSvg, paperVars, sheetOf } from './doodles.js';

export const PERSONAL = ['sketchbook', 'comics', 'writing'];
export const COLLECTIONS = { portfolio: '포트폴리오', sketchbook: '낙서장', comics: '만화', writing: '글' };

export const esc = (v = '') => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (v) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? undefined : Number(v));
/** CSS 값으로 쓰기에 안전한 문자만 남깁니다. */
const css = (v) => String(v ?? '').replace(/[;{}<>\\]/g, '');
/** 1440px 화면 기준 크기를 화면 폭에 맞춰 줄입니다. */
const fluid = (px, min = 0.55) => (Math.abs(px) <= 40 ? `${px}px` : px < 0 ? `clamp(${px}px, ${(px / 14.4).toFixed(2)}vw, ${Math.round(px * min)}px)` : `clamp(${Math.round(px * min)}px, ${(px / 14.4).toFixed(2)}vw, ${px}px)`);

export function walk(blocks, fn, parent = null) {
  for (const b of blocks || []) {
    fn(b, parent);
    if (b.children) walk(b.children, fn, b);
  }
}
/** 글 한 편(또는 작품 하나)에 들어 있는 그림 파일 이름을 순서대로 모읍니다. */
export function picturesOf(item) {
  const out = [];
  walk(item.sections, (b) => {
    if (b.type === 'image' && b.src) out.push(b.src);
    if (b.type === 'images') out.push(...(b.srcs || []));
  });
  return out;
}
/** 페이지에 필요한 모든 그림. 사이트를 만들 때 미리 최적화하는 데 씁니다. */
export function imagesNeeded(sections, items) {
  const set = new Set();
  walk(sections, (b) => {
    if (b.type === 'image' && b.src) set.add(b.src);
    if (['logo', 'blot', 'doodle'].includes(b.type) && b.src) set.add(b.src);
    if (b.type === 'doodle' && b.face) set.add(b.face);
    if (b.type === 'video' && b.cover) set.add(b.cover);
    if (b.type === 'images') (b.srcs || []).forEach((s) => set.add(s));
    if (b.type === 'list') pickItems(b, items).forEach((it) => [it.cover, ...filmsOf(it).map((v) => v.b.cover), ...picturesOf(it).slice(0, b.layout === 'orbit' || b.layout === 'ring' ? 8 : 4)].filter(Boolean).forEach((s) => set.add(s)));
  });
  return [...set];
}
/** 빈 종이를 눌렀을 때 그려지는 낙서의 종류 */
export const popOf = (s = {}) => (s.kinds || Object.keys(DOODLES)).filter((k) => DOODLES[k]).join('|');
/** 화면을 떠다니는 낙서. 페이지마다 끌 수 있습니다. */
export const floatPics = (t = {}, page = {}) => (t.float?.on && page.float !== false ? (t.float.pics || []).filter((p) => p.src) : []);
export function floatOf(t = {}, page = {}, img = () => null) {
  const f = t.float;
  if (!f?.on || page.float === false) return '';
  // 페이지에 크게 붙여 둔 그림은 떠다니는 쪽에서 뺍니다.
  const here = new Set(); walk(page.sections, (b) => b.type === 'doodle' && b.src && here.add(b.src));
  const pics = floatPics(t, page).filter((p) => !here.has(p.src)).map((p) => ({ src: img(p.src)?.src, ...(p.face && img(p.face) ? { face: img(p.face).src } : {}) })).filter((p) => p.src);
  return JSON.stringify({ n: num(f.count) ?? 9, size: num(f.size) ?? 90, speed: num(f.speed) ?? 100, a: f.react || 'push', kinds: (f.kinds || Object.keys(DOODLES)).filter((k) => DOODLES[k]), pics });
}
export const pickItems = (b, items) => {
  const all = items(b.collection) || [];
  const from = num(b.skip) || 0;
  return num(b.count) ? all.slice(from, from + num(b.count)) : all.slice(from);
};

/** 의뢰 작업과 개인 작업은 한 페이지에 섞지 않습니다. 첫 화면만 구역(섹션)을 나눠 함께 둘 수 있습니다. */
export function mixProblem(page) {
  const kind = (c) => (c === 'portfolio' ? 'portfolio' : 'personal');
  const of = (blocks) => {
    const k = new Set();
    walk(blocks, (b) => b.type === 'list' && b.collection && k.add(kind(b.collection)));
    return k;
  };
  if (page.slug === '') return (page.sections || []).find((s) => of([s]).size > 1) || null;
  return of(page.sections).size > 1 ? page.sections[0] : null;
}

/* ---------- 모양 ---------- */
const FONTS = { loud: 'var(--loud)', hand: 'var(--hand)', plain: 'var(--plain)' };
function look(s = {}, mobile = false) {
  const o = [], n = (k) => num(s[k]);
  const size = (v) => (mobile ? `${v}px` : fluid(v));
  if (s.color) o.push(`color:${css(s.color)}`);
  if (s.bg) o.push(`background-color:${css(s.bg)}`);
  if (n('opacity') !== undefined) o.push(`--op:${n('opacity') / 100};opacity:var(--op)`);
  if (n('size')) o.push(`--fs:${size(n('size'))}`);
  if (s.font) o.push(`--ff:${FONTS[s.font] || `'${css(s.font).replace(/'/g, '')}', var(--hand)`}`);
  if (s.weight) o.push(`--fw:${css(s.weight)}`);
  if (n('lh')) o.push(`--lh:${n('lh')}`);
  if (n('ls') !== undefined) o.push(`letter-spacing:${n('ls') / 100}em`);
  if (s.align) o.push(`text-align:${css(s.align)};--just:${{ left: 'flex-start', center: 'center', right: 'flex-end' }[s.align] || 'flex-start'}`);
  if (n('indent') !== undefined) o.push(`padding-left:${mobile ? `${n('indent')}px` : fluid(n('indent'), 0.4)}`);
  if (n('hang') !== undefined) o.push(`--hang:${n('hang')}px`);
  if (n('pad') !== undefined) o.push(`padding:${n('pad')}px`);
  if (n('radius') !== undefined) o.push(`border-radius:${n('radius')}px`);
  if (n('rotate') !== undefined) o.push(`rotate:${n('rotate')}deg`);
  if (n('mt') !== undefined) o.push(`margin-top:${size(n('mt'))}`);
  if (n('mb') !== undefined) o.push(`margin-bottom:${size(n('mb'))}`);
  if (s.blend) o.push('mix-blend-mode:multiply');
  if (n('z') !== undefined) o.push(`z-index:${n('z')}`);
  if (n('gap') !== undefined) o.push(`--gap:${size(n('gap'))}`);
  if (n('maxw')) o.push(`max-width:${n('maxw')}em`);
  return o;
}
function place(s = {}, type, mobile = false) {
  const o = [], n = (k) => num(s[k]);
  if (s.free) {
    o.push('position:absolute', 'grid-column:auto', 'margin:0', `left:${n('x') ?? 0}%`, `top:${n('y') ?? 0}%`);
    if (n('w')) o.push(`width:${mobile ? `${n('w')}px` : fluid(n('w'))}`);
    return o;
  }
  if (n('col') || n('span')) o.push(`grid-column:${n('col') || 'auto'} / span ${n('span') || 24}`);
  if (n('row')) o.push(`grid-row:${n('row')} / span ${n('rows') || 1}`);
  if (n('w')) o.push(`width:${mobile ? `${n('w')}px` : fluid(n('w'))}`, 'max-width:100%');
  if (n('order') !== undefined) o.push(`order:${n('order')}`);
  if (s.valign) o.push(`align-self:${css(s.valign)}`);
  if (s.side) o.push(`justify-self:${css(s.side)};${{ center: 'margin-inline:auto', end: 'margin-left:auto' }[s.side] || ''}`);
  return o;
}
export function styles(sections) {
  let wide = '', small = '', all = '';
  walk(sections, (b) => {
    const id = `#b-${css(b.id)}`, s = b.s || {}, m = b.m || {};
    if (b.type === 'section') {
      const box = (x, mob) => {
        const o = [], v = (k) => num(x[k]);
        const sz = (p) => (mob ? `${p}px` : fluid(p, 0.62));
        if (v('pt') !== undefined) o.push(`padding-top:${sz(v('pt'))}`);
        if (v('pb') !== undefined) o.push(`padding-bottom:${sz(v('pb'))}`);
        if (v('minh')) o.push(`min-height:${v('minh')}vh`);
        if (x.bg) o.push(`--paper:${css(x.bg)};background-color:var(--paper)`);
        if (x.color) o.push(`--ink:${css(x.color)}`);
        if (v('opacity') !== undefined) o.push(`opacity:${v('opacity') / 100}`);
        if (v('maxw')) o.push(`--max:${v('maxw')}px`);
        if (v('gap') !== undefined) o.push(`--gap:${sz(v('gap'))}`);
        return o.join(';');
      };
      all += `${id}{${box(s)}}`;
      small += `${id}{${box(m, true)}}`;
      if (s.hide) wide += `${id}{display:none}`;
      if (m.hide) small += `${id}{display:none}`;
      return;
    }
    all += `${id}{${look(s).join(';')}}`;
    wide += `${id}{${[...place(s, b.type), s.hide ? 'display:none' : ''].join(';')}}`;
    const mob = s.free && !('free' in m) ? { x: s.x, y: s.y, w: s.w && Math.round(s.w * 0.62), ...m, free: true } : m;
    small += `${id}{${[...look(m, true), ...place(mob, b.type, true), m.hide ? 'display:none' : ''].join(';')}}`;
  });
  const clean = (t) => t.replace(/;+/g, ';').replace(/\{;/g, '{').replace(/;\}/g, '}').replace(/#b-[\w-]+\{\}/g, '');
  return `${clean(all)}@media (min-width:761px){${clean(wide)}}@media (max-width:760px){${clean(small)}}`;
}

function colorName(hex) {
  const m = String(hex).match(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i);
  if (!m) return '색';
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo;
  if (d < 0.12) return hi < 0.3 ? '검정' : hi > 0.88 ? '하양' : '회색';
  const h = 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4);
  return h < 16 || h >= 335 ? (hi > 0.9 && lo > 0.5 ? '분홍' : '빨강') : h < 40 ? '주황' : h < 68 ? '노랑' : h < 165 ? '초록' : h < 200 ? '하늘' : h < 255 ? '파랑' : h < 290 ? '보라' : '분홍';
}

/* ---------- 선 ---------- */
export const LINE = { type: 'pen', width: 2.4, wobble: 2.5, draw: true };
/** 선 하나의 속성. plain은 CSS로, 나머지(크레용, 연필 등)는 캔버스로 그립니다. */
const lineAttr = (kind, l, extra = {}, style = '') => {
  const v = { ...LINE, ...extra, ...(l || {}) };
  const st = (more) => (style || more ? ` style="${esc([style, more].filter(Boolean).join(';'))}"` : '');
  if (v.type === 'plain') return `data-hair="${kind}"${st(`--lw:${num(v.width) ?? 1}px${v.color ? `;--lc:${css(v.color)}` : ''}`)}`;
  const w = v.type === 'pen' ? num((l || {}).width) ?? 2.4 : l && num(l.width) !== undefined ? num(l.width) : num(extra.width) ?? 8;
  return `data-crayon="${kind}" data-line="${esc(JSON.stringify({ t: v.type, w, b: num(v.wobble) ?? 2.5, c: v.color ? css(v.color) : '', d: v.draw !== false, s: num(v.seed) }))}"${st('')}`;
};
const has = (l) => l && l.type && l.type !== 'none';
const frame = (b, inner, base = {}, cls = '') => { const body = cls ? inner : `<span class="in">${inner}</span>`; return has(b.line) ? `<span class="frame ${cls}" ${lineAttr('frame', b.line, base)}>${body}</span>` : `<span class="frame bare ${cls}">${body}</span>`; };

/* ---------- 조각 ---------- */
const PLAY = '<svg class="play" viewBox="0 0 64 64" aria-hidden="true"><path d="M24 18v28l23-14Z"/></svg>';
export const day = (d) => { const [y, m, dd] = String(d || '').split('-'); return dd ? `${+y}. ${+m}. ${+dd}` : ''; };
/** 유튜브나 비메오 주소를 재생 주소와 첫 장면 그림으로 바꿉니다. 쇼츠는 세로, t=1m30s 같은 시작 시각도 지킵니다. */
export function film(v = '') {
  const s = String(v), yt = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^\s"#]*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/);
  if (yt) {
    const t = s.match(/[?&#](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?/), at = t ? (+t[1] || 0) * 3600 + (+t[2] || 0) * 60 + (+t[3] || 0) : 0;
    return { src: `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&playsinline=1&rel=0${at ? `&start=${at}` : ''}`, thumb: `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`, tall: s.includes('/shorts/') };
  }
  const vm = s.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return vm ? { src: `https://player.vimeo.com/video/${vm[1]}?autoplay=1&dnt=1`, thumb: '', tall: false } : null;
}
const YT = 'https://i.ytimg.com/vi/';
/** 작품에 든 영상들 */
export function filmsOf(it) { const l = []; walk(it.sections, (b) => { if (b.type === 'video' && b.src) l.push({ b, f: film(b.src) }); }); return l; }
/** 대표 그림이 없으면 유튜브의 첫 장면을 씁니다. */
export const coverOf = (it) => it.cover || filmsOf(it).map(({ b, f }) => b.cover || f?.thumb).find(Boolean) || '';
function href(to, c) {
  if (!to) return '';
  if (to === 'mail') return c.common.email ? `mailto:${c.common.email}` : '';
  if (/^(https?:|mailto:|tel:|#)/i.test(to)) return to;
  if (/^[a-z][\w+.-]*:/i.test(to)) return '';
  return c.url(to);
}
const out = (h) => (/^https?:/i.test(h) ? ' rel="noopener"' : '');
const wrapLink = (to, inner, c, cls = '') => { const h = href(to, c); return h ? `<a class="${cls}" href="${esc(h)}"${out(h)}>${inner}</a>` : inner; };
function pic(name, c, { alt = '', sizes = '100vw', eager = false, style = '' } = {}) {
  if (String(name).startsWith(YT)) return `<img src="${esc(name)}" data-hd width="480" height="270" alt="${esc(alt)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async" style="aspect-ratio:16/9;object-fit:cover;${esc(style)}">`;
  const i = c.img(name);
  if (!i) return `<span class="lost">그림을 골라 주세요</span>`;
  return `<img src="${esc(i.src)}"${i.srcset ? ` srcset="${esc(i.srcset)}" sizes="${esc(sizes)}"` : ''} width="${i.w}" height="${i.h}" alt="${esc(alt)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async"${style ? ` style="${esc(style)}"` : ''}>`;
}
const crop = (b) => { const r = String(b.ratio || '').match(/^(\d+(?:\.\d+)?)[:/](\d+(?:\.\d+)?)$/); return r ? `aspect-ratio:${r[1]}/${r[2]};object-fit:cover;object-position:${num(b.fx) ?? 50}% ${num(b.fy) ?? 50}%` : ''; };
const badge = (it) => (it.sample ? '<small class="tag">예시</small>' : '');
const HEAD = { h1: 1, h2: 1, h3: 1 };

function drawList(b, c) {
  const items = pickItems(b, c.items), base = b.collection;
  const link = (it) => esc(c.url(b.to === 'index' ? `${base}/` : `${base}/${it.id}/`));
  const H = b.level === 'h3' ? 'h3' : 'h2';
  if (!items.length) return `<p class="empty">${esc(b.empty || '아직 비어 있습니다.')}</p>`;
  const cover = (it, o = {}) => coverOf(it) ? frame(b, pic(coverOf(it), c, o) + (o.play && hasVideo(it) ? PLAY : '')) : '';
  if (b.layout === 'orbit' || b.layout === 'ring') return drawOrbit(b, c, items, link);
  if (b.layout === 'lines') return `<ul class="lines">${items.map((it, i) => `<li><a href="${link(it)}">${esc(it.title)}${badge(it)}</a></li>`).join('')}</ul>`;
  const thumb = (it) => { const n = b.thumb === false ? '' : coverOf(it) || picturesOf(it)[0]; return n ? `<span class="post-pic">${frame({ line: has(b.line) ? b.line : { type: 'pen' } }, pic(n, c, { sizes: '(max-width:760px) 34vw, 220px' }))}</span>` : ''; };
  if (b.layout === 'titles') return `<ul class="posts">${items.map((it, i) => `<li><a href="${link(it)}"${thumb(it) ? ' class="has-pic"' : ''}>${thumb(it)}<${H}><span class="u">${esc(it.title)}</span>${badge(it)}</${H}><p>${esc(it.summary)}</p><time datetime="${esc(it.date)}">${day(it.date)}</time></a></li>`).join('')}</ul>`;
  if (b.layout === 'book') return drawBooks(b, c, items, link, H);
  if (b.layout === 'cover') return items.map((it) => `<a class="work" href="${link(it)}">${cover(it, { alt: it.title, sizes: '(max-width:760px) 92vw, 34vw', play: true })}</a>`).join('');
  const cuts = (it, n) => { const p = picturesOf(it); return (p.length ? p : [coverOf(it)]).filter(Boolean).slice(0, n); };
  if (b.layout === 'cuts') return items.map((it) => `<a class="work" href="${link(it)}">${frame(b, `<span class="cuts">${cuts(it, 3).map((s, i) => pic(s, c, { alt: i ? '' : it.title, sizes: '(max-width:760px) 80vw, 24vw' })).join('')}</span>`, {}, 'tall')}</a>`).join('');
  if (b.layout === 'reel') return `<ul class="comics">${items.map((it, i) => `<li><a class="work" href="${link(it)}"><${H}><span class="u">${esc(it.title)}</span>${badge(it)}</${H}><p class="meta">${esc(it.summary)}</p>${frame(b, cuts(it, 4).map((s) => { const m = c.img(s); return `<span class="cut" style="aspect-ratio:${m ? Math.max(m.w / m.h, 0.8).toFixed(3) : 1}">${pic(s, c, { sizes: '(max-width:760px) 45vw, 24vw' })}</span>`; }).join(''), { seed: i * 7 + 90 }, 'reel')}</a></li>`).join('')}</ul>`;
  const n = items.length, cols = num(b.cols) || 0, pairs = [5, 7, 7, 5];
  const span = (i) => cols ? 12 / Math.min(cols, 6) : b.dense ? [3, 2, 4, 3, 3, 4, 2, 3][i % 8] : b.big ? (n === 1 ? 8 : n % 2 ? (i < 3 ? [4, 5, 3][i] : pairs[(i - 3) % 4]) : pairs[i % 4]) : [5, 3, 4, 4, 3, 5][i % 6];
  return `<ul class="works${b.bottom ? ' to-bottom' : ''}${b.dense ? ' dense' : ''}">${items.map((it, i) => `<li style="--span:${span(i)};--turn:${b.straight ? 0 : [-1.3, 0.9, -0.6, 1.4, 0.5, -1.1, 1.2][i % 7]}deg;--down:${[0, 34, 10, 52, 18, 0, 40][i % 7]}px"><a class="work" href="${link(it)}">${cover(it, { sizes: `(max-width:760px) 92vw, ${Math.round(span(i) * 7.8)}vw`, eager: i === 0 && !b.count, play: true })}<${H}><span class="u">${esc(it.title)}</span>${badge(it)}</${H}></a><p class="meta">${it.role ? esc(it.role) : `<time datetime="${esc(it.date)}">${day(it.date)}</time>`}</p></li>`).join('')}</ul>`;
}
/** 만화책 한 권의 앞면. 표지 그림이 없으면 색종이에 제목을 적어 표지로 씁니다. */
function bookFace(it, c, o = {}) {
  const k = it.book || {}, src = it.cover && (String(it.cover).startsWith(YT) || c.img(it.cover)) ? it.cover : '', named = k.title ?? !src, art = DOODLES[k.doodle] ? k.doodle : '';
  return `<span class="front${src ? '' : ' drawn'}"${k.color ? ` style="--tint:${css(k.color)}"` : ''}>${src ? pic(src, c, o) : ''}${named ? `<span class="front-title">${esc(it.title)}</span>` : ''}${art ? doodleSvg(art, 7, crayonOf(art), 'front-art') : ''}</span>`;
}
/** 겹쳐 놓은 책. 마우스를 올리면 뒤에 있던 장들이 부채처럼 펼쳐집니다. */
function drawBooks(b, c, items, link, H) {
  const most = Math.max(1, Math.min(4, num(b.leaves) || 3)), pen = (kind, seed) => lineAttr(kind, has(b.line) ? b.line : { type: 'pen', width: 2.8 }, { seed });
  return `<ul class="books${b.solo || items.length === 1 ? ' solo' : ''}">${items.map((it, i) => {
    const pages = picturesOf(it), leaves = (pages.length ? pages : []).slice(0, most), to = link(it);
    return `<li><div class="book" style="--n:${leaves.length}">${leaves.map((s, k) => `<a class="leaf" style="--i:${k + 1}" href="${to}${b.to === 'index' ? '' : `#cut-${k + 1}`}" aria-label="${esc(it.title)} ${k + 1}번째 그림 보기"><span class="leaf-in">${pic(s, c, { sizes: '(max-width:760px) 50vw, 320px' })}</span><b>${esc(b.peek || '이미지 보기')}</b><i ${pen('frame', i * 9 + k + 30)}></i></a>`).reverse().join('')}<a class="front-link" href="${to}" aria-label="${esc(it.title)} 펼치기">${bookFace(it, c, { sizes: '(max-width:760px) 60vw, 340px' })}<i ${pen('book', i * 9 + 21)}></i></a></div>${b.plain ? '' : `<${H}><a href="${to}"><span class="u">${esc(it.title)}</span></a>${badge(it)}</${H}><p class="meta">${esc(it.summary)}</p>`}</li>`;
  }).join('')}</ul>`;
}
/** 고리로 서 있는 작품들. 여기서는 보통 목록을 만들고, orbit.js가 켜지면 고리로 바뀝니다. */
function drawOrbit(b, c, items, link) {
  const ring = b.layout === 'ring', o = { mode: ring ? 'ring' : 'walk', to: c.url(`${b.collection}/`), cards: num(b.cards), radius: num(b.radius), tilt: num(b.tilt), speed: num(b.speed), intro: b.intro !== false };
  const words = (it) => { const t = []; walk(it.sections, (x) => { if (x.type === 'text' && x.html) t.push(x.tag === 'p' || x.tag === 'list' || !x.tag ? x.html : `<p>${x.html}</p>`); }); return t.join(''); };
  const T = ring ? 'h2' : 'h1', title = b.title ? `<${T} class="orbit-title">${ring ? `<a href="${esc(c.url(`${b.collection}/`))}"><span class="edit" data-edit="title">${esc(b.title)}</span></a>` : `<span class="edit" data-edit="title">${esc(b.title)}</span>`}</${T}>` : '';
  return `<div class="orbit" data-orbit="${esc(JSON.stringify(o))}">${title}<ul class="shelf">${items.map((it) => {
    const face = coverOf(it), films = filmsOf(it).map(({ b: v, f }) => ({ pic: v.cover || f?.thumb || face, d: f ? { e: f.src, r: f.tall ? 9 / 16 : 16 / 9 } : { v: c.media(v.src) } }));
    const lead = films.find((v) => v.pic === face), rest = films.filter((v) => v !== lead && v.pic), more = [...new Set(picturesOf(it))].filter((n) => n !== face && !rest.some((v) => v.pic === n)).slice(0, 7);
    const tape = (v) => (v ? ` data-film="${esc(JSON.stringify(v.d))}"` : '');
    return `<li data-id="${esc(it.id)}"><a class="work" href="${link(it)}"><span class="cover"${tape(lead)}>${face ? pic(face, c, { sizes: '(max-width:760px) 92vw, 45vw' }) : ''}</span><span class="name">${esc(it.title)}</span></a><p class="about">${[it.role, day(it.date), it.sample ? '예시' : ''].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('')}</p><div class="more" hidden>${rest.map((v) => `<span${tape(v)}>${pic(v.pic, c, { alt: it.title, sizes: '64vw' })}</span>`).join('')}${more.map((n) => pic(n, c, { alt: it.title, sizes: '64vw' })).join('')}<div class="words">${words(it)}</div></div></li>`;
  }).join('')}</ul></div>`;
}
const hasVideo = (it) => filmsOf(it).length > 0;

const TYPES = {
  text(b, c) {
    const t = b.tag || 'p';
    if (HEAD[t] || t === 'quote') {
      const body = `<span class="edit" data-edit="html">${b.html || ''}</span>`, T = t === 'quote' ? 'blockquote' : t;
      const h = href(b.to, c);
      return `<${T}>${h ? `<a href="${esc(h)}"${out(h)}><span class="u">${body}</span></a>` : body}</${T}>`;
    }
    return `<div class="rt edit" data-edit="html">${b.html || ''}</div>`;
  },
  title: (b, c) => c.item ? `<${b.tag || 'h1'}><span class="edit" data-edit="@title">${esc(c.item.title)}</span>${badge(c.item)}</${b.tag || 'h1'}>` : '',
  meta: (b, c) => c.item ? `<p class="meta">${c.item.role ? `<span class="edit" data-edit="@role">${esc(c.item.role)}</span>` : ''}<time datetime="${esc(c.item.date)}">${day(c.item.date)}</time>${b.reader ? '<button type="button" data-reader aria-pressed="false"><span class="u">큰 글씨로 읽기</span></button>' : ''}</p>` : '',
  image: (b, c) => { const h = href(b.to, c), f = frame(b, pic(b.src, c, { alt: b.alt || (c.item ? c.item.title : ''), sizes: '(max-width:760px) 92vw, 80vw', style: crop(b) })); return h ? `<a class="work" href="${esc(h)}"${out(h)}>${f}</a>` : f; },
  images: (b, c) => `<div class="pile pile-${['row', 'grid'].includes(b.layout) ? b.layout : 'stack'}" style="--cols:${num(b.cols) || 3}">${(b.srcs || []).map((s, i) => (c.item ? `<span class="spot" id="cut-${picturesOf(c.item).indexOf(s) + 1}"></span>` : '') + frame(b, pic(s, c, { alt: `${c.item ? c.item.title : b.alt || '그림'} ${i + 1}`, eager: i === 0, sizes: '(max-width:760px) 92vw, 60vw' }))).join('') || '<span class="lost">그림을 골라 주세요</span>'}</div>`,
  video(b, c) {
    const e = film(b.src), i = b.cover && c.img(b.cover), t = esc(b.alt || (c.item ? c.item.title : '영상'));
    const body = !b.src ? '<span class="lost">영상 파일이나 유튜브 주소를 넣어 주세요</span>' : e ? `<button type="button" data-embed="${esc(e.src)}" data-title="${t}" aria-label="${t} 재생"${e.tall ? ' class="tall"' : ''}>${i ? `<img src="${esc(i.src)}" alt="" width="${i.w}" height="${i.h}">` : e.thumb ? pic(e.thumb, c) : ''}${PLAY}</button>` : `<video ${b.auto ? 'autoplay muted loop' : 'controls'} playsinline preload="metadata"${i ? ` poster="${esc(i.src)}"` : ''} src="${esc(c.media(b.src))}"></video>`;
    return frame(b, body, {}, 'video');
  },
  audio: (b, c) => b.src ? `<button type="button" class="tune" data-tune="${esc(c.media(b.src))}" data-vol="${num(b.volume) ?? 80}"${b.loop ? ' data-loop' : ''} aria-pressed="false">${PLAY.replace('class="play"', 'class="ear"')}<span class="edit" data-edit="label">${esc(b.label || '소리 듣기')}</span></button>` : '<span class="lost">소리 파일을 골라 주세요</span>',
  button(b, c) {
    const h = href(b.to, c), l = b.line === undefined ? { ...LINE } : b.line;
    if (!h && !c.edit) return '';
    return `<a class="${b.plain ? 'plain' : `btn${b.fill ? ' fill' : ''}`}" href="${esc(h || '#')}"${out(h)}>${!b.plain && !b.fill && has(l) ? `<span class="ring" ${lineAttr('frame', l)}></span>` : ''}<span class="edit${b.plain ? ' u' : ''}" data-edit="label">${esc(b.label || '버튼')}</span></a>`;
  },
  line: (b) => `<i class="rule" ${lineAttr('line', b.line, { wobble: 2.5 })}></i>`,
  /** 얼룩. 설정의 뜻은 blot.js 머리말에 있습니다. */
  blot(b, c) {
    const i = b.kind === 'image' ? c.img(b.src) : null;
    if (b.kind === 'image' && !i) return '<span class="lost">그림을 골라 주세요</span>';
    const o = { k: b.kind || 'ink', s: num(b.seed) ?? 1, r: num(b.rough) ?? 45, n: num(b.drops) ?? 6, m: num(b.move) ?? 30, a: b.react || 'push', d: b.drag !== false, h: b.home !== false, p: b.splash !== false, ...(b.eyes ? { e: true } : {}), ...(b.vary ? { v: true } : {}), ...(i ? { src: i.src, tint: !!b.tint } : {}) };
    return `<span class="blot" aria-hidden="true" data-blot="${esc(JSON.stringify(o))}">${i ? `<img src="${esc(i.src)}" alt="">` : still(o)}</span>`;
  },
  /** 낙서. 설정의 뜻은 doodle.js 머리말에 있습니다. */
  doodle(b, c) {
    const i = b.shape === 'image' ? c.img(b.src) : null, f = i && b.face ? c.img(b.face) : null;
    if (b.shape === 'image' && !i) return '<span class="lost">그림을 골라 주세요</span>';
    const k = i ? 'image' : DOODLES[b.shape] ? b.shape : 'star', s = num(b.seed) ?? 1, fill = b.fill || '';
    const o = { k, s, m: num(b.move) ?? 40, a: b.react || 'push', d: b.drag !== false, ...(num(b.width) ? { w: num(b.width) } : {}), ...(fill ? { c: css(fill) } : {}), ...(i ? { src: i.src } : {}), ...(f ? { face: f.src } : {}) };
    return `<span class="doodle" aria-hidden="true" data-doodle="${esc(JSON.stringify(o))}">${i ? `<img src="${esc(i.src)}" alt="">` : doodleSvg(k, s, fill === 'none' ? '' : css(fill) || crayonOf(k))}</span>`;
  },
  /** 댓글. 주소를 이어 두지 않으면 방문자의 브라우저에만 남습니다. comments.js가 채웁니다. */
  comments(b, c) {
    const post = c.item?.collection ? `${c.item.collection}/${c.item.id}` : `page/${c.here || 'home'}`;
    return `<section class="talk" data-talk="${esc(JSON.stringify({ post, url: c.common.comments?.url || '' }))}"><h2><span class="edit" data-edit="label">${esc(b.label || '댓글')}</span><span class="talk-n"></span></h2><ul class="notes"></ul><p class="talk-say" role="status"></p><form><label class="talk-name"><span>이름</span><input name="name" maxlength="20" autocomplete="nickname" required></label><label class="talk-text"><span>댓글</span><textarea name="text" maxlength="1000" rows="4" required placeholder="${esc(b.hint || '')}"></textarea><i ${lineAttr('frame', { type: 'pen' }, { seed: 77 })}></i></label><label class="talk-trap" aria-hidden="true">비워 두세요<input name="site" tabindex="-1" autocomplete="off"></label><button class="btn" type="submit"><span class="ring" ${lineAttr('frame', { type: 'pen' }, { seed: 78 })}></span>남기기</button></form></section>`;
  },
  /** 좋아요와 싫어요. 수는 댓글과 같은 구글 시트에 모읍니다. comments.js가 채웁니다. */
  vote(b, c) {
    const post = c.item?.collection ? `${c.item.collection}/${c.item.id}` : `page/${c.here || 'home'}`;
    const face = (eyes, mouth) => `<svg viewBox="0 0 60 56" width="60" height="56" aria-hidden="true"><path class="skin" d="M29.500 4.200C41.800 3.400 54.600 12.600 55.400 26.300 56.100 41.200 44.300 51.600 30.200 51.900 16 52.100 4.700 41.700 4.500 28.100 4.300 14.700 15.600 5 29.500 4.200z"/><g>${eyes}${mouth}</g></svg>`;
    const one = (k, name, art) => `<button type="button" data-v="${k}" aria-pressed="false">${art}<span class="edit" data-edit="${k}">${esc(name)}</span><b></b></button>`;
    return `<section class="vote" data-vote="${esc(JSON.stringify({ post, url: c.common.comments?.url || '' }))}" aria-label="이 작품이 어땠나요?">${one('up', b.up || '좋아요', face('<path d="M15.500 25c1.800-4.300 6.300-4.500 8.200-.4M36.500 24.500c1.900-4.200 6.400-4.200 8.200.2"/>', '<path d="M22 32.500c.6 6.200 6.500 6.300 8.100 1.200 1.700 5 7.300 4.700 8-1.400"/>'))}${one('down', b.down || '싫어요', face('<path d="M14.500 20.500l9.600 4.600M45.500 20.200l-9.700 4.900"/>', '<path d="M22.500 39.500c1.400-5.300 6-5.400 7.700-1.200 1.800-4.300 6.500-4 7.800 1.200"/>'))}<p class="vote-say" role="status"></p></section>`;
  },
  pad: (b) => `<div class="pad" data-pad><div class="sheet" ${lineAttr('frame', b.line, {}, `aspect-ratio:${css(b.ratio || '5/4').replace(':', '/')}`)}><p class="hint"><span class="edit" data-edit="hint">${esc(b.hint || '')}</span></p><canvas class="paper" aria-hidden="true"></canvas></div><div class="sticks" role="group" aria-label="색 고르기">${(b.colors || []).map((k) => `<button type="button" data-color aria-pressed="false" aria-label="${colorName(k)}" style="--c:${css(k)}"></button>`).join('')}<button type="button" class="wipe" data-wipe disabled><span class="u">지우기</span></button></div></div>`,
  list: drawList,
  logo(b, c) {
    const i = b.src ? c.img(b.src) : c.logo;
    if (!i) return '';
    return `<a class="logo" href="${esc(c.url(''))}" aria-label="${esc(c.common.name)} 첫 화면">${b.src && !b.mono ? `<img src="${esc(i.src)}" alt="" width="${i.w}" height="${i.h}">` : `<span style="--src:url(&quot;${esc(i.src)}&quot;);aspect-ratio:${i.w}/${i.h}"></span>`}</a>`;
  },
  menu: (b, c) => `<nav class="menu${b.under ? ' under' : ''}" aria-label="${b.under ? '아래 메뉴' : '메뉴'}">${(b.items || []).map((it) => { const h = href(it.to, c); if (!h && !c.edit) return ''; const on = !b.under && it.to && c.here && String(it.to).split('/').filter(Boolean)[0] === c.here; return `<a href="${esc(h || '#')}"${out(h)}${on ? ' aria-current="page"' : ''}><span class="${b.under ? 'u' : ''}">${esc(it.label)}</span></a>`; }).join('')}</nav>`,
  space: (b) => `<div style="height:${num(b.height) ?? 40}px"></div>`,
  turn(b, c) {
    if (!c.item || !c.item.collection) return '';
    const all = c.items(c.item.collection), i = all.findIndex((x) => x.id === c.item.id), n = COLLECTIONS[c.item.collection];
    const a = (it, w) => it ? `<a href="${esc(c.url(`${c.item.collection}/${it.id}/`))}"><small>${w}</small><span class="u">${esc(it.title)}</span></a>` : '<span></span>';
    return `<nav class="turn" aria-label="다른 작품">${a(all[i - 1], '이전')}<a href="${esc(c.url(`${c.item.collection}/`))}"><small>목록</small><span class="u">${n}</span></a>${a(all[i + 1], '다음')}</nav>`;
  },
  group: (b, c) => kids(b.children, c),
};
export { DOODLES, crayonOf, doodleSvg };
export const TYPE_NAMES = Object.keys(TYPES);

export function drawBlock(b, c) {
  const f = TYPES[b.type];
  if (!f) return '';
  const inner = f(b, c), a = b.anim || {}, s = b.sound || {};
  const own = ['doodle', 'comments', 'image', 'images', 'video', 'button', 'line', 'pad', 'list', 'menu'].includes(b.type);
  const l = !own && has(b.line) ? b.line : null;
  const at = [`id="b-${esc(b.id)}"`, `class="b b-${b.type}${b.type === 'text' ? ` t-${esc(b.tag || 'p')}` : ''}${b.type === 'group' ? ` g-${b.dir === 'row' ? 'row' : 'col'}` : ''}${l ? ' boxed' : ''}"`];
  const st = [];
  if (a.type && a.type !== 'none') {
    at.push(`data-anim="${esc(a.type)}" data-on="${esc(a.on || 'view')}"`);
    st.push(`--dur:${num(a.dur) ?? 700}ms;--delay:${num(a.delay) ?? 0}ms;--times:${a.repeat === 'loop' ? 'infinite' : num(a.repeat) || 1};--amp:${(num(a.power) ?? 100) / 100}`);
    if (a.type === 'ink') { const k = [...String(b.id)].reduce((n, x) => n + x.charCodeAt(0), 0); st.push(`--ink0:${clip(k, 1)};--ink1:${clip(k, 170)}`); }
  }
  if (s.src) at.push(`data-sound="${esc(c.media(s.src))}" data-when="${esc(s.on || 'click')}" data-vol="${num(s.volume) ?? 80}"${s.loop ? ' data-loop' : ''}`);
  const all = l && (!l.side || l.side === 'all');
  if (all) at.push(lineAttr('frame', l, {}, st.join(';'))); else if (st.length) at.push(`style="${esc(st.join(';'))}"`);
  const edge = l && !all ? `<i class="edge edge-${l.side === 'top' ? 'top' : 'bottom'}" ${lineAttr('line', l, { wobble: 2.5 })}></i>` : '';
  return `<div ${at.join(' ')}>${inner}${edge}</div>`;
}
const kids = (list, c) => (list || []).map((b) => drawBlock(b, c)).join('');
export function drawSections(sections, c) {
  return (sections || []).map((s) => `<section id="b-${esc(s.id)}" class="sec${s.wide ? ' wide' : ''}" data-paper="${s.paper === 'black' ? 'black' : s.paper === 'white' ? 'white' : ''}"><div class="wrap grid">${kids(s.children, c)}</div></section>`).join('');
}

/** 전체 색과 글꼴 */
export function themeCss(t = {}, mediaUrl = (p) => p) {
  const set = (o = {}) => Object.entries(o).filter(([k, v]) => /^[a-z]+$/.test(k) && v).map(([k, v]) => `--${k}:${css(v)}`).join(';');
  const fam = (n, last) => `'${css(n).replace(/'/g, '')}','IBM Plex Sans KR','Apple SD Gothic Neo','Malgun Gothic',${last}`;
  const f = t.fonts || {}, own = (t.customFonts || []).map((x) => `@font-face{font-family:'${css(x.name).replace(/'/g, '')}';src:url("${encodeURI(mediaUrl(x.src))}");font-display:swap}`).join('');
  const vars = (tone) => Object.entries(paperVars(t, tone)).map(([k, v]) => `--p-${k}:${v}`).join(';'), sheet = sheetOf(t), lined = sheet.kind !== 'none', scale = (num(t.size) || 17) / 17;
  const paper = lined ? `html:root{--row:${sheet.gap}px}html body,.sec[data-paper=white],.sec[data-paper=black]{background-image:${sheet.margin ? 'var(--p-margin),' : ''}var(--p-sheet);background-repeat:${sheet.margin ? 'repeat-y,' : ''}repeat;background-position:${sheet.margin ? 'var(--rim) 0,' : ''}0 0}${sheet.wire ? `body::before{content:'';display:block;height:44px;background:var(--p-wire) 50% 0 repeat-x;clip-path:inset(0 0 2px)}` : ''}` : '';
  return `${own}${paper}html:root{--k:${+scale.toFixed(3)};${set(t.crayons)};${f.loud ? `--loud:${fam(f.loud, 'sans-serif')};` : ''}${f.hand ? `--hand:${fam(f.hand, 'sans-serif')};` : ''}${num(t.size) ? `--base:${num(t.size)}px;` : ''}${num(t.max) ? `--max:${num(t.max)}px;` : ''}${t.leap?.color ? `--leap:${css(t.leap.color)}` : ''}}html:root,[data-paper=white]{${set(t.white)};${vars('white')}}html[data-paper=black],[data-paper=black]{${set(t.black)};${vars('black')}}`;
}
