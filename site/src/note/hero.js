/** 첫 장. 캐릭터와 글자, 낙서를 마우스로 밀면 밀렸다가 천천히 돌아옵니다. */
import { buddy, draw, fit, line, bend, blob, oval, noise, LETTERS, INK } from './ink.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const DARK = '#141414', WHITE = '#ffffff', GRAY = '#c4c4c4';
/** 넓은 화면과 휴대폰에서 놓이는 자리. x, y는 가운데에서 잰 거리 */
const WIDE = [['cloud', -39, -13, 5.6, WHITE], ['sun', 36, -17, 5, DARK], ['star', -30, -22, 2.8, DARK], ['heart', 25, -5, 3.1, DARK], ['flower', -36, 9, 4, GRAY], ['note', 38.5, 3, 3.4, ''], ['fish', -25, 1, 3.6, GRAY], ['moon', 26, 13.5, 3.2, DARK], ['bolt', -42, 24, 3.3, WHITE], ['smile', 37, 20.5, 3.6, ''], ['spiral', -21.5, 19, 2.5, ''], ['drop', 21, 24, 2.2, DARK]];
const TALL = [['cloud', -30, -64, 9, WHITE], ['sun', 31, -66, 9, DARK], ['star', -36, -22, 5.6, DARK], ['heart', 37, -21, 6, DARK], ['flower', -36, 24, 7, GRAY], ['fish', 35, 27, 6.6, GRAY], ['moon', 38, 3, 5, WHITE], ['note', -39, 2, 5.6, '']];

/** 밀렸을 때 제자리에서 멀어질 수 있는 거리. 화면을 가로 100(휴대폰은 100, 세로 178)으로 본 값입니다. */
/** 제로인 아이콘 자리 */
const ICON = [-31, 20.5, 4.6], ICON_TALL = [-36, 47, 8];
const REACH = 9, REACH_TALL = 14;

/** signal: 편집 화면처럼 여러 번 다시 그릴 때 앞의 것을 걷어 냅니다. */
export function hero(stage, me, signal) {
  const kinds = stage.dataset.kinds?.split(' '), word = [...(stage.dataset.word || 'ZEROIN').toUpperCase()].slice(0, 14), calmInk = calm.matches || 'still' in document.body.dataset, c = stage.querySelector('canvas');
  // 제로인 아이콘은 그림 그대로 낙서들 사이에 놓습니다. force는 낙서와 글자가 밀리는 정도입니다.
  const force = Math.max(0, Number(stage.dataset.push ?? 100) / 100), icon = stage.dataset.icon ? new Image() : null;
  if (icon) { icon.onload = () => paint(); icon.src = stage.dataset.icon; }
  let W = 0, H = 0, ky = 1, u = 1, R = 100, tall = false, on = false, raf = 0, last = 0, t = 0, px = -999, py = -999, seenX = 0, seenY = 0, mood = 'calm', until = 0, blink = 0, nextBlink = 2, jump = 0, jv = 0, squash = 0, phase = 0, hover = false;
  const guy = { hx: 0, hy: 0, x: 0, y: 0, vx: 0, vy: 0, fx: 0, fy: 0, lean: 0, lv: 0, face: [0, 0], hand: [{ x: 0, y: 0, vx: 0, vy: 0 }, { x: 0, y: 0, vx: 0, vy: 0 }] };
  let bits = [], held = false;
  function lay() {
    W = stage.clientWidth; H = stage.clientHeight; if (!W || !H) return; tall = W < H * 0.9;
    u = tall ? Math.min(W / 100, H / 178) : Math.min(W / 100, H / 58);
    ky = tall ? Math.min(1.32, H / u / 178) : 1; R = tall ? u * Math.min(27, 23 * ky) : u * 9.3; guy.hx = W / 2; guy.hy = H / 2 + (tall ? 2 : 1.1) * u;
    const old = bits, name = word, mid = (name.length - 1) / 2, k0 = Math.min(1, (tall ? 6 : 10) / name.length), s = (tall ? 7.4 : 4.1) * k0, gap = (tall ? 14.6 : 8) * k0;
    bits = [
      ...name.map((k, i) => ({ letter: k, hx: W / 2 + (i - mid) * gap * u, hy: H / 2 + ((tall ? -47 * ky : -17.6) + [0.5, -0.5, 0.2, -0.6, 0.1, -0.7][i % 6] - (i - mid) * 0.28) * u, s: s * u, r: [-0.07, 0.03, -0.04, 0.05, 0.02, 0.07][i % 6], no: i })).filter((b) => b.letter.trim()),
      ...(tall ? TALL : WIDE).filter(([k]) => !kinds || kinds.includes(k)).map(([k, x, y, z, fill], i) => ({ k, fill, hx: W / 2 + x * u * (tall ? 1 : Math.min(1.25, W / u / 100)), hy: H / 2 + y * u * ky, s: z * u, r: noise(i * 3.1, 8) * 0.24, no: i + 3 })),
      ...(icon ? [tall ? ICON_TALL : ICON].map(([x, y, z]) => ({ icon, hx: W / 2 + x * u * (tall ? 1 : Math.min(1.25, W / u / 100)), hy: H / 2 + y * u * ky, s: z * u, r: -0.06, no: 21 })) : []),
    ].map((b, i) => ({ x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, ...b, ...(old[i] ? { x: old[i].x, y: old[i].y } : {}) }));
    paint();
  }
  /** 마우스가 지나간 만큼 닿은 것을 밉니다. */
  function push(x, y, dx, dy) {
    const near = (cx, cy, r) => { const ox = cx - x, oy = cy - y, d = Math.hypot(ox, oy); return d < r ? [ox / (d || 1), oy / (d || 1), 1 - d / r] : null; }, speed = Math.min(46, Math.hypot(dx, dy)), k = Math.hypot(dx, dy) > 46 ? 46 / Math.hypot(dx, dy) : 1;
    const g = near(guy.hx + guy.x, guy.hy + guy.y + R * 0.1, R * 1.16);
    if (g) {
      // 멀리 밀려날수록 버팁니다.
      const far = Math.hypot(guy.x, guy.y) / (tall ? W * 0.26 : R * 2.3), hold = Math.max(0, 1 - far) ** 0.8;
      guy.vx += (dx * k * 5.6 + g[0] * speed * 2.6) * hold; guy.vy += (dy * k * 4 + g[1] * speed * 1.8) * hold; guy.lv += dx * k * 0.03;
      if (speed > 5) { mood = 'ouch'; until = t + 0.55; }
    }
    for (const b of bits) { const q = near(b.hx + b.x, b.hy + b.y, b.s * 1.35); if (q && force) { b.vx += (dx * k * 4 + q[0] * speed * 3) * force; b.vy += (dy * k * 4 + q[1] * speed * 3) * force; b.va += (dx * q[1] - dy * q[0]) * k * -0.05 * Math.min(1.5, force); rein(b); } }
  }
  /** 정해 둔 거리보다 멀리 가지 않게, 바깥으로 가는 빠르기를 남은 거리에 맞춥니다. */
  function rein(b) {
    const far = (tall ? REACH_TALL : REACH) * u * force, d = Math.hypot(b.x, b.y), v = Math.hypot(b.vx, b.vy), top = far * 3.7; if (v > top) { b.vx *= top / v; b.vy *= top / v; }
    if (d < 1) return; const nx = b.x / d, ny = b.y / d, away = b.vx * nx + b.vy * ny, most = Math.max(0, far - d) * 3.7; if (away > most) { b.vx -= (away - most) * nx; b.vy -= (away - most) * ny; }
  }
  /** 화면 밖으로 나가지 않게 가장자리에서 멈춥니다. */
  function wall(b) {
    for (const [p, v, home, end] of [['x', 'vx', b.hx, W], ['y', 'vy', b.hy, H]]) { const lo = Math.min(0, b.s * 0.9 - home), hi = Math.max(0, end - b.s * 0.9 - home); if (b[p] < lo) { b[p] = lo; b[v] *= -0.25; } else if (b[p] > hi) { b[p] = hi; b[v] *= -0.25; } }
  }
  function step(dt) {
    t += dt;
    const pull = (o, k, d) => { o.vx += (-k * o.x - d * o.vx) * dt; o.vy += (-k * o.y - d * o.vy) * dt; o.x += o.vx * dt; o.y += o.vy * dt; };
    const ox = guy.x; pull(guy, 2.1, 3.1);
    // 몸이 먼저 밀리고 발이 종종걸음으로 따라옵니다.
    const lag = 1 - Math.exp(-dt * 5.2); guy.fx += (guy.x - guy.fx) * lag; guy.fy += (guy.y - guy.fy) * lag; phase += (Math.abs(guy.x - ox) + Math.abs(guy.vy * dt)) / (R * 0.2);
    guy.lv += ((-(guy.x - guy.fx) / R) * -0.5 - guy.lean) * 60 * dt - guy.lv * 7 * dt; guy.lean += guy.lv * dt;
    jv += (-jump * 0 - 2600 * (R / 100)) * dt; jump += jv * dt; if (jump <= 0) { if (jv < -500) squash = 0.2; jump = 0; jv = 0; } squash *= Math.exp(-dt * 9);
    const move = Math.hypot(guy.vx, guy.vy), wave = hover && mood !== 'ouch';
    [[-1.38, 0.68], [1.5, 0.62]].forEach(([a, b], i) => {
      const h = guy.hand[i], dir = i ? 1 : -1; let tx = 0, ty = Math.sin(t * 1.7 + i) * 0.03;
      if (mood === 'ouch' || jump > 1) { tx = dir * 0.06; ty = -1.35 + Math.sin(t * 26 + i * 2) * 0.09; } else if (wave && i) { tx = 0.02 + Math.sin(t * 9) * 0.16; ty = -1.4; } else if (move > 20) ty = -0.12 + Math.sin(phase + i * 3) * 0.14;
      h.vx += ((tx - h.x) * 190 - h.vx * 17) * dt - (guy.vx / R) * dt * 5; h.vy += ((ty - h.y) * 190 - h.vy * 17) * dt; h.x += h.vx * dt; h.y += h.vy * dt;
    });
    const fx = px < -900 ? Math.sin(t * 0.5) * 0.05 : Math.max(-1, Math.min(1, (px - guy.hx - guy.x) / (R * 4))) * 0.13, fy = px < -900 ? 0 : Math.max(-1, Math.min(1, (py - guy.hy - guy.y) / (R * 4))) * 0.12;
    guy.face[0] += (fx - guy.face[0]) * Math.min(1, dt * 9); guy.face[1] += (fy - guy.face[1]) * Math.min(1, dt * 9);
    if (t > until) mood = hover || jump > 1 ? 'glad' : 'calm';
    if (t > nextBlink) { blink = 1; nextBlink = t + 2 + (noise(t, 2) + 1) * 2.2; } blink = Math.max(0, blink - dt * 6.5);
    for (const b of bits) {
      pull(b, 1.9, 2.5); b.va += (-5 * b.a - 2.4 * b.va) * dt; b.a += b.va * dt;
      // 밀려난 캐릭터가 낙서와 부딪히면 낙서도 밀립니다.
      const dx = b.hx + b.x - guy.hx - guy.x, dy = b.hy + b.y - guy.hy - guy.y, d = Math.hypot(dx, dy), r = R * 1.12 + b.s * 0.7; if (d < r) { const f = (r - d) * 34 * dt; b.vx += (dx / d) * f; b.vy += (dy / d) * f; }
      wall(b);
    }
  }
  function paint() {
    if (!W) return;
    const x = fit(c, W, H), s = calmInk ? 1 : 1 + (Math.floor(t * 7) % 4) * 11;
    for (const b of bits) if (b.icon) stamp(x, b, s); else if (!b.letter) draw(x, b.k, b.hx + b.x + (calm.matches ? 0 : Math.sin(t * 0.6 + b.no * 2) * b.s * 0.07), b.hy + b.y + (calm.matches ? 0 : Math.cos(t * 0.74 + b.no) * b.s * 0.1), b.s, b.r + b.a, b.fill, s + b.no, 0.15, b.no);
    for (const b of bits) if (b.letter) { const co = Math.cos(b.r + b.a), si = Math.sin(b.r + b.a);
      // 손으로 그려 둔 글자가 없으면 제목 글꼴로 씁니다.
      if (!LETTERS[b.letter]) { x.save(); x.translate(b.hx + b.x, b.hy + b.y); x.rotate(b.r + b.a); x.font = `400 ${b.s * 2.5}px ${getComputedStyle(document.documentElement).getPropertyValue('--loud')}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = INK; x.fillText(b.letter, 0, 0); x.restore(); continue; }
      for (const l of LETTERS[b.letter]) line(x, (b.letter === 'O' ? l : bow(l)).map(([p, q]) => [b.hx + b.x + (p * co - q * si) * b.s, b.hy + b.y + (p * si + q * co) * b.s]), b.s * 0.31, s + b.no * 2); }
    const gx = guy.hx + guy.x, gy = guy.hy + guy.y, floor = guy.hy + guy.fy + R * 1.72, lift = (i) => Math.max(0, Math.sin(phase * 1.2 + i * Math.PI)) * Math.min(0.2, Math.hypot(guy.vx, guy.vy) / 900);
    // 발밑의 그림자
    const wide = R * (0.98 - Math.min(0.4, jump / R / 4)); for (let i = 0; i < 9; i++) { const a = guy.hx + guy.fx - wide + (i / 8) * wide * 2, e = Math.sin((i / 8) * Math.PI) * R * 0.13; line(x, [[a - R * 0.1, floor + e * 0.4], [a + R * 0.12, floor - e * 0.6 + R * 0.02]], R * 0.036, s + i); }
    const foot = (a, i) => [a + (guy.fx - guy.x) / R, (floor - gy + jump * 0.86) / R - 0.03 - lift(i) - (i ? 0.05 : 0)];
    buddy(x, gx, gy - jump, R, s, { lean: guy.lean, sx: 1 + squash, sy: 1 - squash * 0.9, face: guy.face, mood, blink, hands: [[-1.38 + guy.hand[0].x, 0.68 + guy.hand[0].y], [1.5 + guy.hand[1].x, 0.62 + guy.hand[1].y]], feet: [foot(-0.58, 0), foot(0.7, 1)] });
    me.style.transform = `translate(${(gx - R * 1.05).toFixed(1)}px,${(gy - jump - R).toFixed(1)}px)`; me.style.width = `${R * 2.1}px`; me.style.height = `${R * 2.6}px`;
  }
  /** 다른 낙서처럼 조금씩 떨리게 찍습니다. */
  function stamp(x, b, s) { if (!icon.naturalWidth) return; const h = b.s * 2, w = h * icon.naturalWidth / icon.naturalHeight, n = calm.matches ? 0 : 1; x.save(); x.translate(b.hx + b.x + n * Math.sin(t * 0.6 + b.no * 2) * b.s * 0.07, b.hy + b.y + n * Math.cos(t * 0.74 + b.no) * b.s * 0.1); x.rotate(b.r + b.a + noise(s, 3) * 0.012); x.drawImage(icon, -w / 2, -h / 2, w, h); x.restore(); }
  const bow = (l) => (l.length === 3 ? bend(l[0], l[1], l[2], 8) : l);
  function loop(now) { raf = requestAnimationFrame(loop); const d = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; for (let i = 0; i < 2; i++) step(d / 2); paint(); }
  addEventListener('pointermove', (e) => {
    if (!on || (e.pointerType !== 'mouse' && !held)) return;
    const b = c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; if (px > -900 && !calm.matches) push(x, y, x - seenX, y - seenY); px = seenX = x; py = seenY = y;
  }, { passive: true, signal });
  addEventListener('pointerdown', (e) => { held = e.target === me; const b = c.getBoundingClientRect(); px = seenX = e.clientX - b.left; py = seenY = e.clientY - b.top; }, { passive: true, signal });
  addEventListener('pointerup', (e) => { held = false; if (e.pointerType !== 'mouse') px = py = -999; }, { passive: true, signal });
  document.documentElement.addEventListener('pointerleave', () => { px = py = -999; }, { signal });
  me.addEventListener('pointerenter', (e) => { hover = e.pointerType === 'mouse'; }); me.addEventListener('pointerleave', () => { hover = false; });
  me.addEventListener('focus', () => { hover = me.matches(':focus-visible'); }); me.addEventListener('blur', () => { hover = false; });
  const eye = new ResizeObserver(lay); eye.observe(stage); signal?.addEventListener('abort', () => { eye.disconnect(); cancelAnimationFrame(raf); });
  document.fonts?.ready.then(paint);
  return {
    play(v) { on = v; cancelAnimationFrame(raf); if (v && !calm.matches) { last = performance.now(); raf = requestAnimationFrame(loop); } else paint(); },
    hop() { if (!calm.matches) { jv = 980 * Math.sqrt(R / 100); mood = 'glad'; until = t + 0.9; squash = -0.12; } },
    get bits() { return bits.map((b) => ({ k: b.icon ? 'icon' : b.letter || b.k, x: b.x, y: b.y, px: b.hx + b.x, py: b.hy + b.y, s: b.s })); },
    get at() { return { x: guy.x, y: guy.y, R, cx: guy.hx + guy.x, cy: guy.hy + guy.y }; },
  };
}

/** 조작을 알려 주는 작은 그림 */
export function mini(c, kind, t, s) {
  const w = c.clientWidth, h = c.clientHeight; if (!w) return; const x = fit(c, w, h), k = h / 100, m = (Math.sin(t * 2.6) + 1) / 2, thin = 0.17;
  if (kind === 'push') { buddy(x, (74 + m * 16) * k, 46 * k, 21 * k, s, { w: thin, lean: 0.1 + m * 0.24, mood: m > 0.35 ? 'ouch' : 'calm', hands: [[-1.2, -0.5 - m * 0.5], [1.45, -0.6 - m * 0.5]], feet: [[-0.5, 1.72], [0.6, 1.7]] }); arrow(x, (22 + m * 16) * k, 38 * k, 25 * k, s); for (let i = 0; i < 3; i++) line(x, [[(4 + i * 2 + m * 14) * k, (34 + i * 11) * k], [(13 + i + m * 14) * k, (34 + i * 11) * k]], 2.2 * k, s + i); }
  if (kind === 'tap') { const d = Math.max(0, Math.sin(t * 3.4)); buddy(x, 60 * k, (48 + d * 3) * k, 23 * k, s, { w: thin, sy: 1 - d * 0.13, sx: 1 + d * 0.08, mood: d > 0.3 ? 'glad' : 'calm', hands: d > 0.3 ? [[-1.4, -0.5], [1.5, -0.6]] : null, feet: [[-0.5, 1.66 - d * 0.12], [0.6, 1.64 - d * 0.12]] }); arrow(x, (72 + (1 - d) * 9) * k, (36 + (1 - d) * 10) * k, 25 * k, s); if (d > 0.5) for (const a of [-2.3, -1.6, -0.9]) line(x, [[(68 + Math.cos(a) * 34) * k, (44 + Math.sin(a) * 34) * k], [(68 + Math.cos(a) * 43) * k, (44 + Math.sin(a) * 43) * k]], 2.6 * k, s); }
  if (kind === 'turn') { const up = c.dataset.axis !== 'x', q = m; line(x, [[30, 14], [92, 12], [94, 88], [28, 90]].map(([a, b]) => [a * k, b * k]), 3.8 * k, s, { close: true });
    if (up) { const y = 82 - q * 40; blob(x, [[29, y], [94, y - 2], [96, y - 20 - q * 16], [31, y - 16 - q * 18]].map(([a, b]) => [a * k, b * k]), WHITE, s, 0.5); line(x, [[29, y], [94, y - 2], [96, y - 20 - q * 16], [31, y - 16 - q * 18]].map(([a, b]) => [a * k, b * k]), 3.6 * k, s + 1, { close: true }); line(x, bend([110, 84 - 0], [118, 56], [108, 30]).map(([a, b]) => [a * k, b * k]), 3 * k, s); line(x, [[100, 38], [107, 28], [116, 36]].map(([a, b]) => [a * k, b * k]), 3 * k, s); for (let i = 0; i < 4; i++) line(x, [[(40 + i * 14) * k, 6 * k], [(40 + i * 14) * k, 19 * k]], 3 * k, s + i); }
    else { const a = 88 - q * 34; blob(x, [[a, 13], [a - 18 - q * 14, 17], [a - 16 - q * 16, 92], [a, 89]].map(([p, b]) => [p * k, b * k]), WHITE, s, 0.5); line(x, [[a, 13], [a - 18 - q * 14, 17], [a - 16 - q * 16, 92], [a, 89]].map(([p, b]) => [p * k, b * k]), 3.6 * k, s + 1, { close: true }); line(x, bend([110, 60], [116, 50], [110, 40]).map(([p, b]) => [p * k, b * k]), 0.1 * k, s); for (let i = 0; i < 4; i++) line(x, [[22 * k, (26 + i * 17) * k], [35 * k, (26 + i * 17) * k]], 3 * k, s + i); } }
}
function arrow(x, a, b, z, s) { const p = [[0, 0], [0.05, 0.98], [0.28, 0.74], [0.46, 1.14], [0.64, 1.05], [0.46, 0.67], [0.76, 0.62]].map(([m, n]) => [a + m * z, b + n * z]); blob(x, p, WHITE, s, 0.4); line(x, p, z * 0.13, s, { close: true }); }
