import { spawn } from 'node:child_process';
const codes = await Promise.all(['edit', 'publish', 'update'].map((n) => new Promise((ok) => spawn(process.execPath, [`${import.meta.dirname}/${n}.mjs`], { stdio: 'inherit' }).on('exit', ok))));
process.exit(codes.some(Boolean) ? 1 : 0);
