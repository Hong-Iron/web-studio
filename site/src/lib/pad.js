import { dots, stamp } from './crayon.js';

/** 낙서판. 방문자가 그림을 그릴 수 있습니다. 저장되지 않습니다. */
export function mountPad(root) {
  const canvas = root.querySelector('canvas.paper'), ctx = canvas.getContext('2d');
  const sticks = [...root.querySelectorAll('[data-color]')];
  const wipe = root.querySelector('[data-wipe]'), hint = root.querySelector('.hint');
  const fine = matchMedia('(pointer: fine)').matches;
  let color = '', last = null, seed = 1;

  const pick = (b) => {
    sticks.forEach((s) => s.setAttribute('aria-pressed', String(s === b)));
    color = b ? getComputedStyle(b).getPropertyValue('--c').trim() : '';
    canvas.classList.toggle('ready', !!b);
    ctx.fillStyle = color;
  };
  const size = () => {
    const r = canvas.getBoundingClientRect(), q = Math.min(devicePixelRatio || 1, 2);
    const keep = document.createElement('canvas');
    keep.width = canvas.width; keep.height = canvas.height;
    if (canvas.width && canvas.height) keep.getContext('2d').drawImage(canvas, 0, 0);
    canvas.width = Math.round(r.width * q); canvas.height = Math.round(r.height * q);
    if (keep.width && keep.height) ctx.drawImage(keep, 0, 0);
    ctx.scale(q, q);
    ctx.fillStyle = color;
  };
  const at = (e) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  sticks.forEach((b) => b.addEventListener('click', () => pick(!fine && b.getAttribute('aria-pressed') === 'true' ? null : b)));
  wipe.addEventListener('click', () => {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.restore();
    wipe.disabled = true;
    hint.hidden = false;
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (!color || e.button) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    last = at(e);
    stamp(ctx, dots([last, [last[0] + 3, last[1] + 1]], 5, seed++, 0, 'marker'));
    wipe.disabled = false;
    hint.hidden = true;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!last) return;
    for (const m of e.getCoalescedEvents?.() ?? [e]) {
      const p = at(m);
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 3) continue;
      stamp(ctx, dots([last, p], 5, seed++, 0, 'marker'));
      last = p;
    }
  });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => (last = null));
  new ResizeObserver(size).observe(canvas);
  size();
  pick(fine ? sticks[0] : null);
}
