/**
 * 공책 소리. 넘길 때와 작품을 펼칠 때 종이 소리가 납니다.
 * 소리 파일을 따로 정하지 않으면 여기서 종이 스치는 소리를 만들어 씁니다.
 * 브라우저는 방문자가 한 번이라도 누르거나 자판을 치기 전에는 소리를 내주지 않습니다. 휠만 굴렸을 때는 조용합니다.
 */
const KEY = 'note-sound';

/** 종이 소리의 파형. kind는 turn(한 장 넘기기)과 open(펼치기)입니다. */
export function paper(rate, kind = 'turn') {
  const long = kind === 'open', secs = long ? 0.78 : 0.6, n = Math.floor(rate * secs), out = new Float32Array(n);
  let seed = long ? 7 : 3; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
  const bell = (t, a, w) => Math.exp(-(((t - a) / w) ** 2)), land = long ? 0.6 : 0.45;
  // 손끝이 종이를 집는 짧은 소리, 휘어 넘어가는 소리, 내려앉는 소리의 세기
  const air = (t) => (long ? 0.34 : 0.4) * bell(t, 0.05, 0.03) + (t < land ? 1 : 0.7) * bell(t, long ? 0.34 : 0.25, long ? 0.15 : 0.11) + 0.5 * bell(t, land, 0.035);
  const pitch = (t) => 1100 + 2700 * bell(t, long ? 0.38 : 0.28, 0.16) + (t < 0.1 ? 1400 : 0);
  let lo = 0, band = 0, body = 0, body2 = 0, grit = 0, high = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate, a = air(t), w = rnd();
    // 가운데 높이의 바람 소리
    const f = 2 * Math.sin((Math.PI * Math.min(pitch(t), rate / 7)) / rate); lo += f * band; const hi = w - lo - 0.95 * band; band += f * hi;
    // 섬유가 하나씩 튀는 바스락거림
    if ((rnd() + 1) / 2 < (a * 850) / rate) grit += rnd() * (0.6 + 0.4 * rnd()); grit *= Math.exp(-1 / (rate * 0.0011)); high += (grit - high) * 0.72;
    // 종이가 닿을 때의 낮은 울림
    const hit = t < land ? 0 : Math.exp(-(t - land) / (long ? 0.05 : 0.032)) * Math.min(1, (t - land) / 0.003); body += (w * hit - body) * Math.min(1, (2 * Math.PI * (long ? 230 : 330)) / rate); body2 += (body - body2) * 0.09;
    out[i] = band * a * 0.34 + (grit - high * 0.55) * 0.62 + body2 * (long ? 5.2 : 3.4);
  }
  let top = 0; for (const v of out) top = Math.max(top, Math.abs(v)); const fade = rate * 0.02;
  for (let i = 0; i < n; i++) out[i] *= (0.8 / (top || 1)) * Math.min(1, (n - i) / fade, i / (rate * 0.002));
  return out;
}

/** set은 { v: 소리 크기, turn, open: 소리 파일 주소 } */
export function voice(set, button) {
  if (!set || !window.AudioContext) { button?.remove(); return { play() {} }; }
  let on = true, ctx = null, gain = null, last = null; const made = {};
  try { on = localStorage.getItem(KEY) !== '0'; } catch {}
  const own = async (kind) => { const r = await fetch(set[kind]); if (!r.ok) throw 0; return ctx.decodeAudioData(await r.arrayBuffer()); };
  const synth = (kind) => { const d = paper(ctx.sampleRate, kind), b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.copyToChannel(d, 0); return b; };
  function wake() {
    if (!on) return;
    if (!ctx) {
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      ctx = new AudioContext(); gain = ctx.createGain(); gain.gain.value = (Math.min(100, Math.max(0, set.v)) / 100) ** 1.6; gain.connect(ctx.destination);
      for (const kind of ['turn', 'open']) made[kind] = set[kind] ? own(kind).catch(() => synth(kind)) : Promise.resolve(synth(kind));
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  for (const n of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, wake, { capture: true, passive: true });
  async function play(kind) {
    if (!on || document.hidden) return; wake(); if (!ctx) return;
    const asked = performance.now(), b = await made[kind]; if (ctx.state !== 'running') await ctx.resume().catch(() => {});
    // 늦게 준비되면 화면과 어긋나므로 내지 않습니다.
    if (!on || ctx.state !== 'running' || performance.now() - asked > 300) return;
    const s = ctx.createBufferSource(), fade = ctx.createGain(); s.buffer = b; if (!set[kind]) s.playbackRate.value = 0.94 + Math.random() * 0.12; s.connect(fade).connect(gain); s.start();
    if (last) last.gain.setTargetAtTime(0, ctx.currentTime, 0.03); last = fade; api.count++;
  }
  const show = () => { button.setAttribute('aria-pressed', String(on)); button.title = on ? '소리 끄기' : '소리 켜기'; };
  button.hidden = false; show();
  button.addEventListener('click', () => { on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {} show(); if (on) play('turn'); else if (last) last.gain.setTargetAtTime(0, ctx.currentTime, 0.02); });
  const api = { play, count: 0, get state() { return ctx?.state; } };
  return api;
}
