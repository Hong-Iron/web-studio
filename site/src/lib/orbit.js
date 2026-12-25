/**
 * 작품이 고리로 서 있는 아카이브. 스크롤하면 고리가 돌고, 누르면 작품이 그 자리에서 펼쳐집니다.
 * 자바스크립트가 없거나 '움직임 줄이기'를 켠 사람에게는 보통 목록으로 보입니다.
 */
/** 유튜브는 어느 사이트에서 틀었는지 알려 주지 않으면 재생을 막습니다. */
export function player(src, title) {
  const f = document.createElement('iframe');
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
  f.allowFullscreen = true; f.title = title; f.src = src;
  return f;
}
const filmOf = (img) => { try { return JSON.parse(img.closest('[data-film]').dataset.film); } catch { return null; } };
/** 작품의 그림들. 그림이 하나도 없으면 제목을 적은 종이를 세웁니다. */
const picsOf = (li) => { const l = [li.querySelector('.cover img'), ...li.querySelectorAll('.more img')].filter(Boolean); return l.length ? l : [li.querySelector('.name')]; };
const copy = (s) => { if (s.tagName === 'IMG') return s.cloneNode(); const b = document.createElement('div'); b.className = 'orbit-blank'; b.textContent = s.textContent; b.width = 4; b.height = 5; return b; };
import { leave, ring as shared } from './leap.js';
import { life } from './life.js';
const still = matchMedia('(prefers-reduced-motion: reduce)');
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2), rad = Math.PI / 180;
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };

function mount(root) {
  const works = [...root.querySelectorAll('.shelf > li')];
  if (!works.length || root.classList.contains('is-on')) return;
  let o = {};
  try { o = JSON.parse(root.dataset.orbit); } catch {}
  const editing = document.documentElement.classList.contains('editing');
  if (still.matches && !editing) return;
  const ringOnly = o.mode === 'ring', n = works.length, { signal } = life;
  const slots = Math.max(o.cards || (innerWidth < 760 ? 32 : 46), n), count = Math.ceil(slots / n) * n, step = 360 / count;
  const ring = el('div', 'orbit-ring'), view = el('div', 'orbit-view', ring), stage = el('div', 'orbit-stage', view);
  view.setAttribute('aria-hidden', 'true');
  // 작품이 적으면 같은 작품의 다른 그림을 돌려 가며 고리를 채웁니다.
  const cards = Array.from({ length: count }, (_, i) => {
    // 앞 페이지의 고리에 있던 그림은 그대로 옮겨 써서 다시 그리느라 깜빡이지 않게 합니다.
    const li = works[i % n], pics = picsOf(li), pic = pics[Math.floor(i / n) % pics.length], kept = shared.pool?.get(pic.getAttribute('src'))?.shift(), img = kept || copy(pic);
    img.loading = 'eager'; img.alt = ''; img.draggable = false; if (kept) img.decoding = 'async';
    // 앞쪽 작품의 큰 그림은 고리가 도는 동안 한 장씩 받아, 한꺼번에 푸느라 멈칫하지 않게 합니다.
    const sizes = i < n ? '(max-width:760px) 84vw, 50vw' : '340px';
    if (img.sizes !== sizes) kept && i < n && !ringOnly ? setTimeout(() => { img.sizes = sizes; }, 120 + i * 90) : (img.sizes = sizes);
    const c = el('div', 'orbit-card', img, el('i'));
    c.i = i; c.work = i % n; c.shade = c.lastChild; c.ratio = img.width / img.height || 1;
    ring.append(c);
    if (!img.complete && !editing) { img.classList.add('wait'); img.addEventListener('load', () => img.classList.remove('wait'), { once: true }); }
    return c;
  });
  root.classList.add('is-on', ...(ringOnly ? ['is-ring'] : []));
  let W, H, R, P, D, ox, oy, k = !ringOnly && (editing || o.intro === false) ? 1 : 0, p = 0, spin = 0, vs = 0, now = -1, open = null, wide = false, intro = 0, moved = 0, aim = null, push = 0, tx = 0, ty = 0, seen = true, lit = null, hover = null;
  // 좌우 단추. 한눈에 볼 때는 고리를 돌립니다.
  const arrow = (by, name) => {
    const b = el('button', `orbit-arrow ${by < 0 ? 'prev' : 'next'}`);
    b.type = 'button'; b.setAttribute('aria-label', name);
    const d = by < 0 ? 'M14.5 5l-7 7 7 7' : 'M9.5 5l7 7-7 7';
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/><path d="${d}"/></svg>`;
    b.addEventListener('click', () => { if (wide) { push += by * (count / 8); wake(); } else turn(by); });
    return b;
  };
  const prev = arrow(-1, '이전 작품'), next = arrow(1, '다음 작품');
  const info = el('div', 'orbit-info'), list = el('ol', 'orbit-list'), all = el('button', 'orbit-all'), more = el('button', 'orbit-more');
  if (!ringOnly) {
    info.setAttribute('aria-live', 'polite');
    works.forEach((li, i) => { const b = el('button', '', el('span', '', li.querySelector('.name').textContent)); b.type = 'button'; b.addEventListener('click', () => { wide = false; label(); go(i); }); list.append(el('li', '', b)); });
    all.type = 'button';
    more.type = 'button'; more.append(el('span', 'u', '자세히 보기')); more.addEventListener('click', () => { if (k > 0.5) expand(lit); });
    stage.append(el('div', 'orbit-side', info, more), list, prev, next, all);
    root.style.setProperty('--n', n);
  }
  const head = root.querySelector('.orbit-title');
  if (head) stage.prepend(head);
  root.append(stage);
  const label = () => { all.textContent = wide ? '하나씩 보기' : '한눈에 보기'; all.setAttribute('aria-pressed', String(wide)); root.classList.toggle('is-wide', wide); ends(Math.max(now, 0)); };
  label();
  all.addEventListener('click', () => { wide = !wide; label(); wake(); });

  let ringish = ringOnly ? 1 : 0, came = null, leaving = null;
  const tilt = () => came?.tilt ?? (ringOnly ? mix(58, o.tilt ?? 62, ringish) : o.tilt ?? 58);
  /** 고리의 치수. q가 1이면 첫 화면의 고리, 0이면 포트폴리오의 고리입니다. */
  function plan(w, h, q) {
    const tall = w < 760, g = { P: Math.max(1100, w * 1.05), W: mix(tall ? w * 0.84 : Math.min(w * 0.5, 980), w * 0.3, q), H: mix(h * (tall ? 0.52 : 0.62), w * 0.22, q) };
    g.R = (o.radius ? o.radius / 100 : 1) * (tall ? g.W * 3 : Math.max(g.W, g.H * 1.2) * 3.1);
    g.ox = tall ? -w * 0.02 : w * 0.12; g.oy = tall ? -h * 0.1 : h * 0.02; g.up = h * mix(0.04, 0.08, q);
    g.D = (2 * g.R * g.P) / (w * mix(tall ? 0.94 : 0.56, tall ? 1.02 : 0.68, q)) - g.P + g.R * 0.3;
    return g;
  }
  let up = 0, tallness = 0;
  /** 치수를 적용합니다. 카드의 실제 크기는 그대로 두고 늘이기만 하므로 움직이는 동안 배치를 다시 계산하지 않습니다. */
  function pose(g) {
    ({ P, W, H, R, D, ox, oy, up } = g);
    for (const c of cards) c.base = `rotateY(${-c.i * step}deg) translateX(${-R}px) scale(${(Math.min(W / c.ratio, H) / c.fh).toFixed(4)})`;
    view.style.perspective = `${P}px`;
  }
  function measure() {
    if (leaving) return fit(leaving.q);
    const w = stage.clientWidth, h = tallness = stage.clientHeight;
    if (!w || !h) return;
    const g = plan(w, h, ringOnly ? 1 : 0);
    for (const c of cards) {
      // 뒤쪽 카드는 작은 그림을 쓰므로 카드도 그만큼만 크게 만듭니다. 그래픽 메모리를 아껴 깜빡임을 막습니다.
      const f = Math.min(g.W / c.ratio, g.H, c.i < n ? 1e4 : 340 / c.ratio), cw = f * c.ratio;
      c.fh = f; c.style.width = `${cw}px`; c.style.height = `${f}px`; c.style.margin = `${-f / 2}px 0 0 ${-cw / 2}px`; c.style.fontSize = `${(26 * cw) / Math.min(g.W, g.H * c.ratio)}px`;
    }
    pose(g);
  }
  const target = () => {
    const r = root.getBoundingClientRect(), room = root.offsetHeight - stage.offsetHeight, t = clamp(-r.top / (room || 1), 0, 1) * (n - 1), i = Math.floor(t), f = t - i;
    // 스크롤이 멈추면 가까운 작품에 딱 맞춥니다.
    if (performance.now() - moved > 140 && !grab) { if (aim !== null) { aim = null; ends(Math.round(t)); } return Math.round(t); }
    return i + mix(f, f * f * f * (f * (f * 6 - 15) + 10), 0.85);
  };
  const go = (i, how = 'smooth') => { const r = root.getBoundingClientRect(), room = root.offsetHeight - stage.offsetHeight; scrollTo({ top: scrollY + r.top + (room * i) / Math.max(1, n - 1), behavior: how }); };
  /** 빠르게 여러 번 눌러도 누른 만큼 넘어갑니다. */
  function turn(by) {
    const from = aim !== null && performance.now() - moved < 700 ? aim : now;
    aim = clamp(from + by, 0, n - 1); moved = performance.now();
    if (aim !== from) go(aim);
    ends(aim);
  }
  function ends(i) { prev.setAttribute('aria-disabled', String(!wide && i === 0)); next.setAttribute('aria-disabled', String(!wide && i === n - 1)); }
  function show(i) {
    if (i === now) return;
    now = i; ends(performance.now() - moved < 700 && aim !== null ? aim : i);
    const li = works[i], t = el('h2', 'swap', el('span', '', li.querySelector('.name').textContent)), m = el('p', 'swap', ...[...(li.querySelector('.about')?.children || [])].map((x) => x.cloneNode(true)));
    info.replaceChildren(t, m);
    [...list.children].forEach((x, j) => (j === i ? x.firstChild.setAttribute('aria-current', 'true') : x.firstChild.removeAttribute('aria-current')));
  }
  function draw() {
    // 읽기를 먼저 끝내고 쓰기를 시작해야 매번 배치를 다시 계산하지 않습니다.
    const past = !ringOnly && !editing && root.getBoundingClientRect().bottom < tallness - 80;
    const a = mix(-tilt(), 11, k) + ty * mix(5, -2.5, k), e = k;
    const rot = (p + spin) * step;
    ring.style.transform = `translate3d(${mix(0, ox, e)}px, ${mix(-up, oy, e)}px, ${mix(-D, 0, e)}px) rotateX(${a}deg) rotateZ(${mix(tx * -4, 0, e)}deg) rotateY(${tx * mix(3, 4, e)}deg) translateX(${mix(0, R, e)}px) rotateY(${rot}deg)`;
    for (const c of cards) {
      let d = (((c.i - p - spin) % count) + count) % count;
      if (d > count / 2) d -= count;
      const gone = clamp(1 + (d + 0.3) * 2.2, 0, 1), far = clamp(1 - (d - 13) / 6, 0, 1), al = mix(1, d < 0 ? gone : far, e);
      const dim = mix(0, clamp(d * 0.055, 0, 0.82), e);
      if (al !== c.al) { c.style.opacity = al; c.style.visibility = al < 0.01 ? 'hidden' : ''; c.al = al; }
      if (dim !== c.dim) { c.shade.style.opacity = dim.toFixed(3); if (!dim !== !c.dim) c.shade.style.visibility = dim ? 'visible' : 'hidden'; c.dim = dim; }
      const lift = c === hover && k < 0.5 ? ` translateY(${-c.fh * 0.12}px)` : '', up = Math.abs(d) < 1.5 ? clamp(1 - Math.abs(d), 0, 1) * e : 0, tf = c.base + lift + (up ? ` rotateX(${-11 * up}deg)` : '');
      if (tf !== c.tf) { c.style.transform = tf; c.tf = tf; }
      c.d = d;
    }
    lit = cards.reduce((b, c) => (Math.abs(c.d) < Math.abs(b.d) ? c : b), cards[0]);
    root.classList.toggle('is-near', k > 0.92);
    if (!ringOnly) { show(lit.work); root.classList.toggle('is-past', past); }
  }
  let raf = 0, t0 = 0, calm = 0, closing = null;
  function tick(t) {
    raf = 0;
    if (!root.isConnected) return;
    const dt = Math.min(50, t - (t0 || t)); t0 = t;
    let busy = false;
    if (ringOnly) { if (!grab) { vs *= 0.95; spin += vs + (hover ? 0 : (o.speed ?? 30) * 0.00004 * dt); } busy = true; }
    else {
      const to = target(), q = to - p;
      p += q * 0.13; if (Math.abs(q) > 0.0005) busy = true; else p = to;
      if (closing) { const x = clamp((t - closing.t) / (850 * shared.pace), 0, 1), done = closing.done; k = closing.k * (1 - (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)); busy = true; if (x >= 1 && done) { closing.done = null; done(); } }
      else if (intro) { const hold = came ? 0.08 : 0.3, x = clamp((t - intro) / (came ? 2300 : 3000), 0, 1); k = ease(clamp((x - hold) / (1 - hold), 0, 1)); spin = (1 - ease(x)) * (came ? came.spin : -count * 0.42); if (x >= 1) { intro = 0; spin = 0; came = null; } busy = true; }
      else { const goal = wide ? 0 : 1; if (Math.abs(goal - k) > 0.0006) { k += (goal - k) * 0.07; busy = true; } else k = goal; if (Math.abs(push) > 0.01) { const x = push * 0.09; spin += x; push -= x; } if (wide) { spin += 0.00006 * dt * 16; busy = true; } else if (spin) { spin = Math.abs(spin) < 0.001 ? 0 : spin * 0.9; busy = true; } }
    }
    const mx = tx + (aimX - tx) * 0.08, my = ty + (aimY - ty) * 0.08;
    if (Math.abs(mx - tx) + Math.abs(my - ty) > 0.0004) busy = true;
    tx = mx; ty = my;
    draw();
    if (busy && seen && !open) raf = requestAnimationFrame(tick); else t0 = 0;
  }
  const wake = () => { if (!raf && !editing) raf = requestAnimationFrame(tick); };
  let aimX = 0, aimY = 0, grab = null;
  // 한 장씩 볼 때는 맨 앞 작품만, 한눈에 볼 때는 마우스 아래 작품을 고릅니다.
  const at = (x, y) => { const l = document.elementsFromPoint(x, y).map((x) => x.closest?.('.orbit-card')).filter((c) => c && ring.contains(c) && c.al > 0.5); return k > 0.5 ? l.find((c) => c === lit) : l.includes(hover) ? hover : l[0]; };
  const cursor = el('span', 'orbit-cursor', el('span', '', '열기'));
  cursor.setAttribute('aria-hidden', 'true');
  stage.append(cursor);
  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    if (e.pointerType === 'mouse') { aimX = ((e.clientX - r.left) / r.width - 0.5) * 2; aimY = ((e.clientY - r.top) / r.height - 0.5) * 2; }
    if (grab) {
      const dx = e.clientX - grab.x;
      grab.far = Math.max(grab.far, Math.abs(e.clientX - grab.x0) + Math.abs(e.clientY - grab.y0));
      if (ringOnly || wide) { const s = -dx / (stage.clientWidth * 0.5) * (count / 6); spin += s; vs = s; } else if (e.pointerType === 'mouse') scrollBy(0, -dx * 1.7);
      grab.x = e.clientX;
    } else {
      const c = e.pointerType === 'mouse' && !e.target.closest('button, a') && at(e.clientX, e.clientY), yes = c && (k < 0.5 || c === lit);
      hover = yes ? c : null;
      cursor.classList.toggle('on', !!yes);
      if (yes) { const t = k < 0.5 ? works[c.work].querySelector('.name').textContent : '열기'; if (cursor.textContent !== t) cursor.firstChild.textContent = t; }
      cursor.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px)`;
      stage.style.cursor = yes ? 'pointer' : '';
    }
    wake();
  });
  stage.addEventListener('pointerleave', () => { aimX = aimY = 0; hover = null; cursor.classList.remove('on'); wake(); });
  stage.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button, a')) return;
    grab = { on: hover, x: e.clientX, x0: e.clientX, y0: e.clientY, far: 0 };
    const up = (u) => {
      removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      const g = grab; grab = null;
      if (u.type === 'pointercancel' || g.far > 6) return;
      const c = at(u.clientX, u.clientY) || g.on;
      if (!c) return;
      if (ringOnly) { leave(`${o.to}#${works[c.work].dataset.id}`); return; }
      if (k > 0.5 && c !== lit) return;
      if (k <= 0.5) { wide = false; hover = null; cursor.classList.remove('on'); label(); go(c.work, 'instant'); spin = c.i - c.work; spin = spin > count / 2 ? spin - count : spin; wake(); return; }
      expand(c);
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });

  /* ---------- 펼치기 ---------- */
  function expand(card, push = true) {
    if (open) return;
    const where = location.pathname;
    const li = works[card.work], from = card.getBoundingClientRect(), d = el('dialog', 'orbit-open'), pics = picsOf(li);
    const img = copy(pics[0]); img.loading = 'eager'; img.sizes = '(max-width:760px) 100vw, 64vw'; img.draggable = false;
    const fig = el('div', 'open-pic', img), close = el('button', 'open-close', '닫기'), text = el('div', 'open-text');
    close.type = 'button';
    const title = el('h2', '', li.querySelector('.name').textContent); title.id = 'open-title';
    d.setAttribute('aria-labelledby', title.id);
    text.append(title, ...[li.querySelector('.about')?.cloneNode(true)].filter(Boolean), ...[...li.querySelectorAll('.more .words > *')].map((x) => x.cloneNode(true)));
    if (pics.length > 1) text.append(el('div', 'open-thumbs', ...pics.map((s, i) => { const t = copy(s), b = el('button', filmOf(s) ? 'is-film' : '', t); t.sizes = '80px'; t.alt = ''; b.type = 'button'; b.setAttribute('aria-label', `${filmOf(s) ? '영상' : '그림'} ${i + 1}`); b.setAttribute('aria-pressed', String(!i)); b.addEventListener('click', () => { img.srcset = s.srcset; img.src = s.src; img.width = s.width; img.height = s.height; load(s); [...b.parentNode.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }); return b; })));
    const full = el('a', 'open-more', el('span', 'u', '작업 페이지로 가기')); full.href = li.querySelector('a').href; text.append(full);
    d.append(fig, text, close);
    document.body.append(d);
    // 영상이 있으면 그림 위에 재생 단추를 놓고, 누르면 그 자리에서 바로 틉니다.
    let screen = null, ratio = 0;
    const knob = el('button', 'open-play'); knob.type = 'button'; knob.innerHTML = '<svg class="play" viewBox="0 0 64 64" aria-hidden="true"><path d="M24 18v28l23-14Z"/></svg>';
    knob.setAttribute('aria-label', `${title.textContent} 영상 재생`);
    const stop = () => { screen?.remove(); screen = null; ratio = 0; img.style.visibility = ''; };
    const load = (s) => { stop(); knob.film = filmOf(s); knob.hidden = !knob.film; place(); };
    knob.addEventListener('click', () => {
      const f = knob.film;
      if (f.e) { screen = player(f.e, title.textContent); ratio = f.r; }
      else { screen = el('video'); screen.src = f.v; screen.controls = screen.autoplay = screen.playsInline = true; screen.addEventListener('loadedmetadata', () => { if (screen) { ratio = screen.videoWidth / screen.videoHeight || ratio; place(); } }); }
      knob.hidden = true; img.style.visibility = 'hidden'; fig.append(screen); place(); screen.focus();
    });
    fig.append(knob);
    const place = () => { const tall = innerWidth < 760, bw = tall ? innerWidth : innerWidth * 0.64 - 40, bh = tall ? innerHeight * 0.5 : innerHeight - 80, r = ratio || img.width / img.height, w = Math.min(bw, bh * r); fig.style.width = `${w}px`; fig.style.height = `${w / r}px`; };
    load(pics[0]);
    d.showModal();
    close.focus({ focusVisible: false });
    open = { d, li };
    root.classList.add('is-open');
    const fly = (back) => {
      const to = fig.getBoundingClientRect(), src = back ? card.getBoundingClientRect() : from, s = `translate(${src.left - to.left}px, ${src.top - to.top}px) scale(${src.width / to.width}, ${src.height / to.height})`;
      return fig.animate(back ? [{ transform: 'none' }, { transform: s }] : [{ transform: s }, { transform: 'none' }], { duration: back ? 480 : 800, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' });
    };
    card.style.visibility = 'hidden';
    fly(false);
    if (push) history.pushState({ orbit: 1 }, '', `#${li.dataset.id}`);
    const shut = async () => {
      // 다른 페이지로 돌아가는 중이면 닫는 움직임 없이 그대로 둡니다.
      if (!open || open.busy || location.pathname !== where) return;
      open.busy = true;
      stop(); knob.hidden = true; place();
      d.classList.add('closing');
      await fly(true).finished.catch(() => {});
      d.close(); d.remove();
      removeEventListener('resize', place); removeEventListener('popstate', shut);
      card.style.visibility = ''; card.al = -1;
      root.classList.remove('is-open'); open = null;
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
      wake();
      list.children[card.work]?.firstChild.focus({ preventScroll: true, focusVisible: false });
    };
    const ask = () => (history.state?.orbit ? history.back() : shut());
    close.addEventListener('click', ask);
    d.addEventListener('cancel', (e) => { e.preventDefault(); ask(); });
    d.addEventListener('click', (e) => { if (e.target === d) ask(); });
    addEventListener('resize', place, { signal }); addEventListener('popstate', shut, { signal });
  }

  /* ---------- 첫 화면에서 포트폴리오로: 고리가 화면을 가득 채운 뒤 넘어갑니다 ---------- */
  /** 고리를 제자리(0)에서 화면 전체(1)까지 q만큼 키웁니다. 오려 낸 창과 고리의 치수만 바꿉니다. */
  function fit(q) {
    const { from: r, full, sheet, w, h, vh } = leaving;
    leaving.q = q; ringish = 1 - q; tallness = h;
    sheet.style.clipPath = `inset(${mix(r.top, 0, q)}px ${mix(w - r.left - r.width, 0, q)}px ${mix(vh - r.top - r.height, 0, q)}px ${mix(r.left, 0, q)}px)`;
    stage.style.transform = `translate(${mix(r.left + r.width / 2 - w / 2, 0, q)}px, ${mix(r.top + r.height / 2 - h / 2, 0, q)}px)`;
    const g = {}; for (const v in full) g[v] = mix(leaving.small[v], full[v], q);
    pose(g); draw();
    if (leaving.deep) view.style.opacity = 1 - q;
  }
  function lift(q, deep) {
    const css = getComputedStyle(root), sheet = el('div', 'orbit is-on is-ring orbit-flood'), r = root.getBoundingClientRect(), w = document.documentElement.clientWidth, vh = innerHeight;
    for (const v of ['--paper', '--ink', '--soft', '--side']) sheet.style.setProperty(v, css.getPropertyValue(v));
    sheet.style.fontFamily = css.fontFamily; sheet.style.width = `${w}px`;
    root.style.height = `${root.offsetHeight}px`;
    leaving = { sheet, deep, q, w, vh, from: { left: r.left, top: clamp(r.top, -r.height, vh), width: r.width, height: r.height }, small: plan(r.width, r.height, 1) };
    sheet.append(stage); document.body.append(sheet);
    leaving.h = stage.clientHeight; leaving.full = plan(w, leaving.h, 0);
    hover = null; cursor.classList.remove('on'); seen = true; aimX = aimY = 0;
    fit(q); wake();
  }
  function drop() {
    if (!leaving) return;
    root.append(stage); leaving.sheet.remove(); leaving = null;
    root.style.height = ''; stage.style.transform = ''; view.style.opacity = ''; ringish = 1; measure(); draw(); wake();
  }
  const sweep = (from, to) => new Promise((ok) => {
    const me = leaving; let t1 = 0;
    const step1 = (t) => {
      if (leaving !== me || !root.isConnected) return ok();
      t1 ||= t;
      const x = clamp((t - t1) / (900 * shared.pace), 0, 1);
      fit(mix(from, to, x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2));
      if (x < 1) requestAnimationFrame(step1); else ok();
    };
    requestAnimationFrame(step1);
  });

  measure(); draw();
  if (editing) return;
  const angle = () => (p + spin) * step;
  if (ringOnly && location.protocol !== 'zeroin:') {
    shared.to = o.to;
    /** 고리가 화면을 가득 채웁니다. 다 채우면 지금 각도를 알려 줍니다. */
    shared.out = async (u) => {
      if (leaving) return null;
      const deep = !!u.hash;
      lift(0, deep);
      await sweep(0, 1);
      return { deep, get angle() { return angle(); }, tilt: tilt() };
    };
    // 포트폴리오에서 돌아오면 화면을 채운 고리가 제자리로 줄어듭니다.
    shared.settle = async (note) => { spin = note.angle / step - p; lift(1); await sweep(1, 0); drop(); };
  }
  if (shared.y && !ringOnly) scrollTo({ top: shared.y, behavior: 'instant' });
  const near = Math.round(target()), wanted = works.findIndex((x) => `#${x.dataset.id}` === decodeURIComponent(location.hash));
  if (!ringOnly && location.protocol !== 'zeroin:') {
    // 첫 화면으로 돌아갈 때는 고리를 멀리 펼친 다음 넘어갑니다.
    shared.close = () => new Promise((ok) => {
      if (Math.abs(stage.getBoundingClientRect().top) > 40 || open) return ok(null);
      intro = 0; came = null; hover = null; cursor.classList.remove('on'); document.documentElement.classList.add('going');
      closing = { t: performance.now(), k, done: () => ok({ angle: angle() }) }; wake();
      signal.addEventListener('abort', () => ok(null));
    });
  }
  if (!ringOnly) {
    if (wanted >= 0) { k = 1; go(wanted, 'instant'); p = wanted; draw(); requestAnimationFrame(() => expand(lit, false)); }
    else if (shared.came) {
      // 첫 화면에서 넘어왔습니다. 고리의 각도를 그대로 이어받아 보던 작품으로 돌아갑니다.
      came = { ...shared.came, angle: shared.came.angle }; p = near;
      let s = (((came.angle / step - p) % count) + count) % count - count;
      if (s > -count * 0.25) s -= count;
      came.spin = spin = s; k = 0; draw();
      intro = performance.now();
    }
    else if (scrollY > 40 || near > 0) { k = 1; p = target(); }
    else if (o.intro !== false) intro = performance.now() + 250;
    addEventListener('scroll', () => { moved = performance.now(); clearTimeout(calm); calm = setTimeout(wake, 160); wake(); }, { passive: true, signal });
    for (const n of ['wheel', 'touchmove']) addEventListener(n, () => { if (aim !== null) { aim = null; ends(now); } }, { passive: true, signal });
    addEventListener('keydown', (e) => {
      if (open || !seen || e.target.closest?.('input, textarea')) return;
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (by) { e.preventDefault(); (by < 0 ? prev : next).click(); }
      if (e.key === 'Enter' && document.activeElement?.closest('.orbit-list')) { const i = [...list.children].indexOf(document.activeElement.parentNode); if (i === now) { e.preventDefault(); expand(lit); } }
    }, { signal });
  }
  new ResizeObserver(() => { measure(); draw(); wake(); }).observe(stage);
  new IntersectionObserver((l) => { seen = l.at(-1).isIntersecting; if (seen) wake(); }).observe(stage);
  wake();
}
export const mountOrbits = (root = document) => root.querySelectorAll('[data-orbit]').forEach(mount);
