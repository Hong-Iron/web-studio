/** 새 버전 알림 (가짜 배포 서버): node test/update.mjs */
import http from 'node:http'; import crypto from 'node:crypto';
import { open } from './app.mjs';
let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'PASS' : 'FAIL', n, v ? '' : x); if (!v) bad++; };
const file = Buffer.from('fake'), win = process.platform === 'win32';
let version = '9.9.9', down = false, go; const set = new Promise((k) => (go = k));
const s = http.createServer(async (q, r) => {
  await set;
  if (down) { r.writeHead(404); return r.end(); }
  if (/\.yml/.test(q.url)) return r.end(`version: ${version}\nfiles:\n  - url: a.exe\n    sha512: ${crypto.createHash('sha512').update(file).digest('base64')}\n    size: 4\npath: a.exe\nsha512: x\nreleaseDate: '2026-12-25T00:00:00.000Z'\n`);
  r.end(file);
});
await new Promise((k) => s.listen(0, '127.0.0.1', k));
const a = await open({ ZEROIN_UPDATE: `http://127.0.0.1:${s.address().port}` }), { app, page } = a, b = page.locator('[data-do=update]'), toast = page.locator('#toast');
const ask = () => app.evaluate(({ Menu }) => Menu.getApplicationMenu().getMenuItemById('update').click());
try {
  await app.evaluate(({ app: x }) => { globalThis.told = []; x.on('update-notified', (t) => globalThis.told.push(t)); });
  ok('처음에는 단추가 없음', await b.isHidden());
  go(); await b.waitFor({ timeout: 20000 });
  ok('켜 두면 저절로 새 버전을 알려 줌', (await b.textContent()).includes('9.9.9'), await b.textContent());
  const told = () => app.evaluate(() => globalThis.told);
  ok('컴퓨터 알림을 보냄', (await told())[0]?.includes('9.9.9'), JSON.stringify(await told()));
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/u-new.png` });
  await ask(); await page.waitForTimeout(500);
  ok('같은 버전을 두 번 알리지 않음', (await told()).length === 1);
  if (!win) {
    await page.evaluate(() => window.bridge.on((m) => m.step === 'opened' && (window.went = m.text)));
    await b.click(); await page.waitForFunction(() => window.went);
    ok('맥에서는 내려받는 페이지를 엶', (await page.evaluate(() => window.went)).endsWith('/web-studio/releases/latest'));
  }
  version = '0.0.1'; await ask(); await toast.filter({ hasText: '가장 새것' }).waitFor(); ok('최신이면 최신이라고 알려 줌', true);
  down = true; await ask(); await toast.filter({ hasText: '확인하지 못했습니다' }).waitFor(); ok('확인하지 못하면 알려 줌', true);
  ok('오류 없음', !a.errors.length, a.errors.join(' | '));
} catch (e) { ok('끝까지 진행', false, e.message); }
await app.close(); s.close();
console.log(bad ? `${bad}개 실패` : '모두 통과'); process.exit(bad ? 1 : 0);
