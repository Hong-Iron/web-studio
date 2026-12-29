/** 댓글 스크립트 시험. 구글 시트 대신 흉내 낸 시트를 씁니다: node test/talk.mjs */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createHash } from 'node:crypto';
let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'PASS' : 'FAIL', n, v ? '' : x); if (!v) bad++; };
const book = {}, memo = {}; let free = true, let_ = 0;
const sheet = () => { const rows = []; return { rows, appendRow: (r) => rows.push(r.map((x) => (typeof x === 'string' && x[0] === "'" ? x.slice(1) : x))), raw: [], setFrozenRows() {}, getDataRange: () => ({ getValues: () => rows.map((r) => [...r]) }), getRange: (l, c, h, w) => ({ setValues: (v) => { for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) rows[l - 1 + i][c - 1 + j] = v[i][j]; } }) }; };
const ctx = vm.createContext({ Date, JSON, String, Number, Math,
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => book[n] || null, insertSheet: (n) => (book[n] = sheet()) }), flush() {} },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) },
  LockService: { getScriptLock: () => ({ tryLock: () => free, releaseLock: () => let_++ }) },
  CacheService: { getScriptCache: () => ({ get: (k) => memo[k] ?? null, put: (k, v) => { memo[k] = v; } }) },
  Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (_a, t) => createHash('sha256').update(t).digest(), base64Encode: (b) => b.toString('base64') } });
vm.runInContext(fs.readFileSync(path.join(import.meta.dirname, '../renderer/comments.gs'), 'utf8'), ctx);
const send = (o) => JSON.parse(ctx.doPost({ postData: { contents: typeof o === 'string' ? o : JSON.stringify(o) } }).t), get = (post) => JSON.parse(ctx.doGet({ parameter: { post } }).t), post = 'writing/sample-1';
ok('확인용 질문에 답함', get('check').app === 'web-studio-comments' && !book['댓글']);
let r = send({ post, name: ' 지나가던 사람 ', text: '잘 봤습니다\n또 올게요' }); ok('댓글 남기기', r.ok && r.item.name === '지나가던 사람', JSON.stringify(r));
ok('그 글의 댓글만 나옴', get(post).list.length === 1 && get('writing/sample-2').list.length === 0 && get(post).list[0].text === '잘 봤습니다\n또 올게요', JSON.stringify(get(post)));
r = send({ post, name: '=SUM(A1)', text: '=IMPORTXML("x")' }); const got = get(post).list.at(-1); ok('수식이 글자로만 저장됨', r.ok && got.name === '=SUM(A1)' && got.text.startsWith('=IMPORT'), JSON.stringify(got));
ok('앞에 따옴표를 붙여 저장함', ctx.safe_('=1') === "'=1" && ctx.safe_('안녕') === '안녕');
ok('같은 댓글 두 번 막기', send({ post, name: '지나가던 사람', text: '잘 봤습니다\n또 올게요' }).ok === false);
ok('빈 댓글, 없는 글, 깨진 요청 막기', [{ post, name: '', text: 'x' }, { post, name: 'x', text: '  ' }, { post: '../x', name: 'x', text: 'x' }, 'zz', 'null'].every((x) => send(x).ok === false));
r = send({ post, name: '가'.repeat(99), text: '나'.repeat(5000) }); ok('길이 자르기', r.item.name.length === 20 && r.item.text.length === 1000);
book['댓글'].rows[1][4] = 'x'; ok('숨긴 댓글은 안 나옴', !get(post).list.some((x) => x.name === '지나가던 사람'));
free = false; ok('몰릴 때 기다리라고 알림', send({ post, name: 'a', text: 'b' }).ok === false); free = true;
let last; for (let i = 0; i < 25; i++) last = send({ post, name: 'n', text: `t${i}` }); ok('1분에 20개까지', !last.ok && get(post).list.length <= 20, String(get(post).list.length));
const tap = (vote, was = '', p = 'comics/a') => send({ post: p, vote, was }), count = (p = 'comics/a') => JSON.stringify(get(p).votes);
ok('아직 아무도 안 눌렀을 때', count() === '{"up":0,"down":0}' && !book['좋아요'] && get('check').v === 2, count());
r = tap('up'); tap('up'); ok('좋아요 세기', r.ok && r.votes.up === 1 && count() === '{"up":2,"down":0}', count());
tap('down', 'up'); ok('싫어요로 바꾸기', count() === '{"up":1,"down":1}', count()); tap('', 'down'); ok('취소하기', count() === '{"up":1,"down":0}', count());
tap('', 'up'); tap('', 'up'); ok('0보다 작아지지 않음', count() === '{"up":0,"down":0}', count()); tap('up', '', 'comics/b'); ok('작품마다 따로 셈', count('comics/b') === '{"up":1,"down":0}' && count() === '{"up":0,"down":0}' && book['좋아요'].rows.length === 3);
ok('이상한 값 막기', !tap('constructor').ok && !tap('up', 'x').ok && !tap('up', '', '../x').ok && send({ post: 'comics/a', name: 'x', vote: 5 }).ok === false);
free = false; ok('몰릴 때 좋아요도 기다리라고 알림', !tap('up').ok); free = true; for (let i = 0; i < 130; i++) last = tap('up'); ok('1분에 120번까지', !last.ok && get('comics/a').votes.up <= 120, count());
ok('잠금을 늘 풀어 줌', let_ > 0);
process.exit(bad ? 1 : 0);
