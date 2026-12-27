/** 사이트 폴더 읽고 쓰기. 화면 쪽에서는 정해진 이름 규칙을 통과한 파일만 건드릴 수 있습니다. */
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const shipped = require('./shipped.json');

const OWN = ['src/data', 'src/content', 'src/assets/uploads', 'public/uploads'];
const SKIP = new Set(['node_modules', 'dist', '.astro', '.DS_Store', '.git', '.trash']);
const COLLECTIONS = ['portfolio', 'sketchbook', 'comics', 'writing'];
const NAME = /^[a-z0-9][a-z0-9-]{0,80}$/;

module.exports = function store(root, template) {
  const at = (...p) => path.join(root, ...p);
  const isOwn = (rel) => OWN.some((o) => rel === o || rel.startsWith(`${o}/`));

  async function files(base, rel = '') {
    const out = [];
    for (const e of await fsp.readdir(path.join(base, rel), { withFileTypes: true })) {
      if (SKIP.has(e.name)) continue;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) out.push(...(await files(base, r)));
      else if (e.isFile()) out.push(r);
    }
    return out;
  }
  const put = async (rel, data) => {
    const f = at(rel);
    await fsp.mkdir(path.dirname(f), { recursive: true });
    await fsp.writeFile(`${f}.tmp`, data);
    await fsp.rename(`${f}.tmp`, f);
  };
  /** 한 번도 고치지 않은 견본이면 새 버전의 견본으로 바꿉니다. 페이지나 공통 설정을 하나라도 고쳤으면 아무것도 건드리지 않습니다. */
  async function renew() {
    const read = (rel) => fsp.readFile(at(rel), 'utf8').catch(() => null), print = (t) => createHash('sha256').update(t.replace(/\r\n/g, '\n')).digest('hex').slice(0, 24);
    const same = async (rel) => { const t = await read(rel); return t !== null && !!shipped[rel]?.includes(print(t)); };
    const all = await files(template), pages = all.filter((f) => /^src\/data\/.*\.json$/.test(f)), mine = (await list('src/data/pages', /\.json$/)).map((f) => `src/data/pages/${f}`);
    if (mine.some((f) => !pages.includes(f))) return;
    for (const f of pages) if (!(await same(f))) return;
    const items = [];
    for (const f of all.filter((x) => /^src\/content\/.*\.json$/.test(x))) if (await same(f)) items.push(f);
    const next = await Promise.all([...items, ...pages].map(async (f) => [f, await fsp.readFile(path.join(template, f), 'utf8')])), text = next.map((x) => x[1]).join();
    for (const f of all.filter((x) => /^(src\/assets|public)\/uploads\//.test(x))) if (!fs.existsSync(at(f)) && text.includes(path.basename(f))) await put(f, await fsp.readFile(path.join(template, f)));
    for (const [f, t] of next) await put(f, t);
  }
  /** 처음이면 견본을 통째로 복사하고, 다음부터는 엔진 파일만 새 버전으로 바꿉니다. */
  async function init() {
    const fresh = !fs.existsSync(at('.zeroin-site'));
    for (const rel of await files(template)) {
      if (!fresh && isOwn(rel)) continue;
      const src = await fsp.readFile(path.join(template, rel));
      const old = await fsp.readFile(at(rel)).catch(() => null);
      if (!old || !old.equals(src)) await put(rel, src);
    }
    for (const o of OWN) await fsp.mkdir(at(o), { recursive: true });
    if (!fresh) await renew();
    return fresh;
  }
  const json = async (rel) => JSON.parse(await fsp.readFile(at(rel), 'utf8'));
  const list = async (rel, re) => (await fsp.readdir(at(rel)).catch(() => [])).filter((f) => re.test(f)).sort();

  function keyPath(key) {
    if (key === 'common') return 'src/data/common.json';
    const [kind, a, b] = String(key).split('/');
    if (kind === 'page' && NAME.test(a) && !b) return `src/data/pages/${a}.json`;
    if (kind === 'item' && COLLECTIONS.includes(a) && NAME.test(b || '')) return `src/content/${a}/${b}.json`;
    throw new Error('알 수 없는 문서입니다.');
  }
  async function load() {
    const docs = { common: await json('src/data/common.json') };
    for (const f of await list('src/data/pages', /\.json$/)) docs[`page/${f.slice(0, -5)}`] = await json(`src/data/pages/${f}`);
    for (const c of COLLECTIONS) for (const f of await list(`src/content/${c}`, /\.json$/)) docs[`item/${c}/${f.slice(0, -5)}`] = await json(`src/content/${c}/${f}`);
    return { docs, images: await list('src/assets/uploads', /\.(webp|png|jpe?g|gif|avif|svg)$/i), media: await list('public/uploads', /\.(mp4|webm|mov|mp3|m4a|ogg|wav|woff2?|ttf|otf)$/i), root };
  }
  const save = (key, data) => {
    if (!data || typeof data !== 'object') throw new Error('저장할 내용이 없습니다.');
    return put(keyPath(key), `${JSON.stringify(data, null, 2)}\n`);
  };
  /** 지운 것은 .trash 폴더로 옮겨 둡니다. */
  async function trash(rel) {
    await fsp.mkdir(at('.trash'), { recursive: true });
    await fsp.rename(at(rel), at('.trash', `${Date.now()}-${path.basename(rel)}`));
  }
  const remove = (key) => { if (key === 'common' || ['page/home', 'page/404'].includes(key)) throw new Error('이 페이지는 지울 수 없습니다.'); return trash(keyPath(key)); };
  const KINDS = { image: ['src/assets/uploads', /^(webp|png|jpg|jpeg|gif|avif|svg)$/], media: ['public/uploads', /^(mp4|webm|mov|mp3|m4a|ogg|wav|woff2|woff|ttf|otf)$/] };
  async function add(kind, name, bytes) {
    const [dir, ok] = KINDS[kind] || [];
    const ext = path.extname(name).slice(1).toLowerCase();
    if (!dir || !ok.test(ext)) throw new Error(`이 형식은 쓸 수 없습니다: .${ext}`);
    if (bytes.byteLength > 95 * 1024 * 1024) throw new Error('95MB보다 큰 파일은 올릴 수 없습니다. 영상은 유튜브에 올리고 주소를 넣어 주세요.');
    const base = path.basename(name, path.extname(name)).normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 50) || 'file';
    let file = `${base}.${ext}`;
    for (let i = 2; fs.existsSync(at(dir, file)); i++) file = `${base}-${i}.${ext}`;
    await put(`${dir}/${file}`, Buffer.from(bytes));
    return file;
  }
  async function drop(kind, file) {
    const [dir] = KINDS[kind] || [];
    if (!dir || path.basename(file) !== file) throw new Error('알 수 없는 파일입니다.');
    await trash(`${dir}/${file}`);
  }
  return { root, at, init, load, save, remove, add, drop, put, files: () => files(root), isOwn, OWN };
};
