/** 넘기는 공책의 화면. 사이트와 Web Studio의 편집 화면이 이 파일 하나로 그립니다. */
import { esc, coverOf, picturesOf, day } from '../lib/render.js';
import { paperVars } from '../lib/doodles.js';
import { frames, split } from './frames.js';
import { spots, chunks } from './spots.js';

export const SHELVES = ['portfolio', 'sketchbook', 'comics', 'writing'], LEAVES = ['home', ...SHELVES];
export const BASE = {
  hi: '안녕하세요, 저는', word: '', about: '', hints: true, how: ['밀어 보기', '눌러 보기', '넘겨 보기'], speed: 100, tremble: true, push: 100, icon: true, sound: { on: true, volume: 60, turn: '', open: '' }, spots: {},
  cover: { art: true, vol: true, date: true },
  white: { rule: '#d6d6d6', edge: '#b0b0b0' }, black: { paper: '#141414', rule: '#2c2c2c', edge: '#4a4a4a' },
  leaves: {
    home: { name: 'about', bg: '#ffffff', ink: '#141414', sheet: 'lines', rule: '#dadada', edge: '#a8a8a8', margin: true },
    portfolio: { name: '포트폴리오', title: '포트폴리오', sub: '', bg: '#141414', ink: '#ffffff', sheet: 'lines', rule: '#2c2c2c', edge: '#2c2c2c' },
    sketchbook: { name: '낙서장', title: '낙서장', sub: '혼자 좋아서 그린 것', bg: '#ffffff', ink: '#141414', sheet: 'grid', rule: '#e0e0e0', edge: '#a8a8a8' },
    comics: { name: '만화', title: '만화', bg: '#bdbdbd', ink: '#141414', sheet: 'none', rule: '#a3a3a3', edge: '#a3a3a3' },
    writing: { name: '글', title: '글', sub: '', bg: '#f4f4f4', ink: '#141414', sheet: 'lines', rule: '#cbcbcb', edge: '#a0a0a0', margin: true },
  },
};
export const isNote = (common) => common?.design === 'note';
/** 적어 두지 않은 값은 처음 값으로 채웁니다. */
export function noteOf(common) {
  const n = common?.note || {}, over = (a, b) => ({ ...a, ...(b || {}) });
  return { ...BASE, ...n, cover: over(BASE.cover, n.cover), sound: over(BASE.sound, n.sound), white: over(BASE.white, n.white), black: over(BASE.black, n.black), leaves: Object.fromEntries(LEAVES.map((k) => [k, over(BASE.leaves[k], n.leaves?.[k])])) };
}
/** 공책에서 펼치는 작품과 글에 쓰는 색과 종이. 떠다니는 낙서와 스프링은 공책 쪽에서 맡으니 뺍니다. */
export function themeOf(common) {
  const t = common.theme || {}; if (!isNote(common)) return t; const n = noteOf(common);
  return { ...t, white: { ...t.white, ...n.white }, black: { ...t.black, ...n.black }, sheet: { ...t.sheet, wire: false }, spill: { ...t.spill, on: false }, float: { ...t.float, on: false } };
}
const HEX = /^#[\da-f]{6}$/i, rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), color = (v, d) => (HEX.test(v || '') ? v : d);
const mix = (a, b, k) => `#${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
const isDark = (c) => { const [r, g, b] = rgb(c); return r * 0.3 + g * 0.59 + b * 0.11 < 110; };
const clean = (v) => String(v || '').replace(/[;{}<>"\\]/g, '');
const pageTabs = (c) => (c.pages || []).filter((p) => p.tab && !p.draft && !['', '404', 'about', ...SHELVES].includes(p.slug));

/** 사이트를 만들 때 미리 줄여 둘 그림 */
export const picsNeeded = (items) => [...new Set(SHELVES.flatMap((k) => items(k).flatMap((it) => [it.cover, faceOf(it), ...(k === 'comics' ? picturesOf(it).slice(0, 5) : [])])).filter(Boolean))];
const faceOf = (it) => coverOf(it) || picturesOf(it)[0] || '';

export function noteCss(c) {
  const n = noteOf(c.common), t = c.common.theme || {}, f = t.fonts || {}, fam = (v, d) => `'${clean(v || d).replace(/'/g, '')}','Apple SD Gothic Neo','Malgun Gothic',cursive`;
  const own = (t.customFonts || []).map((x) => `@font-face{font-family:'${clean(x.name).replace(/'/g, '')}';src:url("${encodeURI(c.media(x.src))}");font-display:swap}`).join('');
  return `${own}:root{--loud:${fam(f.loud, 'East Sea Dokdo')};--hand:${fam(f.hand, 'Nanum Pen Script')}}${LEAVES.map((k) => {
    const l = n.leaves[k], b = BASE.leaves[k], bg = color(l.bg, b.bg), ink = color(l.ink, b.ink);
    const v = l.sheet === 'none' ? {} : paperVars({ sheet: { kind: l.sheet, gap: 40, rough: 55, margin: !!l.margin, wire: false }, white: { ink, rule: color(l.rule, b.rule), edge: color(l.edge, b.edge) } }, 'white');
    return `[data-shelf=${k}]{--bg:${bg};--ink:${ink};${v.sheet ? `--sheet:${v.sheet};` : ''}${v.margin && l.margin ? `--margin:${v.margin};` : ''}}`;
  }).join('')}`;
}
/** 넘어가는 종이의 앞뒤 색 */
export function tonesOf(c) {
  const n = noteOf(c.common), BACK = { home: ['#ececec', '#cfcfcf'], portfolio: ['#2a2a2a', '#444444'], sketchbook: ['#ececec', '#d4d4d4'], comics: ['#a3a3a3', ''], writing: ['#dedede', '#bcbcbc'] }, t = themeOf(c.common);
  const out = Object.fromEntries(LEAVES.map((k) => { const l = n.leaves[k], b = BASE.leaves[k], bg = color(l.bg, b.bg), ink = color(l.ink, b.ink), same = bg === b.bg && ink === b.ink; return [k, { bg, back: same ? BACK[k][0] : mix(bg, ink, 0.09), rule: l.sheet === 'none' ? '' : same ? BACK[k][1] || mix(bg, ink, 0.2) : mix(bg, ink, 0.2), line: ink, dark: isDark(bg), sheet: k === 'portfolio' ? t.black?.paper || '#141414' : t.white?.paper || '#ffffff' }]; }));
  for (const p of pageTabs(c)) out[p.slug] = { ...out[p.paper === 'black' ? 'portfolio' : 'home'], sheet: (p.paper === 'black' ? t.black : t.white)?.paper || '#ffffff' };
  return out;
}

const ARROW = '<svg viewBox="0 0 12 22" width="10" height="20" aria-hidden="true"><path d="M10 2C7 6 4 8.5 2 11c3 3 5 5.5 8 9" /></svg>';
const SPEAKER = '<svg viewBox="0 0 40 34" width="40" height="34" aria-hidden="true"><path d="M4 12.4c2.200-.5 4.600-.3 6.700-.6C13.900 9.300 16.700 6.600 20 4.400c.6 8.300.5 16.700-.1 25.200-3.200-2.100-6-4.800-9.100-7.300-2.200-.1-4.400.2-6.600-.2-.4-3.300-.3-6.500-.2-9.700z"/><path class="on" d="M25.300 11.400c2.500 3.300 2.600 7.700.2 11.200M30.300 7c4.900 5.800 5 14.100.3 20"/><path class="off" d="M26 12.200c3 3.200 6.300 6.300 9.600 9.400M35.300 12c-3 3.400-6.200 6.500-9.400 9.800"/></svg>';
export function drawNote(c) {
  const { common, items, url, edit } = c, n = noteOf(common), L = n.leaves, tones = tonesOf(c);
  // 편집할 때만 붙는 표시. set은 글을 두 번 눌러 고치는 자리, part는 고를 수 있는 것입니다.
  const set = (path) => (edit ? ` data-set="${path}"` : ''), part = (id) => (edit ? ` data-part="${esc(id)}"` : '');
  const link = (it) => esc(url(`${it.collection}/${it.id}/`)), eg = (it) => (it.sample ? '<em>예시</em>' : '');
  const find = (name) => (!name ? null : /^https?:/.test(name) ? { src: name, w: 480, h: 270 } : c.img(name));
  const image = (p, sizes, eager) => `<img src="${esc(p.src)}"${p.srcset ? ` srcset="${esc(p.srcset)}" sizes="${sizes}"` : ''} width="${p.w}" height="${p.h}" alt="" loading="${eager || edit ? 'eager' : 'lazy'}" decoding="${edit ? 'sync' : 'async'}" draggable="false">`;
  const show = (k) => edit || (!L[k].off && items(k).length > 0);

  const sheets = [];
  const add = (shelf, inner, i = 0) => sheets.push({ shelf, i, id: i ? `${shelf}-${i + 1}` : shelf, inner });
  const head = (k, x, y) => `<header class="head" style="--x:${x};--y:${y}"><h2${set(`leaves.${k}.title`)}>${esc(L[k].title)}</h2>${L[k].sub || edit ? `<p${set(`leaves.${k}.sub`)}>${esc(L[k].sub)}</p>` : ''}</header>`;
  const none = (k) => (edit && !items(k).length ? '<p class="empty">아직 올린 것이 없습니다. 비어 있는 장은 방문자에게 보이지 않습니다.</p>' : '');
  const comp = (cls, inner) => `<div class="area"><div class="comp${cls}">${inner}</div></div>`;

  add('home', `<div class="area"><h1 class="hush">${esc(common.name)}</h1>
    <div class="stage" data-word="${esc(n.word || common.name)}"${Array.isArray(n.doodles) ? ` data-kinds="${esc(n.doodles.join(' '))}"` : ''}${n.push === 100 ? '' : ` data-push="${Number(n.push) || 0}"`}${n.icon && c.logo ? ` data-icon="${esc(c.logo.src)}"` : ''}><canvas aria-hidden="true"></canvas><p class="hi"${set('hi')}>${esc(n.hi)}</p></div>
    <button class="me" type="button" aria-haspopup="dialog" aria-label="${esc(common.name)} 소개 보기"></button>
    ${n.hints ? `<ul class="how">${['push', 'tap', 'turn'].map((k, i) => `<li><canvas data-mini="${k}" aria-hidden="true"></canvas><span${set(`how.${i}`)}>${esc(n.how[i])}</span></li>`).join('')}</ul>` : ''}</div>`);

  for (const k of ['portfolio', 'sketchbook']) if (show(k)) {
    const dark = k === 'portfolio';
    chunks(items(k), 8).forEach((list, i) => {
      const pics = list.map((it) => find(faceOf(it))), at = spots(pics.map((p) => (p ? p.w / p.h : 4 / 3)), !i, dark);
      const lis = list.map((it, j) => {
        const own = n.spots[`${k}/${it.id}`], p = { ...at[j], ...(own || {}) }, pic = pics[j];
        const inner = pic ? image(pic, dark ? '(max-width: 899px) 46vw, 24vw' : '(max-width: 899px) 44vw, 22vw', dark && !i && j < 4) : '<canvas class="none" data-face="smile" aria-hidden="true"></canvas>';
        return `<li style="--x:${+p.x};--y:${+p.y};--w:${+p.w};--r:${+p.r}deg;--ar:${pic ? `${pic.w}/${pic.h}` : '4/3'}"${part(`item:${k}/${it.id}`)}><a href="${link(it)}" data-item>${dark ? `<span class="print">${inner}<i></i><i></i><i></i><i></i></span><b>${esc(it.title)}</b>${it.role || it.sample ? `<small>${esc(it.role || '')}${eg(it)}</small>` : ''}` : `<span class="scrap">${inner}<i class="tape t${j % 4}"></i></span><b>${esc(it.title)}</b>${it.sample ? `<small>${eg(it)}</small>` : ''}`}</a></li>`;
      }).join('');
      add(k, comp('', `${!dark && !i ? '<canvas class="decor" data-decor="sketchbook" aria-hidden="true"></canvas>' : ''}${i ? '' : head(k, 5, dark ? 4.5 : 39.5)}${none(k)}<ul class="${dark ? 'prints' : 'scraps'}">${lis}</ul>`), i);
    });
  }
  if (show('comics')) {
    const books = items('comics'), issue = String(books[0]?.date || '').slice(0, 7).replace(/^(\d+)-0?(\d+)$/, '$1년 $2월');
    split(books).forEach((list, k) => {
      const cells = frames(list.length, !k), own = cells.filter((x) => !x.run), at = (x) => `--x:${x.x.toFixed(2)};--y:${x.y.toFixed(2)};--w:${x.w.toFixed(2)};--h:${x.h.toFixed(2)};--bh:${x.book.toFixed(2)}`;
      const title = k ? '' : `<div class="panel p-title${n.cover.art ? '' : ' bare'}"${part('cover')}><h2 style="--len:${Math.max(1, [...L.comics.title].length / 2).toFixed(2)}"${set('leaves.comics.title')}>${esc(L.comics.title)}</h2>${n.cover.art ? '<canvas class="decor" data-decor="cover" aria-hidden="true"></canvas>' : ''}<div class="mag" aria-hidden="true"><p class="m-top"><span>${esc(common.name)}</span><span>${n.cover.date ? issue : ''}</span></p></div>${n.cover.vol ? `<p class="m-vol">VOL. ${books.length}</p>` : ''}${books[0] ? `<a class="m-go" href="${link(books[0])}" data-item aria-label="최신 만화 ${esc(books[0].title)} 펼치기"></a>` : ''}</div>`;
      const panels = list.map((it, i) => {
        const cover = find(it.cover), leaves = picturesOf(it).slice(0, 5).map(find).filter(Boolean), name = it.book?.title ?? !cover, tone = color(it.book?.color, '');
        return `<div class="panel p-at p-book p-book${k * 8 + i + 1}${list.length < 3 || i === 0 || (i === list.length - 1 && i % 2) ? '' : ' half'}${own[i].w < 24 ? ' slim' : ''}" style="${at(own[i])}"${part(`item:comics/${it.id}`)}><div class="bk" style="--n:${leaves.length}">
          ${leaves.map((p, j) => `<a class="lf" style="--i:${j + 1}" href="${link(it)}#cut-${j + 1}" data-item aria-label="${esc(it.title)} ${j + 1}번째 그림 보기">${image(p, '300px')}<span>이미지 보기</span></a>`).reverse().join('')}
          <a class="cv" href="${link(it)}" data-item aria-label="${esc(it.title)} 펼치기"${tone ? ` style="--c:${tone}"` : ''}>${cover ? image(cover, '340px') : `<canvas data-face="${esc(it.book?.doodle || 'smile')}" aria-hidden="true"></canvas>`}${name ? `<b>${esc(it.title)}</b>` : ''}</a></div>
          ${it.summary ? `<p class="say">${esc(it.summary)}</p>` : ''}${it.sample ? '<p class="eg">예시</p>' : ''}</div>`;
      }).join('');
      add('comics', comp(` strip n${Math.min(3, list.length)}`, `${title}${panels}${cells.filter((x) => x.run).map((x) => `<div class="panel p-at p-run" style="${at(x)}" aria-hidden="true"></div>`).join('')}${none('comics')}<canvas class="decor over" data-decor="comics" aria-hidden="true"></canvas>`), k);
    });
  }
  if (show('writing')) {
    const all = chunks(items('writing'), 3);
    all.forEach((list, k) => add('writing', comp('', `<canvas class="decor" data-decor="writing" aria-hidden="true"></canvas>${k ? '' : head('writing', 9, 4)}${none('writing')}<ol class="posts">${list.map((it, i) => { const pic = find(faceOf(it)); return `<li${part(`item:writing/${it.id}`)}><a href="${link(it)}" data-item><time datetime="${esc(it.date)}">${day(it.date)}</time><span class="t"><b>${esc(it.title)}</b><small>${esc(it.summary || '')}${eg(it)}</small></span>${pic ? `<span class="clip" style="--r:${[2.5, -3, 1.8, -2][i % 4]}deg">${image(pic, '(max-width: 899px) 30vw, 200px')}</span>` : ''}</a></li>`; }).join('')}</ol>${k === all.length - 1 ? `<p class="end">${common.email ? `<a href="mailto:${esc(common.email)}">메일 쓰기</a>` : ''}<a href="#home">${esc(L.home.name)}</a></p>` : ''}`), k));
  }

  const leaf = (s, i) => {
    const l = L[s.shelf], from = sheets[i - 1], back = from && L[from.shelf].name;
    return `<section class="leaf${tones[s.shelf].dark ? ' dark' : ''}" id="${s.id}" data-shelf="${s.shelf}" data-name="${esc(l.name)}" aria-label="${esc(l.name)}${s.i ? ` ${s.i + 1}번째 장` : ''}">${from ? `<a class="prev" href="#${from.id}" aria-label="이전 장, ${esc(back)}">${ARROW}${esc(back)}</a>` : ''}${s.inner}</section>`;
  };
  const tabs = [...LEAVES.filter((k) => k === 'home' || show(k)).map((k) => ({ to: k, href: `#${k}`, name: L[k].name, set: `leaves.${k}.name`, off: L[k].off || (k !== 'home' && !items(k).length) })), ...pageTabs(c).map((p) => ({ to: p.slug, href: esc(url(`${p.slug}/`)), name: p.title, item: true }))];
  const html = `<a class="skip" href="#${sheets[1]?.id || 'home'}">작품으로 바로 가기</a>
  <main id="note">${sheets.map(leaf).join('')}
    <section class="leaf" id="item" aria-label="펼친 작품" hidden><div class="area"></div></section>
    <div class="wire" aria-hidden="true"></div><canvas class="curl" aria-hidden="true"></canvas>
    <button class="corner" type="button" aria-label="다음 장으로 넘기기"></button></main>
  <nav class="tabs" aria-label="공책 인덱스 탭" style="--count:${tabs.length}">${tabs.map((t, i) => `<a href="${t.href}" data-to="${esc(t.to)}"${t.item ? ' data-item' : ''}${edit && t.off ? ' class="off"' : ''} style="--r:${[-0.8, 0.7, -0.4, 1.1, -0.9][i % 5]}deg;--s:${[0, 5, -3, 3, -1][i % 5]}px;--f:${[...t.name].length > 3 && !/^[\x20-\x7e]+$/.test(t.name) ? 1.4 : 1}"><canvas aria-hidden="true"></canvas><span${t.set ? set(t.set) : ''}>${esc(t.name)}</span></a>`).join('')}</nav>
  ${n.sound.on && !edit ? `<button class="hear" type="button" aria-label="종이 소리" hidden>${SPEAKER}</button>` : ''}
  <dialog id="about" aria-labelledby="about-name"><div class="slip" tabindex="-1" autofocus><canvas class="peek" aria-hidden="true"></canvas><div class="slip-in">
    <h2 id="about-name">${esc(common.name)}</h2><div class="words"${set('about')} data-rich>${n.about || `<p>${esc(common.description)}</p>`}</div>
    ${common.email ? `<p class="mail"><a href="mailto:${esc(common.email)}">${esc(common.email)}</a></p>` : ''}<button type="button" class="shut">닫기</button></div></div></dialog>
  <noscript><style>.stage canvas,.me,.how{display:none}</style></noscript>`;
  return { html, css: noteCss(c), tones, data: { tones: JSON.stringify(tones), speed: String(Number(n.speed) || 100), ...(n.tremble ? {} : { still: '' }), ...(n.sound.on ? { sound: JSON.stringify({ v: Number(n.sound.volume) || 0, ...Object.fromEntries(['turn', 'open'].filter((k) => n.sound[k]).map((k) => [k, c.media(n.sound[k])])) }) } : {}) } };
}
