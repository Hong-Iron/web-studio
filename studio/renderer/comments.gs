/**
 * 사이트 댓글과 좋아요, 싫어요를 이 구글 시트에 모으는 스크립트입니다.
 * 시트에서 확장 프로그램 > Apps Script를 열어 이 내용을 붙여넣으세요. 그다음 배포 > 새 배포 > 웹 앱으로 배포하세요.
 *   실행 계정: 나   /   액세스 권한: 모든 사용자
 * 댓글을 지우려면 시트에서 그 줄을 지우면 됩니다. 잠시 숨기려면 '숨김' 칸에 아무 글자나 적으세요.
 */
var SHEET = '댓글', HEAD = ['시각', '글', '이름', '댓글', '숨김'];
var VOTES = '좋아요', VOTE_HEAD = ['글', '좋아요', '싫어요'];
var POST = /^(portfolio|sketchbook|comics|writing|page)\/[a-z0-9][a-z0-9-]{0,80}$/;

function open_(name, head) {
  var book = SpreadsheetApp.getActiveSpreadsheet(), s = book.getSheetByName(name);
  if (!s) { s = book.insertSheet(name); s.appendRow(head); s.setFrozenRows(1); }
  return s;
}
function sheet_() { return open_(SHEET, HEAD); }
/** 이 글의 좋아요와 싫어요. line은 시트의 줄 번호이고 아직 없으면 0입니다. */
function votes_(post) {
  var s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(VOTES), rows = s ? s.getDataRange().getValues() : [];
  for (var i = 1; i < rows.length; i++) if (rows[i][0] === post) return { line: i + 1, up: Math.max(0, Number(rows[i][1]) || 0), down: Math.max(0, Number(rows[i][2]) || 0) };
  return { line: 0, up: 0, down: 0 };
}
function vote_(d, post) {
  var to = String(d.vote || ''), was = String(d.was || '');
  if (!/^(up|down|)$/.test(to) || !/^(up|down|)$/.test(was)) return out_({ ok: false, message: '반영하지 못했습니다.' });
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return out_({ ok: false, message: '지금 누르는 사람이 많습니다. 잠시 뒤에 다시 시도해 주세요.' });
  try {
    var memo = CacheService.getScriptCache(), slot = 'v' + Math.floor(Date.now() / 60000), n = Number(memo.get(slot) || 0);
    if (n >= 120) return out_({ ok: false, message: '지금 누르는 사람이 많습니다. 잠시 뒤에 다시 시도해 주세요.' });
    var v = votes_(post), s = open_(VOTES, VOTE_HEAD);
    if (was) v[was] = Math.max(0, v[was] - 1);
    if (to) v[to]++;
    if (v.line) s.getRange(v.line, 2, 1, 2).setValues([[v.up, v.down]]); else s.appendRow([post, v.up, v.down]);
    SpreadsheetApp.flush();
    memo.put(slot, String(n + 1), 120);
    return out_({ ok: true, votes: { up: v.up, down: v.down } });
  } finally { lock.releaseLock(); }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
/** 시트가 수식으로 읽지 않게 앞에 작은따옴표를 붙입니다. */
function safe_(t) { return /^[=+\-@\t]/.test(t) ? "'" + t : t; }
function plain_(t) { return String(t).replace(/^'(?=[=+\-@\t])/, ''); }
function trim_(t, n) { return String(t == null ? '' : t).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, n); }

function doGet(e) {
  var post = String((e && e.parameter && e.parameter.post) || '');
  if (!POST.test(post)) return out_({ ok: true, app: 'web-studio-comments', v: 2, list: [] });
  var rows = sheet_().getDataRange().getValues().slice(1), list = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (r[1] !== post || String(r[4] || '') !== '') continue;
    list.push({ name: plain_(r[2]), text: plain_(r[3]), at: r[0] instanceof Date ? r[0].toISOString() : String(r[0]) });
  }
  var v = votes_(post);
  return out_({ ok: true, app: 'web-studio-comments', v: 2, list: list.slice(-300), votes: { up: v.up, down: v.down } });
}

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, message: '댓글을 읽지 못했습니다.' }); }
  var post = String((d && d.post) || ''), name = trim_(d && d.name, 20), text = trim_(d && d.text, 1000);
  if (!POST.test(post)) return out_({ ok: false, message: '댓글을 달 수 없는 글입니다.' });
  if (typeof d.vote === 'string') return vote_(d, post);
  if (!name || !text) return out_({ ok: false, message: '이름과 댓글을 모두 적어 주세요.' });
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return out_({ ok: false, message: '지금 댓글이 몰리고 있습니다. 잠시 뒤에 다시 시도해 주세요.' });
  try {
    // 누가 보냈는지는 알 수 없으므로, 모두 합쳐 1분에 20개까지만 받습니다.
    var memo = CacheService.getScriptCache(), slot = 'n' + Math.floor(Date.now() / 60000), n = Number(memo.get(slot) || 0);
    if (n >= 20) return out_({ ok: false, message: '지금 댓글이 몰리고 있습니다. 잠시 뒤에 다시 시도해 주세요.' });
    var same = 's' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, post + '\n' + name + '\n' + text, Utilities.Charset.UTF_8));
    if (memo.get(same)) return out_({ ok: false, message: '방금 남긴 댓글과 같습니다.' });
    var at = new Date();
    sheet_().appendRow([at, post, safe_(name), safe_(text), '']);
    memo.put(slot, String(n + 1), 120);
    memo.put(same, '1', 600);
    return out_({ ok: true, item: { name: name, text: text, at: at.toISOString() } });
  } finally { lock.releaseLock(); }
}
