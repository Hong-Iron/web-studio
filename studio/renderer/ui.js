/** 작은 도구: 요소 만들기, 알림, 창, 파일 넣기 */
export const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else if (k in e && !['list', 'type', 'form'].includes(k) && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false));
  return e;
};
let timer;
export function toast(text, ms = 4500) {
  const t = document.getElementById('toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (t.hidden = true), ms);
}
/** 창을 열고, 닫힐 때의 값을 돌려줍니다. */
let current = null;
export function dialog(build) {
  const d = document.getElementById('dialog');
  current?.finish();
  return new Promise((done) => {
    const me = { finish(v) { if (current !== me) return; current = null; if (d.open) d.close(); d.replaceChildren(); done(v); } };
    current = me;
    // Esc로 닫을 때. 창을 바로 이어서 열면 앞 창의 닫힘 소식이 늦게 오므로 열려 있으면 무시합니다.
    d.onclose = () => { if (!d.open) current?.finish(); };
    d.replaceChildren(build((v) => me.finish(v)));
    d.showModal();
  });
}
export const confirmBox = (title, text, yes, bad = false) => dialog((close) => h('div', { class: 'body' }, h('h1', {}, title), h('p', {}, text), h('div', { class: 'end' }, h('button', { onclick: () => close(false) }, '그만두기'), h('button', { class: bad ? 'bad' : 'main', onclick: () => close(true) }, yes))));

/** 큰 그림은 2400px로 줄여서 넣습니다. 움직이는 GIF와 SVG는 그대로 둡니다. */
export async function shrink(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (['gif', 'svg'].includes(ext)) return { name: file.name, bytes: await file.arrayBuffer() };
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new Error(`${file.name}: 열 수 없는 그림입니다. JPG나 PNG로 저장해서 다시 넣어 주세요.`); }
  const big = Math.max(bmp.width, bmp.height), k = Math.min(1, 2400 / big);
  if (k === 1 && file.size < 1.5e6 && ['webp', 'png', 'jpg', 'jpeg', 'avif'].includes(ext)) return { name: file.name, bytes: await file.arrayBuffer() };
  const c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const out = await c.convertToBlob({ type: 'image/webp', quality: 0.9 });
  return { name: file.name.replace(/\.[^.]+$/, '.webp'), bytes: await out.arrayBuffer() };
}
export function chooseFiles(accept, multiple = true) {
  return new Promise((done) => {
    const i = h('input', { type: 'file', accept, multiple });
    i.addEventListener('change', () => done([...i.files]));
    i.addEventListener('cancel', () => done([]));
    i.click();
  });
}
export function dropZone(text, accept, take, multiple = true) {
  const z = h('button', { type: 'button', class: 'drop', onclick: async () => { const f = await chooseFiles(accept, multiple); if (f.length) take(f); } }, text);
  z.addEventListener('dragover', (e) => { e.preventDefault(); z.classList.add('over'); });
  z.addEventListener('dragleave', () => z.classList.remove('over'));
  z.addEventListener('drop', (e) => { e.preventDefault(); z.classList.remove('over'); if (e.dataTransfer.files.length) take([...e.dataTransfer.files]); });
  return z;
}
