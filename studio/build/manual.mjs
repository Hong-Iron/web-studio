/** README.md의 사용법 부분으로 프로그램 안의 사용 설명서(사용-설명서.html)를 만듭니다: npm run manual */
import { marked } from 'marked'; import fs from 'node:fs'; import path from 'node:path';
const root = path.join(import.meta.dirname, '../..'), css = fs.readFileSync(path.join(root, '도메인-등록-가이드.html'), 'utf8').match(/<style>[\s\S]*?<\/style>/)[0];
const text = fs.readFileSync(path.join(root, 'README.md'), 'utf8').split('<!-- 여기까지가')[0].replace(/^# .*$/m, '');
const body = marked.parse(text).replace(/src="(docs\/[^"]+)"/g, (_, f) => `src="data:image/png;base64,${fs.readFileSync(path.join(root, f)).toString('base64')}"`).replace(/<table>/g, '<div class="t"><table>').replace(/<\/table>/g, '</table></div>');
fs.writeFileSync(path.join(root, '사용-설명서.html'), `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Web Studio 사용 설명서</title>${css}</head><body><main><header><h1>Web Studio 사용 설명서</h1></header>${body}</main></body></html>\n`);
