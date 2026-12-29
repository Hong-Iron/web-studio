/** 넘기는 공책 편집 시험: node test/note.mjs */
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { open } from './app.mjs';
let bad = 0;
const ok = (n, v, x = '') => { console.log(v ? 'PASS' : 'FAIL', n, v ? '' : x); if (!v) bad++; };
const step = async (n, f) => { try { await f(); } catch (e) { ok(n, false, e.message.split('\n').slice(0, 4).join(' | ')); } };
const { app, page, errors, site, dir } = await open({}, undefined, 'note');
const read = async (f) => { await page.waitForTimeout(80); await page.waitForFunction(() => document.getElementById('saved').textContent === '저장됨'); return JSON.parse(fs.readFileSync(path.join(site, f), 'utf8')); };
const common = () => read('src/data/common.json'), note = async () => (await common()).note || {};
const book = () => page.frame({ url: /note\.html/ }), other = () => page.frame({ url: /preview\.html/ });
/** 공책 안의 한 곳이 편집기 화면에서 어디인지 */
const at = async (q, i = 0, k = [0.5, 0.5]) => { const b = await page.locator('#book').boundingBox(), w = await page.locator('#book').evaluate((e) => parseFloat(e.style.width)), z = b.width / w, r = await book().locator(q).nth(i).evaluate((e, k) => { const r = e.getBoundingClientRect(); return [r.left + r.width * k[0], r.top + r.height * k[1]]; }, k); return [b.x + r[0] * z, b.y + r[1] * z]; };
const click = async (q, n = 1, i = 0, k) => page.mouse.click(...(await at(q, i, k)), { clickCount: n });
const type = async (t) => { await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.type(t); await page.keyboard.press('Escape'); };
const leaf = async (k) => { await page.click('[data-tab=pages]'); await page.click(`#panel [data-key="page/${k}"]`); await book().waitForFunction((k) => document.querySelector('.leaf.on[data-shelf]:not([inert])')?.dataset.shelf === k, k); };
const field = (t) => page.locator('#inspector .f', { hasText: t }).first(), box = (t) => page.locator('#inspector label.check', { hasText: t }).locator('input');

await step('처음 모양', async () => ok('처음에는 공책 첫 장이 보임', (await page.locator('#book').isVisible()) && !(await page.locator('#canvas').isVisible()) && (await book().locator('.leaf').count()) >= 5));
await step('인사말', async () => { await click('.hi', 2); await type('반가워요, 저는'); ok('화면에서 인사말 고치기', (await note()).hi === '반가워요, 저는', JSON.stringify((await note()).hi)); });
await step('안내 글', async () => { await click('.how span', 2, 1); await type('톡톡'); const n = await note(); ok('안내 글 하나만 고치기', n.how?.join() === '밀어 보기,톡톡,넘겨 보기', String(n.how)); });
await step('소개 쪽지', async () => {
  await click('.me'); await book().waitForSelector('#about[open]'); await click('#about .words p', 2); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.type('새 소개'); await page.keyboard.press('Escape');
  ok('소개 쪽지 글 고치기', /새 소개/.test((await note()).about) && !/<script|style=/.test((await note()).about), (await note()).about); await click('.shut'); ok('소개 쪽지 닫기', !(await book().locator('#about').evaluate((e) => e.open)));
});
await step('이름', async () => { await field('크게 쓸 이름').locator('input').fill('수작'); await page.keyboard.press('Tab'); ok('큰 이름 바꾸기', (await note()).word === '수작' && (await book().locator('.stage').getAttribute('data-word')) === '수작'); await page.click('[data-do=undo]'); ok('큰 이름 되돌리기', (await note()).word === 'ZEROIN'); });
await step('주변 낙서', async () => { await page.click('#inspector .blots [data-kind=heart]'); ok('첫 장의 낙서 빼기', !(await note()).doodles.includes('heart') && !(await book().locator('.stage').getAttribute('data-kinds')).includes('heart')); await page.click('#inspector .blots [data-kind=heart]'); });
await step('제로인 아이콘', async () => { const src = () => book().locator('.stage').getAttribute('data-icon'); ok('첫 장에 아이콘이 있음', !!(await src())); await box('제로인 아이콘').uncheck(); ok('아이콘 빼기', (await note()).icon === false && !(await src())); await box('제로인 아이콘').check(); });
await step('밀림과 소리', async () => {
  await page.click('[data-tab=design]'); const f = (t) => page.locator('#panel .f', { hasText: t }).first();
  await f('밀리는 정도').locator('input[type=number]').fill('50'); await page.keyboard.press('Tab'); ok('밀리는 정도 바꾸기', (await note()).push === 50 && (await book().locator('.stage').getAttribute('data-push')) === '50');
  await f('소리 크기').locator('input[type=number]').fill('30'); await page.keyboard.press('Tab'); ok('소리 크기 바꾸기', (await note()).sound.volume === 30);
  await page.click('[data-hear=turn]'); await page.click('[data-hear=open]'); const c = page.locator('#panel label.check', { hasText: '펼칠 때 소리가 납니다' }).locator('input'); await c.uncheck(); ok('소리 끄기', (await note()).sound.on === false && !(await page.locator('[data-hear]').count())); await c.check(); ok('소리 다시 켜기', (await note()).sound.on === true);
  await page.click('[data-tab=pages]');
});
await step('인덱스 탭', async () => { await click('.tabs a[data-to=portfolio] span'); await book().waitForFunction(() => document.querySelector('.tabs [aria-current]')?.dataset.to === 'portfolio'); ok('색인을 눌러 장 넘기기', (await page.locator('#where').textContent()).includes('포트폴리오')); await click('.tabs a[data-to=portfolio] span', 2); await type('작업'); ok('색인 이름 고치기', (await note()).leaves?.portfolio?.name === '작업' && (await page.locator('#panel [data-key="page/portfolio"]').textContent()).includes('작업')); });
await step('끌어서 옮기기', async () => {
  const q = '#portfolio [data-part]', id = await book().locator(q).nth(2).getAttribute('data-part'), key = id.slice(5), g = () => book().locator(`[data-part="${id}"]`).evaluate((e) => ['--x', '--y', '--w', '--r'].map((k) => parseFloat(e.style.getPropertyValue(k)))), a = await g(), [x, y] = await at(q, 2, [0.5, 0.4]);
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 40, y + 24, { steps: 6 }); await page.mouse.up();
  const b = await g(), s = (await note()).spots?.[key]; ok('그림 끌어서 옮기기', s && s.x < a[0] - 2 && s.y > a[1] + 1 && s.w === a[2] && Math.abs(b[0] - s.x) < 0.02, `${a} ${b} ${JSON.stringify(s)}`);
  const h = await at('#pick-box i'); await page.mouse.move(...h); await page.mouse.down(); await page.mouse.move(h[0] + 30, h[1], { steps: 5 }); await page.mouse.up(); ok('손잡이로 크기 바꾸기', (await note()).spots[key].w > a[2] + 1);
  await field('기울기').locator('input[type=number]').fill('9'); await page.keyboard.press('Tab'); ok('기울기 바꾸기', (await note()).spots[key].r === 9 && (await g())[3] === 9);
  await page.keyboard.press('Escape'); await click(`[data-part="${id}"]`, 1, 0, [0.5, 0.4]); const c = (await note()).spots[key].x; await page.keyboard.press('ArrowRight'); ok('화살표로 조금씩 옮기기', Math.abs((await note()).spots[key].x - c - 0.5) < 0.02, `${c} ${(await note()).spots[key].x}`);
  await page.click('[data-do=autospot]'); ok('자동 배치로', !(await note()).spots[key] && Math.abs((await g())[0] - a[0]) < 0.02);
  await field('제목').locator('input').fill('새 이름'); await page.keyboard.press('Tab'); const f = `src/content/${key}.json`; ok('장에서 작품 제목 고치기', (await read(f)).title === '새 이름' && (await book().locator(`[data-part="${id}"] b`).textContent()) === '새 이름');
  const was = JSON.parse(fs.readFileSync(new URL(`../../site/${f}`, import.meta.url))).title; await page.click('[data-do=undo]'); ok('작품 제목 되돌리기', (await read(f)).title === was, (await read(f)).title); await page.click('[data-do=redo]'); ok('작품 제목 다시 하기', (await read(f)).title === '새 이름'); await page.click('[data-do=undo]');
  await click(`[data-part="${id}"]`, 2, 0, [0.5, 0.4]); await page.waitForFunction(() => !document.getElementById('canvas').hidden); ok('두 번 눌러 작품 열기', (await page.locator('#where').textContent()) === was && (await other().locator('.to-note').textContent()) === '작업' && (await other().locator('#p-footer').innerHTML()) === '');
});
await step('종이', async () => {
  await leaf('sketchbook'); await field('종이 색').locator('input').evaluate((e) => { e.value = '#223344'; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); });
  ok('종이 색 바꾸기', (await note()).leaves.sketchbook.bg === '#223344' && (await book().locator('#sketchbook').evaluate((e) => getComputedStyle(e).backgroundColor)) === 'rgb(34, 51, 68)'); ok('넘어가는 종이 색도 함께 바뀜', JSON.parse(await book().evaluate(() => document.body.dataset.tones)).sketchbook.dark === true);
  await field('종이 무늬').locator('select').selectOption('dots'); ok('줄 종류 바꾸기', (await note()).leaves.sketchbook.sheet === 'dots'); await field('제목 아래 한 줄').locator('input').fill('심심할 때'); await page.keyboard.press('Tab'); ok('작은 글 고치기', (await book().locator('#sketchbook .head p').textContent()) === '심심할 때');
});
await step('만화 표지', async () => { await leaf('comics'); await click('.p-title', 1, 0, [0.5, 0.75]); await box('VOL.').uncheck(); await box('캐릭터').uncheck(); ok('표지에서 숫자와 캐릭터 빼기', !(await book().locator('.m-vol').count()) && !(await book().locator('[data-decor=cover]').count()) && (await note()).cover.vol === false); await box('VOL.').check(); await box('캐릭터').check(); await click('.p-title h2', 2); await type('만화책'); ok('표지 제목 고치기', (await note()).leaves.comics.title === '만화책'); });
await step('숨기기', async () => { await leaf('writing'); await box('이 장 보이기').uncheck(); ok('장 숨기기', (await note()).leaves.writing.off === true && (await page.locator('#panel [data-key="page/writing"] small').textContent()) === '숨김'); });
await step('모바일', async () => { await page.click('[data-view=mobile]'); await leaf('portfolio'); ok('모바일은 옆으로 넘기는 모양', (await book().evaluate(() => document.documentElement.dataset.axis)) === 'x' && (await book().evaluate(() => document.documentElement.scrollWidth)) <= 390); await page.click('[data-view=pc]'); });
await step('새 페이지', async () => { await page.click('[data-new=page]'); await page.fill('#dialog [name=title]', '굿즈'); await page.fill('#dialog [name=slug]', 'goods'); await page.click('#dialog [type=submit]'); await page.waitForFunction(() => document.getElementById('where').textContent === '굿즈'); ok('새 페이지를 색인에 넣기', (await read('src/data/pages/goods.json')).tab === true); await leaf('home'); ok('색인에 새 페이지가 보임', (await book().locator('.tabs a[data-to=goods]').count()) === 1); });
await step('미리 보기', async () => {
  await page.click('[data-do=try]'); await book().waitForSelector('html.ready:not(.editing)', { state: 'attached' }); const b = await page.locator('#book').boundingBox(); await page.mouse.move(b.x + b.width / 3, b.y + b.height / 2); ok('숨긴 장은 방문자에게 없음', !(await book().locator('#writing').count()));
  await page.mouse.wheel(0, 200); await book().waitForFunction(() => document.documentElement.dataset.leaf === 'portfolio', null, { timeout: 6000 }); ok('휠로 넘겨 보기', true); await click('#portfolio [data-part], #portfolio .prints li', 1, 0, [0.5, 0.4]); await page.waitForFunction(() => !document.getElementById('canvas').hidden); await page.waitForFunction(() => /^item\//.test(document.querySelector('#panel .row.on')?.dataset.key || '')); ok('작품 열어 보기', true); await other().waitForSelector('.to-note');
  const c = await page.locator('#canvas').boundingBox(), r = await other().locator('.to-note').evaluate((e) => { const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }); await page.mouse.click(c.x + (r[0] * c.width) / 1440, c.y + (r[1] * c.width) / 1440); await page.waitForFunction(() => !document.getElementById('book').hidden); await page.waitForFunction(() => document.getElementById('where').textContent.includes('작업')); ok('공책으로 돌아오기', true); await page.click('[data-do=try]'); await book().waitForSelector('html.editing', { state: 'attached' });
});
await step('모양 바꾸기', async () => {
  const design = (v) => page.locator('label.f', { hasText: '첫 화면과 목록' }).locator('select').selectOption(v); await page.click('[data-tab=design]'); await design('page'); await page.waitForFunction(() => !document.getElementById('canvas').hidden); ok('스크롤 페이지로 바꾸기', (await common()).design === 'page' && (await other().locator('#p-header .b').count()) > 0 && (await page.locator('#panel').textContent()).includes('떠다니는 낙서'));
  await design('note'); await page.waitForFunction(() => !document.getElementById('book').hidden); ok('다시 공책으로 바꾸기', (await common()).design === 'note' && !(await page.locator('#panel').textContent()).includes('떠다니는 낙서') && (await note()).leaves.comics.title === '만화책');
});
ok('화면 오류 없음', !errors.length, errors.slice(0, 3).join(' | '));
await common(); await app.close();
await step('사이트 만들기', async () => {
  // 고친 내용으로 실제 사이트를 만들어 봅니다.
  const from = path.join(import.meta.dirname, '../../site'), to = path.join(dir, 'build'); fs.cpSync(site, to, { recursive: true }); fs.symlinkSync(path.join(from, 'node_modules'), path.join(to, 'node_modules'), 'junction');
  execFileSync(process.execPath, [path.join(from, 'node_modules/astro/bin/astro.mjs'), 'build'], { cwd: to, stdio: 'pipe', env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' } });
  const t = fs.readFileSync(path.join(to, 'dist/index.html'), 'utf8'); ok('고친 내용으로 사이트 만들기', t.includes('반가워요, 저는') && t.includes('새 소개') && t.includes('data-to="goods"') && !t.includes('id="writing"') && !t.includes('data-part') && !t.includes('data-set') && fs.existsSync(path.join(to, 'dist/goods/index.html')));
});
fs.rmSync(dir, { recursive: true, force: true });
process.exit(bad ? 1 : 0);
