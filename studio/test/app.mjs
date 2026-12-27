import { _electron } from 'playwright-core';
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const root = path.join(import.meta.dirname, '..'), require = createRequire(import.meta.url);
/** design: 'page'면 스크롤 페이지 모양으로 바꾸고, 'note'면 처음 모양인 공책 그대로 시작합니다. */
export async function open(env = {}, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zeroin-')), design = 'page') {
  const app = await _electron.launch({ executablePath: require('electron'), args: [root], env: { ...process.env, ZEROIN_HIDE: '1', ZEROIN_NO_OPEN: '1', ZEROIN_USERDATA: `${dir}/user`, ZEROIN_HOME: `${dir}/site`, ...env } });
  const page = await app.firstWindow(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.setDefaultTimeout(8000);
  await page.waitForSelector('body[data-ready], body > p[style]', { timeout: 40000 }).then(async () => { if (!(await page.evaluate(() => document.body.dataset.ready))) throw new Error('시작 오류'); }).catch(async (e) => { const said = await page.locator('body').innerText().catch(() => ''); await app.close(); throw new Error(`편집기가 뜨지 않음: ${errors.join(' | ')} ${said.slice(0, 200)} ${e.message}`); });
  if (design === 'page' && await page.locator('#canvas').isHidden()) {
    await page.click('[data-tab=design]'); await page.locator('label.f', { hasText: '첫 화면과 목록' }).locator('select').selectOption('page'); await page.click('[data-tab=pages]');
    await page.waitForFunction(() => document.getElementById('saved').textContent === '저장됨');
  }
  return { app, page, errors, dir, site: `${dir}/site`, frame: page.frame({ url: /preview\.html/ }) };
}
