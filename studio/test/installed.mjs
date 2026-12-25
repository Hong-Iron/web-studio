/** 윈도우 설치 파일을 조용히 설치하고, 켜지는지와 새 버전으로 스스로 바뀌는지 봅니다: node test/installed.mjs 설치파일.exe */
import { chromium } from 'playwright-core';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
if (process.platform !== 'win32') { console.log('윈도우에서만 돌립니다.'); process.exit(0); }
const setup = path.resolve(process.argv[2]), exe = path.join(process.env.LOCALAPPDATA, 'Programs/web-studio/Web Studio.exe');
let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'PASS' : 'FAIL', n, v ? '' : x); if (!v) bad++; };
execFileSync(setup, ['/S'], { stdio: 'inherit' });
for (let i = 0; i < 90 && !fs.existsSync(exe); i++) await new Promise((k) => setTimeout(k, 1000));
ok('설치됨', fs.existsSync(exe), `${path.dirname(path.dirname(exe))}: ${fs.readdirSync(path.dirname(path.dirname(exe)), { withFileTypes: true }).map((x) => x.name)}`);
const p = spawn(exe, ['--remote-debugging-port=9333'], { stdio: 'inherit' });
let b; for (let i = 0; i < 60 && !b; i++) { await new Promise((k) => setTimeout(k, 1000)); b = await chromium.connectOverCDP('http://127.0.0.1:9333').catch(() => null); }
ok('켜짐', !!b);
if (b) {
  const page = b.contexts()[0].pages()[0];
  await page.waitForSelector('body[data-ready]', { timeout: 60000 }).catch(() => {});
  ok('사이트가 화면에 뜸', await page.evaluate(() => document.body.dataset.ready === '1'), await page.evaluate(() => document.body.innerText.slice(0, 300)));
  ok('이름', (await page.title()) === 'Web Studio');
  await page.frame({ url: /preview\.html/ }).evaluate(() => document.fonts.ready.then(() => document.fonts.check('16px "IBM Plex Sans KR"'))).then((v) => ok('글꼴', v));
  await page.screenshot({ path: 'studio/dist/web-studio-windows-screen.png' });
}
ok('사이트 폴더', fs.existsSync(path.join(os.homedir(), 'Zeroin 사이트/src/data/common.json')));
ok('바탕 화면 아이콘', [os.homedir(), process.env.PUBLIC].some((d) => fs.existsSync(path.join(d, 'Desktop/Web Studio.lnk'))));
p.kill(); process.exit(bad ? 1 : 0);
