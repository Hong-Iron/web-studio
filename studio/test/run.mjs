import { spawn } from 'node:child_process';
import os from 'node:os';
// 코어가 적은 컴퓨터에서 한꺼번에 돌리면 느려져서 엉뚱하게 실패하므로 세 개씩 돌립니다.
const left = ['note', 'edit', 'publish', 'update', 'notebook', 'talk', 'domain'], codes = [], one = (n) => new Promise((ok) => spawn(process.execPath, [`${import.meta.dirname}/${n}.mjs`], { stdio: 'inherit' }).on('exit', (c) => { if (c) console.log(`FAIL ${n} 시험이 끝까지 돌지 못했거나 실패가 있음 (${c})`); codes.push(c); ok(); }));
await Promise.all(Array.from({ length: os.availableParallelism() < 6 ? 3 : 6 }, async () => { while (left.length) await one(left.shift()); }));
process.exit(codes.some((c) => c !== 0) ? 1 : 0);
