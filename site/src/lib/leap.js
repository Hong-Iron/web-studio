/**
 * 페이지를 넘기는 움직임. 새로 불러오지 않고 다음 페이지를 미리 받아 두었다가 같은 화면 안에서 갈아 끼웁니다.
 * - 그림을 누르면 그 그림이 화면을 채웠다가 다음 페이지의 제자리로 들어갑니다.
 * - 글자를 누르면 누른 자리에서 잉크가 번지고, 번진 자리에 다음 페이지가 바로 드러납니다.
 * - 포트폴리오로 갈 때는 orbit.js의 고리가 화면을 채웁니다.
 * - 로고나 뒤로 가기로 돌아올 때는 거꾸로 원래 자리로 줄어듭니다.
 */
import { rand } from './shape.js';
import { life } from './life.js';
const still = matchMedia('(prefers-reduced-motion: reduce)');
const inApp = location.protocol === 'zeroin:', root = document.documentElement;
const path = (u) => new URL(u, location.href).pathname.replace(/\/$/, '');
const base = () => path(root.dataset.root || '/');
const stem = (src) => decodeURIComponent(src.split('/').pop()).split('.')[0];
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** orbit.js가 채웁니다. out은 첫 화면의 고리로 화면 채우기, close는 포트폴리오의 고리를 멀리 펼치기, settle은 고리를 첫 화면 제자리로 줄이기 */
export const ring = { pace: 1, to: null, out: null, close: null, settle: null, came: null, pool: null, y: 0 };

/** Web Studio의 [전체 > 페이지를 넘길 때]에서 고른 값. dur은 글자 링크의 시간이고, 그림과 고리도 같은 비율로 빨라지거나 느려집니다. */
function taste() {
  let o = {};
  try { o = JSON.parse(root.dataset.leap || '{}'); } catch {}
  const dur = Math.min(3000, Math.max(200, Number(o.dur) || 760));
  return { on: o.on !== false, word: ['fade', 'slide', 'none'].includes(o.word) ? o.word : 'ink', picture: o.picture !== false, ring: o.ring !== false, dur, pace: dur / 760 };
}

/* ---------- 다음 페이지 받아 두기 ---------- */
const cache = new Map();
const spare = [];
/** 주소의 문서를 받아 둡니다. 글꼴과 첫 그림도 함께 받아 두어 갈아 끼울 때 빈자리가 보이지 않게 합니다. */
function get(url) {
  const u = new URL(url, location.href), key = u.origin + u.pathname + u.search;
  if (!cache.has(key)) {
    const job = fetch(key).then(async (r) => {
      if (!r.ok || !/text\/html/.test(r.headers.get('content-type') || '')) throw new Error('page');
      const text = await r.text(), doc = new DOMParser().parseFromString(text, 'text/html');
      if (doc.documentElement.dataset.root !== root.dataset.root) throw new Error('page');
      const have = new Set([...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.href));
      const css = [...doc.querySelectorAll('link[rel=stylesheet]')].filter((l) => !have.has(new URL(l.getAttribute('href'), key).href)).map((l) => {
        const n = document.createElement('link'); n.rel = 'stylesheet'; n.href = new URL(l.getAttribute('href'), key).href;
        document.head.insertBefore(n, document.head.querySelector('style'));
        return new Promise((ok) => { n.onload = n.onerror = ok; });
      });
      const first = doc.querySelector('main img');
      if (first) { const i = new Image(); i.sizes = first.sizes; i.srcset = first.srcset; i.src = first.getAttribute('src'); spare.push(i); if (spare.length > 12) spare.shift(); }
      await Promise.race([Promise.all(css), wait(2000)]);
      return text;
    });
    job.catch(() => cache.delete(key));
    cache.set(key, job);
  }
  return cache.get(key);
}

/* ---------- 갈아 끼우기 ---------- */
let start = () => {}, here = '', turn = 0, moving = false, cover = null, view = null;
const marks = new Map();
/** 문서의 내용을 바꾸고 새 페이지의 움직임을 켭니다. 화면이 한 번도 비지 않도록 한 번에 끝냅니다. */
function swap(text, u, push, y, up) {
  const doc = new DOMParser().parseFromString(text, 'text/html');
  marks.set(here, scrollY);
  history.scrollRestoration = 'manual';
  if (push) history.pushState({}, '', u.href);
  here = path(u);
  life.renew();
  Object.assign(ring, { to: null, out: null, close: null, settle: null, pool: new Map(), y });
  for (const i of document.querySelectorAll('.orbit-card img')) { const k = i.getAttribute('src'); ring.pool.set(k, [...(ring.pool.get(k) || []), i]); }
  for (const k of ['paper', 'home', 'root', 'leap']) { const v = doc.documentElement.dataset[k]; if (v === undefined) delete root.dataset[k]; else root.dataset[k] = v; }
  root.classList.remove('going', 'over-blot', 'holding', 'arrive');
  if (ring.came) root.classList.add('arrive');
  document.title = doc.title;
  for (const q of ['meta[name=description]', 'meta[name=theme-color]', 'link[rel=canonical]']) { const a = document.head.querySelector(q), b = doc.head.querySelector(q); if (a && b) a.replaceWith(document.adoptNode(b)); else if (b) document.head.append(document.adoptNode(b)); else a?.remove(); }
  document.head.querySelector('style').textContent = doc.head.querySelector('style').textContent;
  const { body } = document;
  for (const a of [...body.attributes]) body.removeAttribute(a.name);
  for (const a of doc.body.attributes) body.setAttribute(a.name, a.value);
  doc.querySelectorAll('body script').forEach((s) => s.remove());
  [...doc.querySelectorAll('main img')].slice(0, 6).forEach((i) => { i.loading = 'eager'; i.decoding = 'sync'; });
  body.replaceChildren(...[...doc.body.childNodes].map((n) => document.adoptNode(n)));
  scrollTo({ top: y, behavior: 'instant' });
  // 이미 봤던 화면으로 돌아왔으니 보이는 것들은 다시 나타나는 움직임 없이 그대로 둡니다.
  if (up) document.querySelectorAll('[data-anim]').forEach((b) => { if (b.getBoundingClientRect().top < innerHeight) calm(b); });
  start(body.dataset.sound ? JSON.parse(body.dataset.sound) : null);
  const at = !ring.y && u.hash && document.getElementById(decodeURIComponent(u.hash.slice(1)));
  if (at) at.scrollIntoView({ behavior: 'instant' }); else scrollTo({ top: y, behavior: 'instant' });
  ring.pool = null; ring.came = null;
  const main = document.getElementById('main');
  main.tabIndex = -1; main.focus({ preventScroll: true });
}
/** 화면에 보이는 그림이 그려질 준비가 될 때까지 아주 잠깐 기다립니다. */
const drawn = () => Promise.race([wait(300), Promise.all([document.fonts.ready, ...[...document.querySelectorAll('main img')].filter((i) => { const r = i.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight && !i.closest('.orbit-view'); }).map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}); })])]);

/* ---------- 잉크 ---------- */
const any = () => 1 + Math.floor(Math.random() * 1e6);
/** 번호마다 전혀 다른 얼룩. 덩어리의 수, 뻗어 나온 줄기의 수와 길이와 방향이 모두 달라집니다. */
function splat(seed) {
  const r = rand(seed), waves = Array.from({ length: 3 }, () => [2 + Math.floor(r() * 5), r() * 6.283, 0.04 + r() * 0.13]);
  const arms = Array.from({ length: 2 + Math.floor(r() * 7) }, () => [r() * 6.283, 0.15 + r() ** 2 * 0.95, 0.07 + r() * 0.26]);
  return Array.from({ length: 120 }, (_, i) => {
    const a = (i / 120) * 6.2832;
    let v = 1;
    for (const [k, p, h] of waves) v += Math.sin(a * k + p) * h;
    for (const [at, h, w] of arms) { const d = Math.abs(((a - at + 9.4248) % 6.2832) - 3.1416); v += h * Math.exp(-((d / w) ** 2)); }
    return v;
  });
}
const cut = (x, y, r, o, hole) => {
  const p = o.map((v, i) => { const a = (i / o.length) * 6.2832; return `${(x + Math.cos(a) * v * r).toFixed(1)}px ${(y + Math.sin(a) * v * r).toFixed(1)}px`; });
  return hole ? `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${p.join(', ')}, ${p[0]}, 0 0)` : `polygon(${p.join(', ')})`;
};
/** 한 점에서 화면을 다 덮을 때까지 번지는 모습. 번지는 도중에 모양이 한 번 더 바뀝니다. hole이면 그 모양대로 뚫립니다. */
function spread(x, y, a, b, hole) {
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.05, full = far / Math.min(...b);
  return [{ clipPath: cut(x, y, 0, a, hole) }, { clipPath: cut(x, y, full * 0.3, a, hole), offset: 0.4 }, { clipPath: cut(x, y, full, b, hole) }];
}
const middle = (el) => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
/** 잉크의 가장자리가 먼저 번지고, 그 안쪽에서 다음 페이지가 바로 따라 나옵니다. 돌아올 때는 거꾸로 줄어듭니다. */
async function ink(change, point, home) {
  const { word, dur, pace } = taste();
  if (word === 'none' || !document.startViewTransition) { change(); return; }
  root.dataset.way = home ? 'back' : 'on';
  const moves = [], move = (part, frames, o) => moves.push(root.animate(frames, { duration: dur, easing: 'cubic-bezier(0.45, 0.05, 0.3, 1)', fill: 'both', pseudoElement: `::view-transition-${part}(root)`, ...o }));
  const v = view = document.startViewTransition(async () => { change(); await drawn(); });
  try {
    await v.ready;
    if (word !== 'ink') {
      // 돌아올 때는 이전 화면이 위에 있어서, 걷히는 쪽을 움직입니다.
      const run = (part, frames) => move(part, home ? frames.reverse() : frames), top = home ? 'old' : 'new', under = home ? 'new' : 'old';
      if (word === 'fade') run(top, [{ opacity: 0 }, { opacity: 1 }]);
      else { run(top, [{ transform: 'translateX(100%)' }, { transform: 'none' }]); run(under, [{ transform: 'none' }, { transform: 'translateX(-25%)' }]); }
    } else {
      const [x, y] = point(), a = splat(any()), b = splat(any()), rim = a.map((n, i) => Math.max(n * 1.05, b[(i + 40) % 120] * 0.94)), end = b.map((n) => n * 1.05);
      const play = (part, frames, delay) => move(part, frames, { delay: delay * pace });
      const back = (f) => f.reverse().map((k) => (k.offset ? { ...k, offset: 1 - k.offset } : k));
      if (home) { play('old', back(spread(x, y, a, b)), 0); play('new', back(spread(x, y, rim, end, true)), 90); }
      else { play('old', spread(x, y, rim, end, true), 0); play('new', spread(x, y, a, b), 90); }
    }
  } catch {}
  await v.finished.catch(() => {});
  // 끝난 움직임이 남아 다음 전환에 겹치지 않게 지웁니다.
  moves.forEach((m) => m.cancel());
  if (view === v) { view = null; delete root.dataset.way; }
}

/** 작업 화면에서 고른 움직임을 바로 보여 줍니다. */
export function demo(o, change, home) {
  root.dataset.leap = JSON.stringify(o || {});
  return ink(change, () => [innerWidth * (0.25 + Math.random() * 0.5), innerHeight * (0.25 + Math.random() * 0.5)], home);
}

/* ---------- 그림 ---------- */
/** 그림 한 장으로 된 덮개. 크기를 바꾸지 않고 옮기고 늘이기만 해서 배치를 다시 계산하지 않습니다. */
function pane(from) {
  const el = document.createElement('div'), img = new Image(), W = innerWidth, H = innerHeight, a = from.naturalWidth / from.naturalHeight, w = Math.max(W, H * a);
  el.className = 'leap'; img.alt = ''; img.decoding = 'sync'; img.src = from.currentSrc || from.src;
  if (from.srcset) { img.sizes = '100vw'; img.srcset = from.srcset; }
  img.style.cssText = `width:${w}px;height:${w / a}px;margin:${-w / a / 2}px 0 0 ${-w / 2}px`;
  el.append(img); root.append(el);
  el.put = (b) => {
    el.style.clipPath = `inset(${b.top}px ${W - b.left - b.width}px ${H - b.top - b.height}px ${b.left}px)`;
    img.style.transform = `translate(${b.left + b.width / 2 - W / 2}px, ${b.top + b.height / 2 - H / 2}px) scale(${Math.max(b.width, b.height * a) / w})`;
  };
  return el;
}
const FULL = () => ({ left: 0, top: 0, width: innerWidth, height: innerHeight });
const glide = (el, from, to, ms, ease) => new Promise((ok) => {
  let t0 = 0;
  const f = (t) => {
    if (!el.isConnected) return ok();
    t0 ||= t;
    const x = Math.min(1, (t - t0) / ms), q = ease(x), m = (k) => from[k] + (to[k] - from[k]) * q;
    el.put({ left: m('left'), top: m('top'), width: m('width'), height: m('height') });
    x < 1 ? requestAnimationFrame(f) : ok();
  };
  el.put(from); requestAnimationFrame(f);
});
const swing = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2), soft = (x) => 1 - (1 - x) ** 4;
/** 옮겨 온 그림은 따로 나타나는 움직임 없이 그 자리에 있습니다. */
const calm = (b) => { b.removeAttribute('data-anim'); b.style.animation = 'none'; };
function rest(img) { const b = img.closest('[data-anim]'); if (b) calm(b); }
/** 작품 페이지에서 지금 크게 보이는 그림 */
const showing = () => [...document.querySelectorAll('main img')].find((i) => { const r = i.getBoundingClientRect(); return r.width > 220 && !i.closest('.orbit') && i.complete && i.naturalWidth && Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) > Math.min(r.height, innerHeight) * 0.35; });

/* ---------- 넘어가기 ---------- */
/** 링크를 누른 것처럼 옮겨 갑니다. Web Studio의 미리보기는 이 길로 페이지를 엽니다. */
export function leave(url, opt = {}) {
  if (!inApp) return travel(new URL(url, location.href), opt);
  const a = document.createElement('a');
  a.href = url; a.dataset.go = ''; a.hidden = true;
  document.body.append(a); a.click(); a.remove();
}
async function travel(u, { push = true, pop = false, plain = false, at = null, img = null } = {}) {
  const me = ++turn, from = here, to = path(u), y = pop ? marks.get(to) || 0 : 0, home = to === base(), up = home || (pop && from.startsWith(`${to}/`));
  const text = get(u), gone = () => me !== turn;
  text.catch(() => {});
  moving = true; cover?.remove(); cover = null; view?.skipTransition();
  const change = async () => { const t = await text; if (gone()) throw 0; swap(t, u, push, y, up); moving = false; };
  const { on, picture, ring: rings, pace } = taste();
  ring.pace = pace;
  try {
    const full = async () => /&quot;mode&quot;:&quot;walk&quot;/.test(await text);
    // 목록에 펼쳐 볼 고리가 없으면 누른 작품의 페이지로 곧장 갑니다.
    if (!pop && u.hash && ring.to && to === path(ring.to) && !(await full())) {
      if (gone()) return;
      const a = new DOMParser().parseFromString(await text, 'text/html').querySelector(`main a[href*="/${CSS.escape(decodeURIComponent(u.hash.slice(1)))}/"]`);
      if (a) return await travel(new URL(a.getAttribute('href'), u), { push, plain, at });
    }
    if (plain || !on || still.matches) return await change();
    // 고리로 화면을 채우거나, 고리를 멀리 펼친 다음 넘어갑니다.
    const go = !rings ? null : ring.to && to === path(ring.to) ? (await full()) && ring.out : home ? ring.close : null, note = go && await go(u);
    if (gone()) return;
    if (note) {
      const t = await text; if (gone()) return;
      ring.came = home ? null : note.deep ? null : note;
      swap(t, u, push, y, up); moving = false;
      if (home) ring.settle?.(note);
      return;
    }
    const t = await text; if (gone()) return;
    const doc = new DOMParser().parseFromString(t, 'text/html'), src = picture && (img || (up && showing())), name = src && stem(src.currentSrc || src.src);
    if (name && src.naturalWidth && [...doc.querySelectorAll('main img')].some((i) => stem(i.getAttribute('src')) === name)) {
      const c = cover = pane(src);
      await glide(c, src.getBoundingClientRect(), FULL(), 620 * pace, swing);
      if (gone()) return;
      swap(t, u, push, y, up); moving = false;
      await drawn();
      if (gone()) return;
      const all = [...document.querySelectorAll('main img')].filter((i) => stem(i.currentSrc || i.src) === name && !i.closest('.orbit')), aim = all.find((i) => i.closest('a') && path(i.closest('a').href) === from) || all[0], r = aim?.getBoundingClientRect();
      if (r?.width && r.bottom > 0 && r.top < innerHeight) { rest(aim); await glide(c, FULL(), r, 760 * pace, soft); }
      else await c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400 * pace, easing: 'ease', fill: 'both' }).finished.catch(() => {});
      c.remove(); if (cover === c) cover = null;
      return;
    }
    const seen = (l) => { const r = l.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; };
    const link = (p) => { const l = [...document.querySelectorAll('a[href]')].filter(seen); return l.find((a) => path(a.href) === p) || l.find((a) => path(a.href) === p.replace(/\/[^/]*$/, '')) || document.querySelector('.top a'); };
    const spot = up ? () => middle(link(from)) : ((p) => () => p)(at || middle(link(to)));
    await ink(() => { if (gone()) return; swap(t, u, push, y, up); moving = false; }, spot, up);
  } catch (e) {
    if (gone()) return;
    // 받지 못한 페이지는 평소처럼 엽니다.
    if (e !== 0) push ? location.assign(u.href) : location.reload();
  }
}

const inner = (a) => { if (!a || a.dataset.go !== undefined || a.target || a.hasAttribute('download')) return null; const u = new URL(a.href, location.href); return u.origin === location.origin && u.pathname.startsWith(`${base()}/`) && !/\.[a-z0-9]{2,5}$/i.test(u.pathname) ? u : null; };
/** 아이폰의 밀어서 뒤로 가기는 기기가 직접 움직임을 보여 주므로 겹쳐 보이지 않게 둡니다. */
const swipes = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
export function mountLeap(begin) {
  start = begin; here = path(location.href);
  if (inApp) return;
  addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest?.('a[href]'), u = inner(a);
    if (!u) return;
    if (path(u) === here) { if (!u.hash) { e.preventDefault(); scrollTo({ top: 0, behavior: still.matches ? 'instant' : 'smooth' }); } return; }
    e.preventDefault();
    if (moving) return;
    const img = a.querySelector('img'), big = img && img.getBoundingClientRect().width > 80 && img.complete;
    travel(u, { at: e.detail ? [e.clientX, e.clientY] : middle(a), img: big ? img : null });
  });
  addEventListener('popstate', (e) => { if (path(location.href) !== here) travel(new URL(location.href), { push: false, pop: true, plain: swipes || e.hasUAVisualTransition }); });
  addEventListener('pagehide', () => { history.scrollRestoration = 'auto'; });
  // 누를 것 같은 링크는 미리 받아 둡니다.
  const ahead = (e) => { const u = inner(e.target.closest?.('a[href]')); if (u && path(u) !== here) get(u).catch(() => {}); };
  for (const n of ['pointerover', 'touchstart', 'focusin']) addEventListener(n, ahead, { passive: true });
  if (!navigator.connection?.saveData) (window.requestIdleCallback || ((f) => setTimeout(f, 900)))(() => document.querySelectorAll('.top a').forEach((a) => { const u = inner(a); if (u && path(u) !== here) get(u).catch(() => {}); }));
}
