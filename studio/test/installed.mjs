/** 윈도우 설치 파일을 조용히 설치하고, 켜지는지와 새 버전으로 스스로 바뀌는지 봅니다: node test/installed.mjs 설치파일.exe 다음버전폴더 */
import { chromium } from 'playwright-core';
import { execFileSync, spawn } from 'node:child_process';
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
if (process.platform !== 'win32') { console.log('윈도우에서만 돌립니다.'); process.exit(0); }
const setup = path.resolve(process.argv[2]), exe = path.join(process.env.LOCALAPPDATA, 'Programs/web-studio/Web Studio.exe');
let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'PASS' : 'FAIL', n, v ? '' : x); if (!v) bad++; };
execFileSync(setup, ['/S'], { stdio: 'inherit' });
for (let i = 0; i < 90 && !fs.existsSync(exe); i++) await new Promise((k) => setTimeout(k, 1000));
ok('설치됨', fs.existsSync(exe), `${path.dirname(path.dirname(exe))}: ${fs.readdirSync(path.dirname(path.dirname(exe)), { withFileTypes: true }).map((x) => x.name)}`);
const next = process.argv[3] && path.resolve(process.argv[3]), wait = (ms) => new Promise((k) => setTimeout(k, ms));
if (next) {
  // 진짜 저장소 대신 이 컴퓨터에 둔 다음 버전을 보게 합니다.
  const s = http.createServer((q, r) => { const f = path.join(next, path.basename(decodeURIComponent(new URL(q.url, 'http://x').pathname))); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } const size = fs.statSync(f).size, m = /bytes=(\d+)-(\d*)$/.exec(q.headers.range || ''), a = m ? Number(m[1]) : 0, b = m && m[2] ? Number(m[2]) : size - 1; r.writeHead(m ? 206 : 200, { 'Content-Length': b - a + 1, ...(m && { 'Content-Range': `bytes ${a}-${b}/${size}` }) }); fs.createReadStream(f, { start: a, end: b }).pipe(r); });
  await new Promise((k) => s.listen(8765, '127.0.0.1', k));
  fs.writeFileSync(path.join(path.dirname(exe), 'resources/app-update.yml'), 'provider: generic\nurl: http://127.0.0.1:8765\nupdaterCacheDirName: web-studio-updater\n');
}
const version = () => execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Item '${exe}').VersionInfo.ProductVersion`]).toString().trim();
const p = spawn(exe, ['--remote-debugging-port=9333'], { stdio: 'inherit' });
let b; for (let i = 0; i < 60 && !b; i++) { await new Promise((k) => setTimeout(k, 1000)); b = await chromium.connectOverCDP('http://127.0.0.1:9333').catch(() => null); }
ok('켜짐', !!b);
if (b) {
  let page; for (let i = 0; i < 60 && !page; i++) { page = b.contexts()[0].pages().find((x) => x.url().startsWith('zeroin:')); if (!page) await wait(1000); }
  if (!page) { ok('창이 뜸', false); p.kill(); process.exit(1); }
  await page.waitForSelector('body[data-ready]', { timeout: 60000 }).catch(() => {});
  ok('사이트가 화면에 뜸', await page.evaluate(() => document.body.dataset.ready === '1'), await page.evaluate(() => document.body.innerText.slice(0, 300)));
  ok('이름', (await page.title()) === 'Web Studio');
  ok('공책이 보임', await page.locator('#book').isVisible());
  const fonts = await page.frame({ url: /note\.html/ }).evaluate(async () => { const used = [...new Set([...document.querySelectorAll('body *')].filter((e) => e.textContent.trim()).map((e) => getComputedStyle(e).fontFamily.split(',')[0]))]; const got = await Promise.all(used.map((f) => document.fonts.load(`16px ${f}`, '가A').then((l) => [f, l.length, l.every((x) => x.status === 'loaded')], (e) => [f, 0, e.message]))); return got; });
  ok('글꼴', fonts.some((f) => f[1]) && fonts.every((f) => !f[1] || f[2] === true), JSON.stringify(fonts));
  await page.screenshot({ path: 'studio/dist/web-studio-windows-screen.png' });
  if (next) try {
    const b1 = page.locator('[data-do=update]'), was = version();
    await b1.filter({ hasText: '99.0.0 받기' }).waitFor({ timeout: 30000 }); ok('새 버전을 알려 줌', true);
    await page.screenshot({ path: 'studio/dist/web-studio-windows-update.png' });
    await b1.click(); await b1.filter({ hasText: '재시작 후 설치하기' }).waitFor({ timeout: 180000 }); ok('새 버전을 내려받음', true);
    await b1.click().catch(() => {});
    let now = was; for (let i = 0; i < 120 && !now.startsWith('99.'); i++) { await wait(1000); try { now = version(); } catch {} }
    ok('새 버전으로 바뀜', now.startsWith('99.'), `${was} -> ${now}`);
    let up = ''; for (let i = 0; i < 40 && !up.includes('Web Studio.exe'); i++) { await wait(1000); up = execFileSync('tasklist', ['/FI', 'IMAGENAME eq Web Studio.exe']).toString(); }
    ok('다시 켜짐', up.includes('Web Studio.exe'));
  } catch (e) { ok('업데이트', false, e.message.split('\n')[0]); }
}
ok('사이트 폴더', fs.existsSync(path.join(os.homedir(), 'Zeroin 사이트/src/data/common.json')));
ok('바탕 화면 아이콘', [os.homedir(), process.env.PUBLIC].some((d) => fs.existsSync(path.join(d, 'Desktop/Web Studio.lnk'))));
p.kill(); process.exit(bad ? 1 : 0);
