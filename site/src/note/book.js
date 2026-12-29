/** 넘기는 공책. PC는 아래에서 위로, 폭이 좁은 화면은 오른쪽에서 왼쪽으로 넘깁니다. */
import { Curl } from './curl.js';
import { hero, mini } from './hero.js';
import { voice } from './sound.js';
import { decor, face, flag, peek, wire } from './decor.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)'), $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const out = (t) => 1 - (1 - t) ** 3, inout = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * edit는 Web Studio의 편집 화면에서 씁니다. 넘기는 동작과 주소 바꾸기 없이 at 장만 펴 놓고, 다시 그릴 때 signal로 걷어 냅니다.
 * open을 주면 작품을 펼치는 대신 그 함수를 부릅니다.
 */
export function start({ edit = false, at = '', signal, open: away } = {}) {
  const note = $('#note'), leaves = $$('.leaf:not(#item)'), item = $('#item'), tabs = $$('.tabs a'), about = $('#about'), corner = $('.corner'), { root, here } = document.documentElement.dataset, shelfOf = (l) => l.dataset.shelf || l.id, home = document.title;
  let tones = JSON.parse(document.body.dataset.tones);
  const on = edit ? () => {} : (t, ...a) => t.addEventListener(...a), later = (fn, ms) => { const id = setInterval(fn, ms); signal?.addEventListener('abort', () => clearInterval(id)); };
  const slow = 100 / (Number(document.body.dataset.speed) || 100), still = 'still' in document.body.dataset, pages = Object.keys(tones).filter((k) => !leaves.some((l) => l.dataset.shelf === k));
  const curl = new Curl($('.curl')), stage = hero($('.stage'), $('.me'), signal), idx = (id) => leaves.findIndex((l) => l.id === id);
  const say = edit ? { play() {} } : voice(document.body.dataset.sound ? JSON.parse(document.body.dataset.sound) : null, $('.hear'));
  const st = { at: 0, open: null, busy: false, p: 0, top: null, under: null };
  let late = false, axis = 'y', rest = 0, anim = 0, touched = false;
  const now = () => (st.open ? item : leaves[st.at]), tone = (l) => tones[l === item ? st.open.shelf : shelfOf(l)];

  function size() {
    axis = innerWidth < 900 ? 'x' : 'y'; document.documentElement.dataset.axis = axis;
    $$('[data-mini=turn]').forEach((c) => (c.dataset.axis = axis));
    curl.size(note.clientWidth, note.clientHeight, axis); rest = curl.rest(axis === 'y' ? 66 : 50); wire($('.wire'), axis);
    if (!st.busy) settle();
  }
  /** 두 장만 보이게 하고 위아래를 정합니다. */
  function pile(top, under) {
    st.top = top; st.under = under;
    for (const l of [...leaves, item]) { const on = l === top || l === under; l.classList.toggle('on', on); l.style.zIndex = l === top ? 3 : 2; if (l !== top) l.style.clipPath = ''; }
  }
  function show(p) { st.p = p; st.top.style.clipPath = p <= 0 ? '' : curl.draw(p, tone(st.top), 1 + (Math.floor(performance.now() / 140) % 4)); if (p <= 0) curl.wipe(); }
  const film = () => parseFloat(getComputedStyle($('.tabs')).getPropertyValue('--film'));
  const point = (l) => { const k = film(); tabs.forEach((a, i) => { const on = a.dataset.to === (l === item ? st.open?.shelf : shelfOf(l)); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); flag($('canvas', a), axis, k, on, i + 2); }); };
  /** 가만히 있을 때. 다음 장이 있으면 모서리가 조금 들려 있습니다. */
  function settle() {
    st.busy = false; const l = now(), next = !st.open && leaves[st.at + 1];
    pile(l, next || null); show(next ? rest : 0);
    for (const x of [...leaves, item]) x.inert = x !== l;
    corner.hidden = !next; stage.play(l.id === 'home' && !edit); live(l);
    point(l);
    $('meta[name=theme-color]').content = tone(l).bg; document.documentElement.dataset.leaf = l.id; document.documentElement.toggleAttribute('data-dark', !!tone(l).dark); if (late) { late = false; sync(); }
  }
  function tween(from, to, ms, fn, end, e = inout) {
    cancelAnimationFrame(anim); const t0 = performance.now(); if (calm.matches) ms = 1;
    const f = (n) => { const t = Math.min(1, Math.max(0, (n - t0) / ms)); fn(from + (to - from) * e(t)); t < 1 ? (anim = requestAnimationFrame(f)) : end?.(); }; anim = requestAnimationFrame(f);
  }
  /** 앞으로 넘기기: 지금 장이 넘어가고 아래에서 to가 나옵니다. 뒤로 넘기기: to가 위에서 내려옵니다. */
  function turn(to, forward, done, from = null) {
    const a = now(); st.busy = true; touched = true; live(null); point(to); say.play('turn');
    if (forward) pile(a, to); else pile(to, a);
    const p0 = from ?? (forward ? st.p : 1), p1 = forward ? 1 : done.rest ?? 0;
    if (!forward && from === null) show(1);
    tween(p0, p1, (420 + 620 * Math.abs(p1 - p0)) * slow, show, () => { st.top.style.clipPath = ''; curl.wipe(); done.go(); settle(); now().focus?.({ preventScroll: true }); }, from === null ? inout : out);
  }
  function go(i, from = null, push = true) {
    if (i < 0 || i >= leaves.length || st.busy && from === null) return;
    if (st.open) { if (i === st.at) return shut(push); const f = i > st.at; return turn(leaves[i], f, { go: () => { drop(); st.at = i; mark(push); }, rest: leaves[i + 1] ? rest : 0 }, from); }
    if (i === st.at) return;
    turn(leaves[i], i > st.at, { go: () => { st.at = i; mark(push); }, rest: leaves[i + 1] ? rest : 0 }, from);
  }
  /** 제목과 주소를 맞춥니다. push면 브라우저의 뒤로 가기로 돌아올 수 있게 남깁니다. */
  const mark = (push) => { document.title = st.at ? `${leaves[st.at].dataset.name} | ${home}` : home; const to = st.at ? `${here}#${leaves[st.at].id}` : here; if (!late && location.pathname + location.hash !== to) history[push ? 'pushState' : 'replaceState'](null, '', to); };

  /* ---------- 작품 펼치기 ---------- */
  const area = $('.area', item);
  function drop() { area.replaceChildren(); st.open = null; item.hidden = true; }
  function open(href, push = true) {
    const u = new URL(href, location.href), shelf = u.pathname.slice(root.length).split('/')[0]; if (st.busy || !tones[shelf]) return;
    const f = document.createElement('iframe'); f.src = u.href; f.title = '펼친 작품';
    const next = { shelf, href: u.href, pushed: push, loads: 0 }, from = st.at; area.replaceChildren(f); item.hidden = false; item.style.setProperty('--bg', tones[shelf].sheet); item.dataset.shelf = shelf;
    f.addEventListener('load', () => { try { const d = f.contentDocument; f.classList.add('in'); f.title = d.title; next.loads++; if (st.open) { document.title = d.title; history.replaceState({ item: d.location.href }, '', d.location.href); } swipeIn(d); } catch {} });
    const show = () => { st.open = next; if (idx(shelf) >= 0 && shelfOf(leaves[st.at]) !== shelf) st.at = idx(shelf); };
    if (push) history.pushState({ item: u.href }, '', u.href);
    const a = leaves[from]; st.busy = true; touched = true; live(null); say.play('open'); pile(a, item); item.style.zIndex = 2;
    tween(st.p, 1, 980 * slow, (p) => { st.p = p; a.style.clipPath = curl.draw(p, tones[shelfOf(a)], 1 + (Math.floor(performance.now() / 140) % 4)); }, () => { a.style.clipPath = ''; curl.wipe(); show(); settle(); f.focus(); });
  }
  function shut(push = true) {
    if (!st.open || st.busy) return;
    // 여기서 펼친 작품이면 브라우저의 뒤로 가기와 똑같이 닫습니다.
    if (push && st.open.pushed && st.open.loads < 2) return history.back();
    const back = document.activeElement; turn(leaves[st.at], false, { go: () => { drop(); push ? mark() : (document.title = `${leaves[st.at].dataset.name} | ${home}`); }, rest: leaves[st.at + 1] ? rest : 0 }); back?.blur?.();
  }
  on(window, 'message', (e) => { if (e.origin === location.origin && e.data?.note === 'close') shut(); });
  /** 뒤로 가기, 앞으로 가기로 주소가 바뀌면 그 장을 폅니다. */
  function sync() {
    if (st.busy) { late = true; return; } if (about.open) hide(false);
    const path = location.pathname === here ? [] : location.pathname.slice(root.length).split('/').filter(Boolean), i = Math.max(0, idx(location.hash.slice(1)));
    if (path.length > 1 || pages.includes(path[0])) return st.open ? undefined : open(location.href, false);
    if (st.open && i === st.at) return shut(false); if (st.open || i !== st.at) go(i, null, false);
  }
  on(window, 'popstate', sync);

  /* ---------- 넘기는 방법 ---------- */
  on(document, 'click', (e) => {
    const a = e.target.closest('a'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    if (a.matches('[data-item]')) { e.preventDefault(); if (!a.dataset.dragged) (away || open)(a.href); return; }
    const h = a.getAttribute('href'); if (h?.startsWith('#') && idx(h.slice(1)) >= 0) { e.preventDefault(); go(idx(h.slice(1))); }
  });
  on(corner, 'click', () => go(st.at + 1));
  let lifted = false;
  on(corner, 'pointerenter', (e) => { if (e.pointerType === 'mouse' && !st.busy) { lifted = true; tween(st.p, rest * 2, 260, show, null, out); } });
  on(corner, 'pointerleave', () => { if (lifted && !st.busy) tween(st.p, rest, 320, show, null, out); lifted = false; });
  on(window, 'keydown', (e) => {
    if (about.open || e.target.closest?.('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && st.open) return shut();
    if (st.open) return; const d = { ArrowDown: 1, PageDown: 1, ArrowRight: 1, ArrowUp: -1, PageUp: -1, ArrowLeft: -1 }[e.key]; if (d && !canScroll(d)) { e.preventDefault(); go(st.at + d); }
  });
  const scroller = () => $('.area', now()), canScroll = (d) => { const s = scroller(); return s.scrollHeight > s.clientHeight + 4 && (d > 0 ? s.scrollTop + s.clientHeight < s.scrollHeight - 2 : s.scrollTop > 1); };
  // 휠은 넘기는 만큼 종이가 들리다가 어느 정도 넘으면 끝까지 넘어갑니다.
  let sum = 0, idle = 0, falling = false, quiet = true, lastT = -1e4, lastV = 0;
  on(window, 'wheel', (e) => {
    if (about.open || st.open || e.ctrlKey) return; const d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode ? 32 : 1);
    if (!d || canScroll(Math.sign(d))) return;
    clearTimeout(idle); idle = setTimeout(() => { if (sum && !st.busy) back(); sum = 0; }, 240);
    // 화면이 버벅여도 남은 관성을 새 동작으로 보지 않게, 이벤트가 일어난 시각과 빠르기로 가립니다.
    const gap = e.timeStamp - lastT; lastT = e.timeStamp; if (gap > 150) { quiet = true; lastV = 0; }
    const v = Math.abs(d) / Math.min(150, Math.max(16, gap)), fresh = Math.abs(d) > 40 && v > lastV * 2.4; lastV = Math.max(v, lastV * 0.7);
    // 제자리로 돌아가는 중에 또 굴리면 든 자리에서 이어 갑니다.
    if (falling) { cancelAnimationFrame(anim); falling = st.busy = false; const up = st.top === now(); sum = (up ? 1 : -1) * 149 * Math.min(1, Math.max(0, up ? (st.p - rest) / (1 - rest) : 1 - st.p) / 0.16); }
    if (st.busy || (!quiet && !fresh)) { quiet = false; return; }
    const to = st.at + Math.sign(d); if (!leaves[to]) return; if (Math.sign(sum) !== Math.sign(d)) { if (sum) settle(); sum = 0; }
    sum += d; const k = Math.min(1, Math.abs(sum) / 150); lean(Math.sign(d), k * 0.16);
    if (k >= 1) { const p = st.p; sum = 0; quiet = false; go(to, p); }
  }, { passive: true });
  /** 손으로 드는 중인 모습 */
  function lean(dir, k) { cancelAnimationFrame(anim); if (dir > 0) { if (st.top !== now()) pile(now(), leaves[st.at + 1]); show(rest + (1 - rest) * k); } else { const b = leaves[st.at - 1]; if (st.top !== b) { stage.play(b.id === 'home'); pile(b, now()); } show(1 - k); } }
  function back() { const up = st.top === now(), p = up ? rest : 1; st.busy = falling = true; tween(st.p, p, 260, show, () => { falling = false; settle(); }, out); }

  // 손가락으로 넘기기
  let g = null;
  const down = (e) => { if (st.busy || about.open || g || e.pointerType === 'mouse' && !e.target.closest?.('.corner') || e.target.closest?.('.me, input, textarea')) return; if (axis === 'y' && !e.target.closest?.('.corner') && scroller().scrollHeight > scroller().clientHeight + 4) return; g = { id: e.pointerId, x: e.clientX, y: e.clientY, dir: 0, v: 0, t: e.timeStamp, l: axis === 'y' ? e.clientY : e.clientX }; };
  const move = (e) => {
    if (!g || e.pointerId !== g.id) return; const a = axis === 'y' ? e.clientY - g.y : e.clientX - g.x, b = axis === 'y' ? e.clientX - g.x : e.clientY - g.y, pos = axis === 'y' ? e.clientY : e.clientX;
    if (!g.dir) { if (Math.abs(a) < 9 && Math.abs(b) < 9) return; if (Math.abs(b) > Math.abs(a) * 1.15) { g = null; return; } g.dir = a < 0 ? 1 : -1; if (st.open ? g.dir > 0 : !leaves[st.at + g.dir]) { g = null; return; } live(null); }
    g.v = g.v * 0.6 + ((pos - g.l) / Math.max(1, e.timeStamp - g.t)) * 0.4; g.l = pos; g.t = e.timeStamp; g.k = Math.max(0, Math.min(0.96, ((-a * g.dir) - 6) / (curl.full * 0.92)));
    if (st.open) { if (st.top !== leaves[st.at]) pile(leaves[st.at], item); show(1 - g.k); } else lean(g.dir, g.k); g.moved = true;
  };
  const up = (e) => {
    if (!g || e.pointerId !== g.id) return; const q = g; g = null; if (!q.dir) return; const yes = e.type !== 'pointercancel' && (q.k > 0.3 || -q.v * q.dir > 0.35);
    if (q.moved) { const stop = (c) => { c.preventDefault(); c.stopPropagation(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 80); }
    if (st.open) { if (yes) { const p = st.p; st.busy = false; turn(leaves[st.at], false, { go: () => { drop(); mark(); }, rest: leaves[st.at + 1] ? rest : 0 }, p); } else { st.busy = true; tween(st.p, 1, 240, show, settle, out); } } else if (yes) go(st.at + q.dir, st.p); else back();
  };
  on(note, 'pointerdown', down); on(window, 'pointermove', move); on(window, 'pointerup', up); on(window, 'pointercancel', up);
  /** 펼친 작품 안에서도 옆으로 밀면 닫힙니다. */
  function swipeIn(d) { const f = (fn) => (e) => { if (axis !== 'x' || e.pointerType === 'mouse') return; const b = $('iframe', item).getBoundingClientRect(); fn({ pointerId: e.pointerId, pointerType: e.pointerType, type: e.type, timeStamp: e.timeStamp, clientX: e.clientX + b.left, clientY: e.clientY + b.top, target: note }); }; d.documentElement.style.touchAction = 'pan-y'; d.addEventListener('pointerdown', f((e) => { if (!st.busy) g = { id: e.pointerId, x: e.clientX, y: e.clientY, dir: 0, v: 0, t: e.timeStamp, l: e.clientX }; })); d.addEventListener('pointermove', f(move)); d.addEventListener('pointerup', f(up)); d.addEventListener('pointercancel', f(up)); }

  /* ---------- 떨리는 그림 ---------- */
  let active = null, tick = 0; const minis = $$('[data-mini]');
  function live(l) { active = l; paint(l); }
  function paint(l, n = 0) { if (!l) return; $$('[data-decor]', l).forEach((c) => decor(c, n)); $$('[data-face]', l).forEach((c) => face(c, n)); if (l.id === 'home') minis.forEach((c) => mini(c, c.dataset.mini, performance.now() / 1000, 1 + n * 11)); }
  if (!calm.matches && !still) later(() => { if (document.hidden || !active || about.open) return; tick = (tick + 1) % 4; if (active.id === 'home') minis.forEach((c) => mini(c, c.dataset.mini, performance.now() / 1000, 1 + tick * 11)); else paint(active, tick); }, 130);

  /* ---------- 소개 ---------- */
  const slip = $('.peek'); let pk = 0;
  const lift = () => { if (about.open) return; about.showModal(); history.replaceState(null, '', `${here}#about`); const t0 = performance.now(); const f = (n) => { if (!about.open) return; peek(slip, calm.matches ? 2 : (n - t0) / 1000); if (!calm.matches) pk = requestAnimationFrame(f); }; pk = requestAnimationFrame(f); };
  on($('.me'), 'click', () => { if (about.open) return; stage.hop(); setTimeout(lift, calm.matches ? 0 : 330); });
  on(about, 'click', (e) => { if (e.target === about || e.target.closest('.shut')) hide(); });
  on(about, 'cancel', (e) => { e.preventDefault(); hide(); });
  function hide(keep = true) { if (about.classList.contains('bye')) return; about.classList.add('bye'); setTimeout(() => { about.classList.remove('bye'); about.close(); cancelAnimationFrame(pk); if (keep) mark(); }, calm.matches ? 0 : 260); }

  const eyes = [], watch = (t, fn) => { const e = new ResizeObserver(fn); e.observe(t); eyes.push(e); };
  if (edit) {
    signal?.addEventListener('abort', () => { eyes.forEach((e) => e.disconnect()); cancelAnimationFrame(anim); });
    st.at = Math.max(0, idx(at)); size(); watch(note, size); document.fonts?.ready.then(() => paint(now()));
    return {
      show(id) { if (idx(id) < 0 || idx(id) === st.at) return; live(null); st.at = idx(id); settle(); },
      refresh() { tones = JSON.parse(document.body.dataset.tones); settle(); },
      slip(v) { if (v && !about.open) { about.showModal(); peek(slip, 2); } if (!v && about.open) about.close(); },
      get at() { return leaves[st.at].id; }, get next() { return leaves[st.at + 1]?.id; },
    };
  }
  scraps();
  $$('.bk').forEach((b) => { if (!matchMedia('(hover: hover)').matches) b.classList.add('open'); });
  const h = location.hash.slice(1); if (idx(h) > 0) st.at = idx(h);
  size(); watch(note, size); document.fonts?.ready.then(() => live(now()));
  leaves.forEach((l) => { l.tabIndex = -1; watch(l, () => l === active && paint(l)); });
  document.documentElement.classList.add('ready'); if (h === 'about') lift(); else if (st.at) mark();
  // 아직 넘기지 않았으면 모서리가 가끔 들썩입니다.
  if (!calm.matches) later(() => { if (!touched && !st.busy && !lifted && !about.open && !document.hidden && st.at === 0 && !sum && !g) tween(0, Math.PI * 2, 1100, (a) => show(rest * (1 + Math.sin(a / 2) * 0.55 + Math.sin(a * 1.5) * 0.12)), () => show(rest), (t) => t); }, 4600);
}
/** 낙서장의 종잇조각은 집어서 옮길 수 있습니다. */
function scraps() {
  let z = 5;
  $$('.scraps li').forEach((li) => {
    const a = $('a', li); let s = null, x = 0, y = 0;
    a.addEventListener('dragstart', (e) => e.preventDefault());
    a.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; delete a.dataset.dragged; s = [e.clientX - x, e.clientY - y]; li.style.zIndex = ++z; });
    addEventListener('pointermove', (e) => { if (!s) return; const nx = e.clientX - s[0], ny = e.clientY - s[1]; if (!li.classList.contains('held') && Math.hypot(nx - x, ny - y) < 6) return; if (!li.classList.contains('held')) { li.classList.add('held'); a.dataset.dragged = '1'; } x = nx; y = ny; li.style.translate = `${x}px ${y}px`; });
    addEventListener('pointerup', () => { if (s) { s = null; li.classList.remove('held'); setTimeout(() => delete a.dataset.dragged, 60); } });
  });
}
