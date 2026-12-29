import { mountAll as lines } from './crayon.js';
import { mountBlots } from './blot.js';
import { mountDoodles } from './doodle.js';
import { mountTalk, mountVotes } from './comments.js';
import { mountBooks, settle } from './notebook.js';
import { mountOrbits, player } from './orbit.js';
import { mountLeap } from './leap.js';
import { life } from './life.js';
import { mountPad } from './pad.js';

/** 화면이 뜬 뒤의 움직임: 얼룩, 작품 고리, 선, 애니메이션, 소리, 영상. */
const still = matchMedia('(prefers-reduced-motion: reduce)');

export function playAnim(el) {
  el.classList.remove('go');
  void el.offsetWidth;
  el.classList.add('go');
}
function anims(root) {
  const io = new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) { io.unobserve(e.target); e.target.classList.add('go'); }
  }, { rootMargin: '0px 0px -8% 0px' });
  root.querySelectorAll('[data-anim]').forEach((el) => {
    const on = el.dataset.on;
    if (on === 'load') requestAnimationFrame(() => el.classList.add('go'));
    else if (on === 'hover') el.addEventListener('pointerenter', () => playAnim(el));
    else if (on === 'click') el.addEventListener('click', () => playAnim(el));
    else io.observe(el);
  });
}
function sounds(root, pageSound) {
  const cache = new Map(), made = (el) => {
    if (!cache.has(el)) {
      const a = new Audio(el.dataset.sound || el.dataset.tune);
      a.volume = Math.min(1, Math.max(0, Number(el.dataset.vol ?? 80) / 100));
      a.loop = 'loop' in el.dataset;
      cache.set(el, a);
    }
    return cache.get(el);
  };
  const start = (a) => a.play().catch(() => {});
  life.signal.addEventListener('abort', () => cache.forEach((a) => a.pause()));
  root.querySelectorAll('[data-tune]').forEach((b) => {
    const a = made(b), show = () => b.setAttribute('aria-pressed', String(!a.paused));
    ['play', 'pause', 'ended'].forEach((n) => a.addEventListener(n, show));
    b.addEventListener('click', () => (a.paused ? start(a) : a.pause()));
  });
  const all = [...root.querySelectorAll('[data-sound]')];
  all.filter((e) => e.dataset.when === 'click').forEach((e) => e.addEventListener('click', () => { const a = made(e); if (a.loop && !a.paused) return a.pause(); a.currentTime = 0; start(a); }));
  const auto = all.filter((e) => e.dataset.when !== 'click');
  if (!auto.length && !pageSound) return;
  // 저절로 나는 소리는 방문자가 켰을 때만 납니다.
  let on = false;
  try { on = sessionStorage.getItem('sound') === '1'; } catch {}
  const bed = pageSound && new Audio(pageSound.src);
  if (bed) { bed.loop = pageSound.loop !== false; bed.volume = (pageSound.volume ?? 50) / 100; }
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'sound-switch';
  const set = (v) => {
    on = v;
    b.textContent = on ? '소리 끄기' : '소리 켜기';
    b.setAttribute('aria-pressed', String(on));
    try { sessionStorage.setItem('sound', on ? '1' : '0'); } catch {}
    if (bed) on ? start(bed) : bed.pause();
    if (!on) auto.forEach((e) => cache.get(e)?.pause());
  };
  b.addEventListener('click', () => set(!on));
  document.body.append(b);
  set(on);
  // 다른 페이지로 넘어가면 이 페이지의 소리는 멈춥니다.
  life.signal.addEventListener('abort', () => bed?.pause());
  const io = new IntersectionObserver((l) => l.forEach((x) => { if (on && x.isIntersecting) start(made(x.target)); else if (!x.isIntersecting) cache.get(x.target)?.pause(); }), { threshold: 0.4 });
  auto.forEach((e) => {
    if (e.dataset.when === 'hover') {
      e.addEventListener('pointerenter', () => { if (!on) return; const a = made(e); a.currentTime = 0; start(a); });
      e.addEventListener('pointerleave', () => { const a = cache.get(e); if (a?.loop) a.pause(); });
    } else io.observe(e);
  });
}
/** 단추 안의 잉크가 마우스가 들어온 자리에서 번집니다. */
function buttons(root) {
  root.querySelectorAll('.btn').forEach((b) => ['pointerenter', 'pointerleave'].forEach((n) => b.addEventListener(n, (e) => {
    const r = b.getBoundingClientRect();
    b.style.setProperty('--mx', `${e.clientX - r.left}px`);
    b.style.setProperty('--my', `${e.clientY - r.top}px`);
  })));
}
function reader(root) {
  root.querySelectorAll('[data-reader]').forEach((b) => {
    const set = (on) => {
      document.documentElement.classList.toggle('is-plain', on);
      b.setAttribute('aria-pressed', String(on));
      b.firstElementChild.textContent = on ? '원래 크기로 읽기' : '큰 글씨로 읽기';
    };
    try { set(localStorage.getItem('plain') === '1'); } catch {}
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      set(on);
      try { localStorage.setItem('plain', on ? '1' : '0'); } catch {}
    });
  });
}
/** 유튜브 첫 장면은 작은 그림부터 보여 주고, 큰 그림이 있으면 바꿉니다. */
function sharpen(root) {
  for (const src of new Set([...root.querySelectorAll('img[data-hd]')].map((i) => i.src).filter((s) => s.includes('/hqdefault.')))) {
    const big = new Image();
    big.onload = () => { if (big.naturalWidth > 640) document.querySelectorAll('img[data-hd]').forEach((i) => { if (i.src === src) i.src = big.src; }); };
    big.src = src.replace('/hqdefault.', '/maxresdefault.');
  }
}
function films(root) {
  root.querySelectorAll('[data-embed]').forEach((b) => b.addEventListener('click', () => {
    const f = player(b.dataset.embed, b.dataset.title);
    f.className = b.className;
    b.replaceWith(f);
    f.focus();
  }));
  if (still.matches) root.querySelectorAll('video[autoplay]').forEach((v) => { v.autoplay = false; v.controls = true; v.pause(); });
}
/** 편집 중에는 얼룩이 마우스에 반응하지 않습니다. */
export function mountAll(root = document) {
  settle(root); lines(root); mountDoodles(root); mountOrbits(root); sharpen(root); mountBlots(root, !document.documentElement.classList.contains('editing'));
}
let first = true;
/** 페이지를 처음 열 때와 갈아 끼울 때마다 부릅니다. */
export function start(pageSound) {
  mountAll();
  if (first) { first = false; if (!('note' in document.documentElement.dataset)) mountLeap(start); }
  document.querySelectorAll('[data-pad]').forEach(mountPad);
  mountBooks(document); mountVotes(document); mountTalk(document);
  buttons(document); anims(document); sounds(document, pageSound); reader(document); films(document);
}
