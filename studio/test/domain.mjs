/** 도메인 인증서를 다시 신청하는지 시험 (가짜 GitHub, 가짜 DNS): node test/domain.mjs */
import { createRequire } from 'node:module'; import { mock } from './mock.mjs';
const github = createRequire(import.meta.url)('../app/github.cjs'), D = 'zeroin.kr', HOUR = 3600000;
let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'PASS' : 'FAIL', n, v ? '' : x); if (!v) bad++; };
const good = { resolve4: async () => ['185.199.108.153', '185.199.109.153', '185.199.110.153', '185.199.111.153'], resolveCname: async () => ['zeroin-test.github.io'] }, none = { resolve4: async () => [], resolveCname: async () => [] };
const m = await mock(), name = 'zeroin-test.github.io';
await fetch(`${m.url}/user/repos`, { method: 'POST', headers: { Authorization: 'Bearer good' }, body: JSON.stringify({ name }) });
const r = m.db.repos[name];
const start = (pages, more = {}) => {
  let s = { login: 'Zeroin-Test', repo: name, domain: D, url: `http://${D}/`, secure: false, ...more };
  r.pages = { build_type: 'workflow', cname: D, ...pages }; m.db.log.length = 0; m.db.flaky = 0; m.db.dns = true;
  const state = { get: () => s, set: (x) => { s = { ...s, ...x }; }, token: () => 'good' };
  return { gh: github({ store: {}, state, api: m.url, every: 20 }), state, puts: () => m.db.log.filter((l) => l.startsWith('PUT') && l.endsWith('/pages')).length };
};
try {
  let t = start({}), v = await t.gh.checkDomain(none);
  ok('DNS가 아직이면 건드리지 않음', !v.ready && !v.again && t.puts() === 0);
  v = await t.gh.checkDomain(good); ok('인증서가 없으면 다시 등록', v.again && !v.secure && r.pages.cname === D && r.pages.https_certificate?.state === 'new' && t.state.get().domain === D, JSON.stringify([v.again, r.pages]));
  const n = t.puts(); v = await t.gh.checkDomain(good); ok('신청한 뒤에는 기다림', !v.again && t.puts() === n + 1);
  r.pages.https_certificate = { state: 'approved' }; v = await t.gh.checkDomain(good); ok('인증서가 나오면 보안 연결을 켬', v.secure && r.pages.https_enforced === true);
  t = start({}, { asked: Date.now() - HOUR / 2 }); v = await t.gh.checkDomain(good); ok('한 시간이 안 됐으면 기다림', !v.again && r.pages.cname === D);
  t = start({}, { asked: Date.now() - HOUR * 2 }); v = await t.gh.checkDomain(good); ok('한 시간이 지났으면 다시 신청', v.again);
  t = start({ https_certificate: { state: 'errored' } }); v = await t.gh.checkDomain(good); ok('신청이 실패했으면 다시 신청', v.again && r.pages.https_certificate.state === 'new');
  t = start({ https_certificate: { state: 'authorization_pending' } }); v = await t.gh.checkDomain(good); ok('진행 중인 신청은 그대로 둠', !v.again && r.pages.https_certificate.state === 'authorization_pending');
  t = start({}); m.db.flaky = 2; v = await t.gh.checkDomain(good); ok('등록이 잠깐 실패해도 다시 시도', v.again && r.pages.cname === D);
  t = start({}); m.db.flaky = 99; const e = await t.gh.checkDomain(good).catch((x) => x); ok('끝내 실패하면 알려 줌', /다시 등록하지 못했습니다/.test(e.message) && !e.link && t.state.get().domain === D, e.message);
  m.db.flaky = 0; v = await t.gh.checkDomain(good); ok('다음 확인 때 도메인을 되살림', v.again && !v.secure && r.pages.cname === D);
} catch (e) { ok('시험 중단', false, e.stack); }
m.close(); process.exit(bad ? 1 : 0);
