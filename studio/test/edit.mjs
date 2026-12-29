/** 편집 기능 시험: node test/edit.mjs */
import fs from 'node:fs'; import path from 'node:path';
import { open } from './app.mjs';
let bad = 0;
const ok = (n, v, x = '') => { console.log(v ? 'PASS' : 'FAIL', n, v ? '' : x); if (!v) bad++; };
const { app, page, errors, site, frame } = await open();
const read = async (f) => { await page.waitForFunction(() => document.getElementById('saved').textContent === '저장됨'); await page.waitForTimeout(650); return JSON.parse(fs.readFileSync(path.join(site, f), 'utf8')); };
const home = () => read('src/data/pages/home.json');
const all = (l, o = []) => { for (const b of l) { o.push(b); if (b.children) all(b.children, o); } return o; };
const css = (id, k) => frame.evaluate(([i, p]) => getComputedStyle(document.getElementById(`b-${i}`))[p], [id, k]);
const section = async (n) => { const d = page.locator('#inspector details', { has: page.locator('summary', { hasText: new RegExp(`^${n}$`) }) }); if (await d.getAttribute('open') === null) await d.locator('summary').click(); return d; };
const num = async (sec, label, v) => { const d = await section(sec); const i = d.locator('.f', { hasText: label }).first().locator('input[type=number]'); await i.fill(String(v)); await i.blur(); };
const sel = async (sec, label, v) => { const d = await section(sec); await d.locator('label.f', { hasText: label }).first().locator('select').selectOption(v); };
const step = async (n, f) => { try { await f(); } catch (e) { ok(n, false, e.message.split('\n').slice(0, 4).join(' | ')); } };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const wav = (() => { const n = 8000, b = Buffer.alloc(44 + n); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); b.fill(128, 44); return b; })();
// 글자를 줄에 앉히느라 조금씩 달라지는 자리값은 빼고 견줍니다.
const bare = (t) => t.replace(/<canvas[^>]*>/g, '<canvas>').replace(/ (style|data-sit)="[^"]*"/g, '');
const h1 = frame.locator('#p-main h1').first(), id = (await h1.evaluate((e) => e.closest('.b').id)).slice(2);
await step('끌어서 옮기기', async () => {
  const s = (await home()).sections, box = page.locator('#canvas'), f = await box.boundingBox(), z = f.width / 1440;
  const doodle = all(s).find((b) => b.type === 'doodle'); await frame.evaluate(() => scrollTo(0, 0));
  const r = await frame.locator(`#b-${doodle.id}`).evaluate((e) => { const q = e.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; });
  await page.mouse.move(f.x + r.x * z, f.y + r.y * z); await page.mouse.down(); await page.mouse.move(f.x + r.x * z - 60, f.y + r.y * z + 30, { steps: 5 }); await page.mouse.up();
  const d2 = all((await home()).sections).find((b) => b.id === doodle.id); ok('낙서를 끌어서 옮기기', d2.s.x < doodle.s.x - 1 && d2.s.y > doodle.s.y, `${JSON.stringify(doodle.s)} ${JSON.stringify(d2.s)}`);
});
await step('글 바로 고치기', async () => {
  await h1.dblclick(); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.type('새 제목'); await page.keyboard.press('Escape');
  ok('글 바로 고치기', all((await home()).sections).find((b) => b.id === id).html === '새 제목');
});
await step('글자 크기', async () => { await num('글자', '글자 크기', 40); ok('글자 크기', all((await home()).sections).find((b) => b.id === id).s.size === 40 && (await frame.locator(`#b-${id}`).evaluate((e) => getComputedStyle(e.matches('h1') ? e : e.querySelector('h1')).fontSize)) === '40px'); });
await step('투명도', async () => { await num('색과 투명도', '투명도', 50); ok('투명도', (await css(id, 'opacity')) === '0.5'); });
await step('색상', async () => { await (await section('색과 투명도')).locator('button[aria-label=빨강]').first().click(); ok('색상', (await css(id, 'color')) === 'rgb(216, 51, 31)', await css(id, 'color')); });
await step('들여쓰기', async () => { const x = await frame.locator(`#b-${id}`).evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().left; }); await num('배치', '들여쓰기', 40); const y = await frame.locator(`#b-${id}`).evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().left; }); ok('들여쓰기', Math.abs(y - x - 40) < 2, `${x} ${y}`); });
await step('선 종류', async () => { for (const t of ['pen', 'pencil', 'marker', 'dash', 'dots', 'double', 'wave', 'zigzag', 'crayon']) { await sel('선', '선 종류', t); const ink = await frame.locator(`#b-${id} canvas`).first().evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; }); if (!ink) throw new Error(`${t} 선이 비어 있음`); } ok('선 종류 9가지가 모두 그려짐', true); });
await step('애니메이션', async () => { for (const t of ['fade', 'rise', 'pop', 'blur', 'wipe', 'ink', 'wiggle', 'spin', 'boil', 'shake', 'float', 'pulse', 'drop', 'left', 'right']) { await sel('애니메이션', '애니메이션', t); let n; for (let i = 0; i < 40 && n !== `a-${t}`; i++) { await page.waitForTimeout(25); n = await css(id, 'animationName'); } if (n !== `a-${t}`) throw new Error(`${t} 애니메이션 없음: ${n}`); } ok('애니메이션 14가지가 모두 재생됨', true); });
await step('소리', async () => {
  const d = await section('소리'); await d.locator('button', { hasText: '소리 파일 고르기' }).click();
  const [c] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#dialog .drop').click()]); await c.setFiles({ name: '딩동.wav', mimeType: 'audio/wav', buffer: wav });
  await page.waitForFunction(() => !document.getElementById('dialog').open);
  const b = all((await home()).sections).find((x) => x.id === id); ok('블록에 소리 넣기', b.sound?.src === 'uploads/딩동.wav' && b.sound.on === 'click' && fs.existsSync(`${site}/public/uploads/딩동.wav`), JSON.stringify(b.sound));
});
await step('되돌리기', async () => { const b = all((await home()).sections).find((x) => x.id === id); for (let i = 0; i < 3; i++) await page.click('[data-do=undo]'); const u = all((await home()).sections).find((x) => x.id === id); for (let i = 0; i < 3; i++) await page.click('[data-do=redo]'); const r = all((await home()).sections).find((x) => x.id === id); ok('되돌리기와 다시 하기', JSON.stringify(u) !== JSON.stringify(b) && JSON.stringify(r) === JSON.stringify(b)); });
await step('모든 블록 넣기', async () => {
  await page.click('[data-tab=blocks]');
  const before = all((await home()).sections).length;
  for (const k of ['h1', 'h2', 'p', 'list', 'quote', 'video', 'pad', 'button', 'works', 'menu', 'logo', 'line', 'space', 'group', 'columns', 'comments', 'section']) await page.click(`[data-add=${k}]`);
  ok('블록 17가지 넣기', all((await home()).sections).length === before + 17);
  const now = all((await home()).sections).length; await page.locator('#inspector button', { hasText: '복제' }).click(); await page.locator('#inspector button', { hasText: '삭제' }).click(); ok('복제와 삭제', all((await home()).sections).length === now);
});
await step('얼룩 놓고 꾸미기', async () => {
  await page.click('[data-tab=blocks]'); await frame.evaluate(() => scrollTo(0, 0)); await page.click('[data-add=blot]');
  const f = await page.locator('#canvas').boundingBox(), z = f.width / 1440, X = 620, Y = 430; await page.mouse.click(f.x + X * z, f.y + Y * z);
  let b = all((await home()).sections).filter((x) => x.type === 'blot').at(-1); const q = await frame.locator(`#b-${b.id}`).evaluate((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  ok('누른 자리에 얼룩 놓기', Math.hypot(q[0] - X, q[1] - Y) < 8, q.join());
  const again = async () => all((await home()).sections).find((x) => x.id === b.id), hash = () => frame.locator(`#b-${b.id} canvas`).evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, k = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) { n++; k = (k * 31 + i) | 0; } return [n, k, d[(c.width * c.height / 2 + c.width / 2) * 4]].join(); });
  const seen = new Set([await hash()]);
  for (const [k, v] of [['종류', 'wash'], ['종류', 'ring'], ['종류', 'spray'], ['종류', 'ink'], ['마우스 반응', 'pull']]) await sel('내용', k, v), seen.add(await hash());
  await num('내용', '거친 정도', 90); seen.add(await hash()); await num('내용', '튄 방울', 20); seen.add(await hash()); await page.click('[data-do=reblot]'); seen.add(await hash()); ok('얼룩 종류와 모양', seen.size >= 7, String(seen.size));
  await (await section('색과 투명도')).locator('button[aria-label=빨강]').first().click(); ok('얼룩 색', (await hash()).split(',')[2] === '216', await hash());
  await page.locator('#inspector label.check', { hasText: '눈 달기' }).click(); await page.locator('#inspector label.check', { hasText: '끌어서 옮길' }).click(); b = await again(); ok('얼룩 설정 저장', b.eyes === true && b.drag === false && b.react === 'pull' && b.rough === 90 && b.drops === 20 && b.s.color === 'var(--red)', JSON.stringify(b));
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/s-blot.png` });
});
await step('그림 넣기', async () => { await page.click('[data-add=image]'); const [c] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#dialog .drop').click()]); await c.setFiles({ name: '내 그림.png', mimeType: 'image/png', buffer: png }); await page.locator('#dialog button.main:not([disabled])').click(); ok('그림 넣기', all((await home()).sections).some((b) => b.src === '내-그림.png'), ''); });
await step('블록 순서와 칸', async () => {
  await page.click('[data-tab=pages]'); await page.click('[data-key="page/about"]');
  const at = () => read('src/data/pages/about.json'), kids = (await at()).sections[0].children.filter((b) => !b.s?.free), a = kids[1], b = kids[2], f = await page.locator('#canvas').boundingBox(), z = f.width / 1440;
  const mid = (i, dx, dy) => frame.locator(`#b-${i}`).evaluate((e, [x, y]) => { const q = e.getBoundingClientRect(); return { x: q.left + q.width * x, y: q.top + q.height * y }; }, [dx, dy]);
  const p = await mid(a.id, 0.05, 0.5), q = await mid(b.id, 0.3, 0.9);
  await page.mouse.move(f.x + p.x * z, f.y + p.y * z); await page.mouse.down(); await page.mouse.move(f.x + q.x * z, f.y + q.y * z, { steps: 6 }); await page.mouse.up();
  const l = (await at()).sections[0].children.filter((x) => !x.s?.free); ok('끌어서 순서 바꾸기', l.findIndex((x) => x.id === a.id) === 2, `${a.id} -> ${l.map((x) => x.id + x.type).join()} ${JSON.stringify([p, q])}`);
  const g = await frame.locator('#pick-box i').boundingBox(), was = Number(l[2].s?.span || 24); await page.mouse.move(g.x + 3, g.y + 5); await page.mouse.down(); await page.mouse.move(g.x - 220, g.y + 5, { steps: 5 }); await page.mouse.up();
  const c = (await at()).sections[0].children.find((x) => x.id === a.id); ok('손잡이로 너비 바꾸기', c.s.span < was, `${was} ${c.s.span}`);
});
await step('모바일 따로', async () => { await page.click('[data-view=mobile]'); await num('글자', '글자 크기', 33); const b = all((await read('src/data/pages/about.json')).sections).find((x) => x.m?.size === 33); ok('모바일만 따로 바꾸기', !!b && b.s?.size !== 33); if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/s-mobile.png` }); await page.click('[data-view=pc]'); });
await step('전체 색과 글꼴', async () => { await page.click('[data-tab=design]'); await page.locator('#panel label.f', { hasText: '제목 글꼴' }).locator('select').selectOption('Gamja Flower'); const c = await read('src/data/common.json'); ok('전체 글꼴', c.theme.fonts.loud === 'Gamja Flower'); if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/s-design.png` }); });
await step('페이지 넘기는 움직임', async () => {
  await page.click('[data-tab=pages]'); await page.click('[data-key="page/home"]'); await page.click('[data-tab=design]');
  const box = page.locator('#panel .leaps'), leap = async () => (await read('src/data/common.json')).theme.leap, before = await frame.locator('#p-main').innerHTML(), way = (w) => box.locator('select').selectOption(w);
  for (const w of ['ink', 'fade', 'slide', 'none']) {
    await way(w);
    await frame.evaluate(() => { window.seen = new Set(); const f = () => { for (const a of document.getAnimations()) window.seen.add(`${a.effect.pseudoElement} ${Object.keys(a.effect.getKeyframes()[0]).filter((k) => /clipPath|opacity|transform/.test(k))} ${a.effect.getTiming().duration}`); window.tick = requestAnimationFrame(f); }; f(); window.swaps = 0; window.eye = new MutationObserver(() => window.swaps++); window.eye.observe(document.getElementById('p-main'), { childList: true }); });
    await box.locator('[data-do=leap]').click(); await box.locator('[data-do=leap]:not([disabled])').waitFor({ timeout: 15000 });
    const r = await frame.evaluate(() => { cancelAnimationFrame(window.tick); window.eye.disconnect(); return { seen: [...window.seen].filter((x) => x.includes('view-transition')), swaps: window.swaps }; });
    const want = { ink: 'clipPath', fade: 'opacity', slide: 'transform' }[w];
    ok(`움직임 미리 보기: ${w}`, r.swaps >= 2 && (want ? r.seen.some((x) => x.includes(want)) : !r.seen.length), JSON.stringify(r));
  }
  ok('미리 본 뒤 원래 페이지로 돌아옴', bare(await frame.locator('#p-main').innerHTML()) === bare(before));
  await way('fade'); await box.locator('input[type=number]').fill('1200'); await box.locator('input[type=number]').blur(); await box.locator('label.check', { hasText: '돌아가는 작품 목록' }).click(); await page.waitForTimeout(500);
  const o = await leap(); ok('움직임 설정 저장', o.word === 'fade' && o.dur === 1200 && o.ring === false, JSON.stringify(o));
  if (process.env.SHOT) { await box.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SHOT}/s-leap.png` }); }
  await box.locator('label.check', { hasText: '애니메이션을 씁니다' }).click(); await page.waitForTimeout(400); ok('움직임 모두 끄기', (await leap()).on === false && !(await box.locator('select').count()));
});
await step('작품 올리기', async () => {
  await page.click('[data-tab=pages]'); await page.click('[data-new=comics]'); await page.fill('[name=title]', '새 만화 <b>'); await page.fill('[name=text]', '첫 줄\n\n둘째 문단');
  const [c] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#dialog .drop').click()]); await c.setFiles([1, 2].map((i) => ({ name: `칸${i}.png`, mimeType: 'image/png', buffer: png }))); await page.waitForFunction(() => document.querySelectorAll('#dialog .grid-pics img').length === 2);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/s-new.png` });
  await page.locator('#dialog button[type=submit]').click(); await page.waitForFunction(() => document.getElementById('where').textContent.includes('새 만화'));
  const files = fs.readdirSync(`${site}/src/content/comics`).filter((f) => !f.startsWith('sample')); ok('만화 올리기', files.length === 1); ok('제목의 꺾쇠가 글자로만 보임', (await frame.locator('#p-main :is(h1, h2, h3) b').count()) === 0);
});
await step('유튜브 작품', async () => {
  await page.click('[data-tab=pages]'); await page.click('[data-new=portfolio]'); await page.fill('[name=title]', '유튜브 작업'); await page.fill('[name=video]', 'youtu.be/aqz-KE-bpKQ?t=0m20s');
  await page.locator('#dialog button[type=submit]').click(); await page.waitForFunction(() => document.getElementById('where').textContent.includes('유튜브 작업'));
  const src = await frame.locator('#p-main .video img').getAttribute('src'); ok('그림 없이 유튜브 주소만으로 올리기', /^https:\/\/i\.ytimg\.com\/vi\/aqz-KE-bpKQ\/(hq|maxres)default\.jpg$/.test(src), src);
  await page.click('[data-do=try]'); await page.waitForTimeout(500); const f = page.frame({ url: /preview\.html/ }); await f.locator('#p-main .video button').click();
  const e = await f.locator('#p-main .video iframe').getAttribute('src'); ok('미리보기에서 유튜브 열기', e.startsWith('https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ') && e.endsWith('start=20'), e);
  if (process.env.LIVE) { let t = 0; for (let i = 0; i < 30 && t < 20.5; i++) { await page.waitForTimeout(500); const y = page.frames().find((x) => x.url().includes('youtube-nocookie')); t = y ? await y.evaluate(() => document.querySelector('video')?.currentTime || 0).catch(() => 0) : 0; } await page.screenshot({ path: `${process.env.SHOT}/s-yt.png` }); ok('작업실에서 실제 재생', t > 20, String(t)); }
  await page.click('[data-do=try]'); await page.waitForTimeout(400);
});
await step('새 페이지', async () => { await page.click('[data-new=page]'); await page.fill('[name=title]', '굿즈'); await page.fill('[name=slug]', 'goods'); await page.locator('#dialog button[type=submit]').click(); await page.waitForFunction(() => document.getElementById('where').textContent === '굿즈'); const c = await read('src/data/common.json'); ok('새 페이지와 메뉴', JSON.stringify(c.header).includes('goods/')); });
await step('돌아가는 작품 목록', async () => {
  await page.click('[data-tab=pages]'); await page.click('[data-key="page/portfolio"]'); await page.click('[data-tab=blocks]'); { const l = all((await read('src/data/pages/portfolio.json')).sections).find((x) => x.type === 'list'); await page.click(`#panel [data-id="${l.id}"]`); await sel('내용', '보여 주는 방법', 'orbit'); } await page.waitForTimeout(500); ok('편집 화면의 고리', await frame.locator('.orbit-card').count() >= 40);
  await page.click('[data-tab=blocks]'); const b = all((await read('src/data/pages/portfolio.json')).sections).find((x) => x.layout === 'orbit'); await page.click(`#panel [data-id="${b.id}"]`); const works = await frame.locator('.shelf > li').count(); await num('내용', '표시할 그림 수', 24); await num('내용', '기울기', 40);
  const c = all((await read('src/data/pages/portfolio.json')).sections).find((x) => x.id === b.id); ok('고리 설정', c.cards === 24 && c.tilt === 40 && (await frame.locator('.orbit-card').count()) === Math.ceil(24 / works) * works, JSON.stringify(c)); if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/s-orbit.png` });
});
await step('섞임 막기', async () => { await page.click('[data-tab=pages]'); await page.click('[data-key="page/portfolio"]'); const lid = all((await read('src/data/pages/portfolio.json')).sections).find((b) => b.type === 'list').id; await page.click('[data-tab=blocks]'); await page.click(`#panel [data-id="${lid}"]`); await page.locator('#inspector button', { hasText: '복제' }).click(); await sel('내용', '보여 줄 내용', 'sketchbook'); ok('포트폴리오에 개인 작업을 못 넣음', all((await read('src/data/pages/portfolio.json')).sections).filter((b) => b.type === 'list').every((b) => b.collection === 'portfolio') && await page.locator('#toast').isVisible()); await page.locator('#inspector button', { hasText: '삭제' }).click(); });
await step('미리 보기', async () => { await page.click('[data-do=try]'); await page.waitForTimeout(500); const f = page.frame({ url: /preview\.html/ }); ok('미리 보기', !(await f.evaluate(() => document.documentElement.classList.contains('editing')))); await f.locator('#p-header a', { hasText: '낙서장' }).first().click(); await page.waitForFunction(() => document.getElementById('where').textContent === '낙서장'); ok('링크로 페이지 넘기기', true); await page.click('[data-do=try]'); await page.waitForTimeout(400); });
await step('예시 지우기', async () => { await page.click('[data-tab=pages]'); await page.click('[data-do=nosample]'); await page.locator('#dialog button.bad').click(); await page.waitForFunction(() => /지웠습니다/.test(document.getElementById('toast').textContent)); ok('예시 지우기', !fs.readdirSync(`${site}/src/content/portfolio`).some((f) => f.startsWith('sample')) && fs.readdirSync(`${site}/src/content/portfolio`).length === 1 && fs.readdirSync(`${site}/.trash`).length >= 14 && fs.readdirSync(`${site}/src/content/comics`).length === 1); });
ok('파일 이름 규칙', await page.evaluate(async () => { for (const k of ['../../x', 'page/../x', 'item/portfolio/../../x', 'item/none/x']) try { await window.studio.save(k, {}); return false; } catch {} try { await window.studio.add('image', 'x.html', new ArrayBuffer(2)); return false; } catch {} return true; }));
ok('사이트 폴더 밖 읽기 막기', await page.evaluate(async () => (await Promise.all(['/media/%2e%2e%2f%2e%2e%2fpackage.json', '/media/..%2F..%2F..%2Fuser%2Fstate.json', '/engine/..%2Fpackage.json'].map((u) => fetch(u)))).every((r) => r.status === 404)));
ok('오류 없음', errors.filter((e) => !/404/.test(e)).length === 0, [...new Set(errors)].join('\n').slice(0, 800));
console.log('SITE', site); await app.close(); process.exit(bad ? 1 : 0);
