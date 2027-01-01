/** GitHub 로그인, 저장소 만들기, 올리기, Pages 켜기, 도메인 연결 */
const crypto = require('node:crypto');
const fsp = require('node:fs/promises');
const dns = require('node:dns/promises');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const A = ['185.199.108.153', '185.199.109.153', '185.199.110.153', '185.199.111.153'];
class Problem extends Error { constructor(message, code, link) { super(message); this.code = code; this.link = link; } }

module.exports = function github({ store, state, api = 'https://api.github.com', web = 'https://github.com', clientId, every = 5000 }) {
  let cancel = 0;
  async function call(method, path, body, { token = state.token(), allow = [] } = {}) {
    let res;
    try {
      res = await fetch(api + path, { method, headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'web-studio', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(120000) });
    } catch { throw new Problem('인터넷에 연결되지 않았습니다. 연결을 확인하고 다시 시도해 주세요.', 'OFFLINE'); }
    if (allow.includes(res.status)) return { status: res.status, data: null, headers: res.headers };
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    if (res.ok) return { status: res.status, data, headers: res.headers };
    if (res.status === 401) throw new Problem('GitHub 로그인이 풀렸습니다. 다시 로그인해 주세요.', 'LOGIN');
    if (res.status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(data?.message))) throw new Problem('GitHub 요청이 많아 잠시 제한되었습니다. 몇 분 뒤에 다시 눌러 주세요.', 'LIMIT');
    if (/verif/i.test(data?.message || '')) throw new Problem('GitHub에서 보낸 이메일 인증을 먼저 끝내 주세요.', 'VERIFY', `${web}/settings/emails`);
    throw new Problem(`GitHub에서 요청을 거절했습니다: ${data?.message || res.status}`, `HTTP${res.status}`);
  }
  async function accept(token) {
    const { data, headers } = await call('GET', '/user', null, { token });
    const scopes = (headers.get('x-oauth-scopes') || '').split(/,\s*/);
    for (const s of ['repo', 'workflow']) if (!scopes.includes(s)) throw new Problem(`GitHub 토큰에 ${s} 권한이 빠졌습니다. 권한 두 개(repo, workflow)를 켜고 다시 만들어 주세요.`, 'SCOPE');
    if (state.get().login && state.get().login !== data.login) state.set({ repo: null, head: null, url: null, domain: null });
    state.token(token);
    state.set({ login: data.login });
    return data.login;
  }
  /** 코드 입력 방식 로그인(OAuth 앱 ID가 있을 때) */
  async function device(show) {
    if (!clientId) throw new Problem('코드 로그인을 쓰려면 OAuth 앱 ID가 필요합니다.', 'NOCLIENT');
    const mine = ++cancel;
    const post = async (p, b) => (await fetch(web + p, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).json();
    const d = await post('/login/device/code', { client_id: clientId, scope: 'repo workflow' });
    if (!d.device_code) throw new Problem('GitHub 로그인 코드를 받지 못했습니다. 잠시 뒤에 다시 시도해 주세요.', 'DEVICE');
    show({ code: d.user_code, link: d.verification_uri });
    let gap = (d.interval || 5) * 1000;
    const end = Date.now() + (d.expires_in || 900) * 1000;
    while (Date.now() < end) {
      await wait(gap);
      if (mine !== cancel) throw new Problem('로그인을 취소했습니다.', 'STOP');
      const r = await post('/login/oauth/access_token', { client_id: clientId, device_code: d.device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' });
      if (r.access_token) return accept(r.access_token);
      if (r.error === 'slow_down') gap += 5000;
      else if (r.error !== 'authorization_pending') throw new Problem(r.error === 'access_denied' ? 'GitHub에서 로그인을 허용하지 않았습니다.' : '로그인 코드가 만료되었습니다. 다시 눌러 주세요.', 'DEVICE');
    }
    throw new Problem('로그인 시간이 지났습니다. 다시 눌러 주세요.', 'DEVICE');
  }
  const R = () => `/repos/${state.get().login}/${state.get().repo}`;

  async function ensureRepo() {
    const { login, repo } = state.get();
    if (repo && (await call('GET', R(), null, { allow: [404] })).data) return false;
    for (const name of [`${login.toLowerCase()}.github.io`, 'zeroin', 'zeroin-site', 'zeroin-homepage']) {
      const r = await call('GET', `/repos/${login}/${name}`, null, { allow: [404] });
      if (r.status === 404) {
        await call('POST', '/user/repos', { name, description: 'Zeroin의 사이트', private: false, auto_init: true, has_issues: false, has_wiki: false, has_projects: false });
        state.set({ repo: name, head: null });
        for (let i = 0; i < 10; i++) { if ((await call('GET', `${R()}/git/ref/heads/main`, null, { allow: [404, 409] })).data) break; await wait(Math.min(every, 1000)); }
        return true;
      }
      // 이미 있는 저장소는 이 프로그램이 만든 것일 때만 씁니다. 남의 파일을 덮어쓰지 않습니다.
      if ((await call('GET', `/repos/${login}/${name}/contents/.zeroin-site`, null, { allow: [404] })).data) { state.set({ repo: name, head: null }); return false; }
    }
    throw new Problem('쓸 수 있는 저장소 이름이 없습니다. 제작자에게 알려 주세요.', 'NAME');
  }
  async function ensurePages() {
    const r = await call('GET', `${R()}/pages`, null, { allow: [404] });
    if (!r.data) await call('POST', `${R()}/pages`, { build_type: 'workflow' }, { allow: [409] });
    else if (r.data.build_type !== 'workflow') await call('PUT', `${R()}/pages`, { build_type: 'workflow' });
  }
  const blobSha = (b) => crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
  async function remoteTree() {
    const head = (await call('GET', `${R()}/git/ref/heads/main`)).data.object.sha;
    const tree = (await call('GET', `${R()}/git/commits/${head}`)).data.tree.sha;
    const all = (await call('GET', `${R()}/git/trees/${tree}?recursive=1`)).data.tree;
    return { head, tree, files: all.filter((f) => f.type === 'blob') };
  }
  async function pool(list, n, fn) { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); }

  /** 공개하기: 저장소 준비, 바뀐 파일만 올리기, 사이트가 열릴 때까지 기다리기 */
  async function publish(say, { force = false } = {}) {
    if (!state.token()) throw new Problem('먼저 GitHub에 로그인해 주세요.', 'LOGIN');
    say('repo', 'GitHub 저장소를 준비합니다');
    const made = await ensureRepo();
    await ensurePages();
    const remote = await remoteTree(), known = state.get().head;
    if (!made && !force && remote.head !== known && remote.files.some((f) => f.path === '.zeroin-site')) throw new Problem('다른 컴퓨터에서 공개한 내용이 있습니다. 먼저 가져오거나 이 컴퓨터의 내용으로 덮어쓸 수 있습니다.', 'REMOTE');
    say('upload', '바뀐 파일을 찾습니다');
    const have = new Set(remote.files.map((f) => f.sha)), entries = [], need = [];
    for (const rel of await store.files()) {
      const buf = await fsp.readFile(store.at(rel));
      if (rel.startsWith('src/content/') && JSON.parse(buf).draft) continue; // 임시 저장 글은 올리지 않습니다.
      const sha = blobSha(buf);
      entries.push({ path: rel.normalize('NFC'), mode: '100644', type: 'blob', sha });
      if (!have.has(sha)) { have.add(sha); need.push(rel); }
    }
    let done = 0;
    await pool(need, 4, async (rel) => {
      await call('POST', `${R()}/git/blobs`, { content: (await fsp.readFile(store.at(rel))).toString('base64'), encoding: 'base64' });
      say('upload', `파일을 올립니다 (${++done}/${need.length})`, done / need.length);
    });
    const tree = (await call('POST', `${R()}/git/trees`, { tree: entries })).data.sha;
    let head = remote.head, changed = tree !== remote.tree;
    if (changed) {
      head = (await call('POST', `${R()}/git/commits`, { message: `공개 ${new Date().toLocaleString('ko-KR')}`, tree, parents: [remote.head] })).data.sha;
      await call('PATCH', `${R()}/git/refs/heads/main`, { sha: head });
    }
    state.set({ head });
    if (!changed) { const last = (await call('GET', `${R()}/actions/runs?head_sha=${head}&per_page=1`)).data.workflow_runs[0]; if (!last || (last.status === 'completed' && last.conclusion !== 'success')) await rebuild(); }
    await waitBuild(say, head, changed);
    return finish();
  }
  const rebuild = () => call('POST', `${R()}/actions/workflows/deploy.yml/dispatches`, { ref: 'main' });
  async function waitBuild(say, head, fresh = true, after = 0) {
    say('build', '사이트를 만드는 중입니다. 보통 1~2분 걸립니다');
    const t0 = Date.now();
    for (let i = 0; Date.now() - t0 < Math.max(every * 180, 1000); i++) {
      if (i || fresh) await wait(every);
      const run = (await call('GET', `${R()}/actions/runs?head_sha=${head}&per_page=5`)).data.workflow_runs.find((r) => Date.parse(r.created_at || 0) >= after);
      if (!run || run.status !== 'completed') { say('build', '사이트를 만드는 중입니다. 보통 1~2분 걸립니다', Math.min(0.95, (Date.now() - t0) / 120000)); continue; }
      if (run.conclusion === 'success') return;
      throw new Problem('사이트를 만들다가 멈췄습니다. 다시 공개해 보고 계속 안 되면 아래 기록을 제작자에게 보내 주세요.', 'BUILD', run.html_url);
    }
    throw new Problem('아직 끝나지 않았습니다. 몇 분 뒤에 사이트를 열어 보세요.', 'SLOW', `${web}/${state.get().login}/${state.get().repo}/actions`);
  }
  async function finish() {
    const p = (await call('GET', `${R()}/pages`)).data;
    state.set({ url: p.html_url, domain: p.cname || null, at: new Date().toISOString() });
    return state.get();
  }
  /** 다른 컴퓨터에서 공개한 내용을 이 컴퓨터로 가져옵니다. 있던 파일은 .trash에 남습니다. */
  async function pull(say) {
    if (!state.get().repo) await ensureRepo();
    const remote = await remoteTree(), want = remote.files.filter((f) => store.isOwn(f.path) && !f.path.split('/').includes('..'));
    let n = 0;
    const got = [];
    await pool(want, 4, async (f) => {
      const buf = Buffer.from((await call('GET', `${R()}/git/blobs/${f.sha}`)).data.content, 'base64');
      got.push([f.path, buf]);
      say('pull', `내용을 가져옵니다 (${++n}/${want.length})`, n / want.length);
    });
    const keep = `.trash/${Date.now()}-이전`, names = new Set(want.map((f) => f.path));
    for (const rel of (await store.files()).filter(store.isOwn)) {
      const buf = await fsp.readFile(store.at(rel));
      await store.put(`${keep}/${rel}`, buf);
      const draft = rel.startsWith('src/content/') && JSON.parse(buf).draft;
      if (!names.has(rel) && !draft) await fsp.rm(store.at(rel));
    }
    for (const [rel, buf] of got) await store.put(rel, buf);
    state.set({ head: remote.head });
  }

  /* ---------- 도메인 ---------- */
  const cleanDomain = (d) => String(d).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/\.$/, '');
  function records(domain) {
    const host = `${state.get().login.toLowerCase()}.github.io`, parts = domain.split('.');
    // co.kr, or.kr처럼 두 단계로 끝나는 주소도 최상위 주소로 봅니다.
    const base = parts.length > 2 && /^(co|or|ne|re|pe|go|ac|com|net|org)$/.test(parts.at(-2)) && parts.at(-1).length === 2 ? 3 : 2, apex = parts.length === base;
    return { apex, list: apex ? [...A.map((v) => ({ type: 'A', name: '@', value: v })), { type: 'CNAME', name: 'www', value: host }] : [{ type: 'CNAME', name: parts.slice(0, -base).join('.'), value: host }] };
  }
  async function setDomain(say, raw) {
    const domain = cleanDomain(raw);
    if (domain && !/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]+)$/.test(domain)) throw new Problem('올바른 도메인 형식이 아닙니다. 예: zeroin.kr (한글 도메인은 xn-- 로 시작하는 주소로 넣어 주세요.)', 'DOMAIN');
    if (!state.get().url) throw new Problem('먼저 사이트를 한 번 공개해 주세요.', 'FIRST');
    say('domain', 'GitHub에 도메인을 등록합니다');
    try { await call('PUT', `${R()}/pages`, { cname: domain || null, build_type: 'workflow' }); }
    catch (e) { if (e.code === 'HTTP400' || e.code === 'HTTP409' || e.code === 'HTTP422') throw new Problem('이 도메인은 다른 GitHub 사이트에서 이미 쓰고 있거나 사용할 수 없습니다.', 'TAKEN'); throw e; }
    // GitHub는 도메인을 등록할 때 DNS를 보고 인증서를 신청합니다. 그때 DNS가 맞았는지 적어 둡니다.
    state.set({ secure: false, asked: domain && (await look(domain)).ready ? Date.now() : 0 });
    const after = Date.now() - 60000;
    await rebuild();
    await waitBuild(say, state.get().head, true, after);
    return finish();
  }
  async function look(domain, resolver = dns) {
    const { apex, list } = records(domain), host = list.at(-1).value;
    const ask = async (f) => { try { return await f(); } catch { return []; } };
    const a = await ask(() => resolver.resolve4(domain)), c = apex ? await ask(() => resolver.resolveCname(`www.${domain}`)) : await ask(() => resolver.resolveCname(domain));
    const rows = list.map((r) => ({ ...r, ok: r.type === 'A' ? a.includes(r.value) : c.map((x) => x.toLowerCase().replace(/\.$/, '')).includes(host) }));
    const extra = apex ? a.filter((x) => !A.includes(x)) : [];
    const ready = apex ? A.every((x) => a.includes(x)) && !extra.length : rows.every((r) => r.ok);
    return { rows, extra, ready };
  }
  /** 인증서 신청이 시작되지 않았거나 실패했으면 도메인을 뺐다가 다시 등록해 새로 신청하게 합니다. 한 시간에 한 번만 합니다. */
  async function renewCert(domain, p) {
    const on = p.cname === domain, cert = p.https_certificate?.state, going = cert && !/^(errored|bad_authz|authorization_revoked|dns_changed)$/.test(cert);
    if (on && (going || Date.now() - (state.get().asked || 0) < 3600000)) return false;
    const put = (cname) => call('PUT', `${R()}/pages`, { cname, build_type: 'workflow' });
    if (on) await put(null);
    for (let i = 0; ; i++) {
      try { await put(domain); break; }
      catch (e) { if (i === 3) throw new Problem("도메인을 다시 등록하지 못했습니다. 잠시 뒤에 '연결 확인'을 다시 눌러 주세요.", 'AGAIN'); await wait(every); }
    }
    state.set({ asked: Date.now() });
    await rebuild().catch(() => {});
    return true;
  }
  async function checkDomain(resolver = dns) {
    const { domain } = state.get();
    if (!domain) return null;
    const { rows, extra, ready } = await look(domain, resolver);
    let secure = !!state.get().secure, again = false;
    if (ready && !secure) {
      const p = (await call('GET', `${R()}/pages`)).data, r = p.cname === domain && (await call('PUT', `${R()}/pages`, { https_enforced: true }, { allow: [400, 404, 409, 422] }));
      if (r && r.status < 300) { secure = true; state.set({ secure: true }); await finish(); }
      else again = await renewCert(domain, p);
    }
    return { domain, rows, extra, ready, secure, again };
  }
  return { accept, device, stop: () => ++cancel, publish, pull, setDomain, checkDomain, records: () => (state.get().domain ? records(state.get().domain) : null), newTokenUrl: `${web}/settings/tokens/new?description=Zeroin%20%EC%9E%91%EC%97%85%EC%8B%A4&scopes=repo,workflow`, hasDevice: !!clientId, Problem };
};
