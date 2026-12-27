/** 공책, 낙서, 만화책 표지, 댓글 설정 시험: node test/notebook.mjs */
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { open } from './app.mjs';
const require = createRequire(import.meta.url), root = path.join(import.meta.dirname, '../..');
let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'PASS' : 'FAIL', n, v ? '' : x); if (!v) bad++; };
const step = async (n, f) => { try { await f(); } catch (e) { ok(n, false, e.message.split('\n').slice(0, 4).join(' | ')); } };
const all = (l, o = []) => { for (const b of l) { o.push(b); if (b.children) all(b.children, o); } return o; };

await step('견본 새로 바꾸기', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zeroin-old-')), tpl = path.join(root, 'site'), shipped = require('../app/shipped.json'), { createHash } = await import('node:crypto');
  // 지금 견본과 다른 '예전 견본'을 만들고 그 지문을 등록해 둔 상태를 흉내 냅니다.
  const make = require('../app/store.cjs'), copy = (n) => { const d = path.join(dir, n); fs.cpSync(path.join(tpl, 'src'), path.join(d, 'src'), { recursive: true }); fs.writeFileSync(path.join(d, '.zeroin-site'), ''); return d; };
  const print = (t) => createHash('sha256').update(t).digest('hex').slice(0, 24), old = (d) => { for (const f of Object.keys(shipped)) { const p = path.join(d, f); if (!fs.existsSync(p)) continue; const t = JSON.stringify({ ...JSON.parse(fs.readFileSync(p, 'utf8')), old: 1 }); fs.writeFileSync(p, t); if (!shipped[f].includes(print(t))) shipped[f].push(print(t)); } fs.rmSync(path.join(d, 'src/assets/uploads/character.webp'), { force: true }); };
  const has = (d, f) => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')).old === 1, common = 'src/data/common.json', home = 'src/data/pages/home.json', w = 'src/content/writing/sample-1.json';
  const a = copy('a'), b = copy('b'); old(a); old(b);
  fs.rmSync(path.join(a, 'src/content/writing/sample-2.json')); fs.writeFileSync(path.join(b, home), JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(b, home), 'utf8')), mine: 1 }));
  await make(a, tpl).init(); await make(b, tpl).init();
  ok('안 고친 사이트는 새 견본으로 바뀜', !has(a, common) && !has(a, home) && !has(a, w) && fs.existsSync(path.join(a, 'src/assets/uploads/character.webp')));
  ok('지운 예시는 되살아나지 않음', !fs.existsSync(path.join(a, 'src/content/writing/sample-2.json')));
  ok('하나라도 고친 사이트는 그대로', has(b, common) && has(b, w) && JSON.parse(fs.readFileSync(path.join(b, home), 'utf8')).mine === 1);
  fs.rmSync(dir, { recursive: true, force: true });
});

let reply = '{"ok":true,"app":"web-studio-comments","list":[]}'; const asked = [];
const srv = http.createServer((q, r) => { asked.push(q.url); r.end(reply); }); await new Promise((d) => srv.listen(0, '127.0.0.1', d));
const { app, page, errors, site, frame } = await open({ ZEROIN_TALK: `http://127.0.0.1:${srv.address().port}/exec` });
const read = async (f) => { await page.waitForFunction(() => document.getElementById('saved').textContent === '저장됨'); await page.waitForTimeout(650); return JSON.parse(fs.readFileSync(path.join(site, f), 'utf8')); };
const theme = async () => (await read('src/data/common.json')).theme, tab = (t) => page.click(`[data-tab=${t}]`), go = async (k) => { await tab('pages'); await page.click(`[data-key="${k}"]`); };
const shot = (n) => process.env.SHOT && page.screenshot({ path: `${process.env.SHOT}/n-${n}.png` });
const content = async () => { const d = page.locator('#inspector details', { has: page.locator('summary', { hasText: /^내용$/ }) }); if (await d.getAttribute('open') === null) await d.locator('summary').click(); return d; };

await step('공책 종이', async () => {
  await tab('design'); const box = page.locator('#panel .sheet'), bg = () => frame.evaluate(() => getComputedStyle(document.body).backgroundImage.length), seen = new Set();
  for (const k of ['grid', 'dots', 'lines']) { await box.locator('select').selectOption(k); seen.add(await bg()); }
  ok('줄, 모눈, 점 공책이 모두 다르게 보임', seen.size === 3, [...seen].join());
  await box.locator('input[type=number]').first().fill('56'); await box.locator('input[type=number]').first().blur(); await box.locator('label.check', { hasText: '스프링' }).click();
  const s = (await theme()).sheet; ok('공책 설정 저장', s.gap === 56 && s.wire === false && (await frame.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--row').trim())) === '56px', JSON.stringify(s)); await shot('sheet');
  await box.locator('select').selectOption('none'); ok('줄 없는 종이', (await frame.evaluate(() => getComputedStyle(document.body).backgroundImage)) === 'none'); await box.locator('select').selectOption('lines');
});
await step('떠다니는 낙서', async () => {
  const box = page.locator('#panel .floats-set'), n = () => frame.locator('.floats canvas').count(); ok('편집 화면에 떠다님', (await n()) === (await theme()).float.count);
  await box.locator('input[type=number]').first().fill('4'); await box.locator('input[type=number]').first().blur(); await page.waitForTimeout(300); ok('개수 바꾸기', (await n()) === 4, String(await n()));
  await box.locator('button[data-kind=star]').click(); ok('종류 빼기', !(await theme()).float.kinds.includes('star')); await shot('float');
  await tab('pages'); await page.locator('#inspector label.check', { hasText: '떠다니는' }).click(); await page.waitForTimeout(300); ok('이 페이지만 끄기', (await n()) === 0 && (await read('src/data/pages/home.json')).float === false);
  await page.locator('#inspector label.check', { hasText: '떠다니는' }).click(); await tab('design'); await page.locator('#panel .floats-set label.check').first().click(); await page.waitForTimeout(300); ok('모두 끄기', (await n()) === 0);
});
await step('누르면 그려지는 낙서', async () => {
  const box = page.locator('#panel .spill'); await box.locator('button[data-kind=sun]').click(); let s = (await theme()).spill; ok('그려질 낙서 고르기', s.kind === 'doodle' && !s.kinds.includes('sun') && !(await frame.evaluate(() => document.body.dataset.pop)).includes('sun'));
  await box.locator('select').selectOption('ink'); s = (await theme()).spill; ok('번지는 잉크로 바꾸기', s.kind === 'ink' && !!(await frame.evaluate(() => document.body.dataset.ink)) && !(await frame.evaluate(() => document.body.dataset.pop))); await box.locator('select').selectOption('doodle');
});
await step('낙서 놓고 꾸미기', async () => {
  await tab('blocks'); await frame.evaluate(() => scrollTo(0, 0)); await page.click('[data-add=doodle]'); const f = await page.locator('#canvas').boundingBox(), z = f.width / 1440; await page.mouse.click(f.x + 640 * z, f.y + 430 * z);
  const last = async () => all((await read('src/data/pages/home.json')).sections).filter((b) => b.type === 'doodle').at(-1), b = await last(), q = await frame.locator(`#b-${b.id}`).evaluate((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); ok('누른 자리에 낙서 놓기', Math.hypot(q[0] - 640, q[1] - 430) < 8, q.join());
  const c = await content(), hash = () => frame.locator(`#b-${b.id} canvas`).evaluate((v) => { const d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) k = (k * 31 + i) | 0; return k; }), seen = new Set();
  const kinds = await c.locator('button[data-kind]').evaluateAll((l) => l.map((x) => x.dataset.kind)); for (const k of kinds) { await c.locator(`button[data-kind=${k}]`).click(); await page.waitForTimeout(60); seen.add(await hash()); } ok('낙서 12가지가 모두 그려짐', kinds.length === 12 && seen.size === 12 && !seen.has(0), String(seen.size)); await shot('doodle');
  await c.locator('select').first().selectOption('image'); await page.locator('#dialog [data-image="character.webp"]').click(); await page.waitForTimeout(400); const d = await last(); ok('캐릭터로 바꾸기', d.shape === 'image' && d.src === 'character.webp' && (await hash()) !== 0, JSON.stringify(d));
});
await step('만화책', async () => {
  await go('item/comics/sample-b'); const i = page.locator('#inspector'); await i.locator('label.f', { hasText: '표지에 그릴 낙서' }).locator('select').selectOption('heart'); await i.locator('button[aria-label=파랑]').first().click(); const d = await read('src/content/comics/sample-b.json'); ok('표지 색과 낙서', d.book.doodle === 'heart' && d.book.color === 'var(--blue)', JSON.stringify(d.book)); await shot('cover');
  await go('page/comics'); ok('책 두 권과 뒷장', (await frame.locator('.book').count()) === 2 && (await frame.locator('.book .leaf').count()) >= 4); const l = all((await read('src/data/pages/comics.json')).sections).find((b) => b.type === 'list'); await tab('blocks'); await page.click(`#panel [data-id="${l.id}"]`); const c = await content(); await c.locator('.f', { hasText: '뒤에 겹쳐' }).locator('input[type=number]').fill('1'); await page.waitForTimeout(300); ok('뒷장 수', (await frame.locator('.book').first().locator('.leaf').count()) === 1);
});
await step('목록 설정', async () => {
  await go('page/writing'); ok('글 목록에 썸네일', (await frame.locator('.post-pic img').count()) === 3); let l = all((await read('src/data/pages/writing.json')).sections).find((b) => b.type === 'list'); await tab('blocks'); await page.click(`#panel [data-id="${l.id}"]`); await (await content()).locator('label.check', { hasText: '썸네일' }).click(); await page.waitForTimeout(200); ok('썸네일 끄기', (await frame.locator('.post-pic').count()) === 0);
  await go('page/sketchbook'); l = all((await read('src/data/pages/sketchbook.json')).sections).find((b) => b.type === 'list'); const w = () => frame.locator('.works img').first().evaluate((e) => e.getBoundingClientRect().width), was = await w(); await tab('blocks'); await page.click(`#panel [data-id="${l.id}"]`); await (await content()).locator('label.check', { hasText: '그림 작게' }).click(); await page.waitForTimeout(200); ok('그림 작게 끄면 커짐', (await w()) > was * 1.2, `${was} ${await w()}`);
});
await step('댓글 연결', async () => {
  await tab('design'); await page.locator('#panel [data-do=talk]').click(); const url = page.locator('[name=talk]'), say = page.locator('#dialog [role=status]'), send = page.locator('#dialog button[type=submit]'), good = `https://script.google.com/macros/s/${'A'.repeat(40)}/exec`;
  await url.fill('https://example.com/exec'); await send.click(); ok('엉뚱한 주소 막기', /exec로 끝나는/.test(await say.innerText()) && !asked.length);
  // 쓰던 컴퓨터의 복사해 둔 글은 되돌려 놓습니다.
  const kept = await app.evaluate(({ clipboard }) => clipboard.readText()); await page.click('[data-do=copytalk]'); await page.waitForTimeout(150); ok('스크립트 복사', (await app.evaluate(({ clipboard }) => clipboard.readText())).includes('function doPost')); await app.evaluate(({ clipboard }, t) => clipboard.writeText(t), kept); await shot('talk');
  reply = '<html>로그인</html>'; await url.fill(good); await send.click(); await page.waitForFunction(() => /답하지 않습니다/.test(document.querySelector('#dialog [role=status]').textContent)); ok('잘못 배포한 스크립트 알려 줌', !(await read('src/data/common.json')).comments.url);
  reply = '{"ok":true,"app":"web-studio-comments","list":[]}'; await send.click(); await page.waitForFunction(() => !document.getElementById('dialog').open); ok('연결 저장', (await read('src/data/common.json')).comments.url === good && asked.at(-1).includes('post=check'));
  await page.locator('#panel [data-do=talk]').click(); await page.locator('#dialog button.bad').click(); ok('연결 끊기', (await read('src/data/common.json')).comments.url === '');
});
await step('새 글', async () => { await tab('pages'); await page.click('[data-new=writing]'); await page.fill('[name=title]', '첫 글'); await page.fill('[name=text]', '안녕하세요'); await page.locator('#dialog button[type=submit]').click(); await page.waitForFunction(() => document.getElementById('where').textContent.includes('첫 글')); ok('새 글에 댓글 칸이 들어 있음', (await frame.locator('.talk form').count()) === 1); });
ok('오류 없음', errors.filter((e) => !/404/.test(e)).length === 0, [...new Set(errors)].join('\n').slice(0, 800));
srv.close(); await app.close(); process.exit(bad ? 1 : 0);
