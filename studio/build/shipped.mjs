/** 이제까지 낸 버전에 들어 있던 견본의 지문을 모읍니다: node build/shipped.mjs v1.0.0 [v1.0.1 ...] */
import { execFileSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';
const root = path.join(import.meta.dirname, '../..'), git = (...a) => execFileSync('git', a, { cwd: root, maxBuffer: 1 << 28 }), out = {};
for (const tag of process.argv.slice(2)) for (const f of git('-c', 'core.quotepath=off', 'ls-tree', '-r', '--name-only', tag, 'site/src/data', 'site/src/content').toString().split('\n').filter((x) => x.endsWith('.json'))) {
  const h = createHash('sha256').update(git('show', `${tag}:${f}`).toString().replace(/\r\n/g, '\n')).digest('hex').slice(0, 24), k = f.slice(5);
  (out[k] ??= []).includes(h) || out[k].push(h);
}
fs.writeFileSync(path.join(import.meta.dirname, '../app/shipped.json'), `${JSON.stringify(out, null, 1)}\n`);
console.log(Object.keys(out).length, '개');
