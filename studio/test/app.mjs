import { _electron } from 'playwright-core';
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const root = path.join(import.meta.dirname, '..'), require = createRequire(import.meta.url);
export async function open(env = {}, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zeroin-'))) {
  const app = await _electron.launch({ executablePath: require('electron'), args: [root], env: { ...process.env, ZEROIN_HIDE: '1', ZEROIN_NO_OPEN: '1', ZEROIN_USERDATA: `${dir}/user`, ZEROIN_HOME: `${dir}/site`, ...env } });
  const page = await app.firstWindow(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.setDefaultTimeout(8000);
  await page.waitForSelector('body[data-ready]', { timeout: 20000 });
  return { app, page, errors, dir, site: `${dir}/site`, frame: page.frame({ url: /preview\.html/ }) };
}
