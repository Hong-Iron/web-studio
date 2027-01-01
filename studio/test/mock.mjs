/** 시험용 가짜 GitHub. 진짜 계정이나 저장소는 건드리지 않습니다. */
import http from 'node:http';
import crypto from 'node:crypto';
const sha = (b, t = 'blob') => crypto.createHash('sha1').update(`${t} ${b.length}\0`).update(b).digest('hex');
export function mock({ login = 'Zeroin-Test', foreign = false, scopes = 'repo, workflow' } = {}) {
  const db = { repos: {}, log: [], build: 'success', runs: 0 };
  const make = (name) => { const r = { blobs: new Map(), trees: new Map(), commits: new Map(), pages: null, head: null, runs: [] }; const readme = Buffer.from('# x'); r.blobs.set(sha(readme), readme); r.trees.set('t0', [{ path: 'README.md', mode: '100644', type: 'blob', sha: sha(readme) }]); r.commits.set('c0', { tree: 't0' }); r.head = 'c0'; return (db.repos[name] = r); };
  if (foreign) make(`${login.toLowerCase()}.github.io`);
  const server = http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks)) : null, u = new URL(req.url, 'http://x'), p = u.pathname;
    const send = (s, d, h = {}) => { res.writeHead(s, { 'Content-Type': 'application/json', ...h }); res.end(d === null ? '' : JSON.stringify(d)); };
    db.log.push(`${req.method} ${p}`);
    if (p === '/login/device/code') return send(200, { device_code: 'dev', user_code: 'ABCD-1234', verification_uri: 'https://github.com/login/device', expires_in: 60, interval: 0.2 });
    if (p === '/login/oauth/access_token') return send(200, (db.polls = (db.polls || 0) + 1) < 3 ? { error: 'authorization_pending' } : { access_token: 'good' });
    if (req.headers.authorization !== 'Bearer good') return send(401, { message: 'Bad credentials' });
    if (p === '/user') return send(200, { login }, { 'X-OAuth-Scopes': scopes });
    if (p === '/user/repos') { if (db.repos[body.name]) return send(422, { message: 'exists' }); make(body.name); return send(201, { name: body.name }); }
    const m = p.match(/^\/repos\/([^/]+)\/([^/]+)(.*)$/); if (!m) return send(404, { message: 'Not Found' });
    const r = db.repos[m[2]], rest = m[3], url = () => (r.pages.cname ? `http://${r.pages.cname}/` : `https://${login.toLowerCase()}.github.io/${m[2].endsWith('.github.io') ? '' : `${m[2]}/`}`);
    if (!r) return send(404, { message: 'Not Found' });
    if (!rest) return send(200, { name: m[2] });
    if (rest === '/contents/.zeroin-site') return r.trees.get(r.commits.get(r.head).tree).some((f) => f.path === '.zeroin-site') ? send(200, {}) : send(404, { message: 'Not Found' });
    if (rest === '/pages') { if (req.method === 'GET') return r.pages ? send(200, { ...r.pages, html_url: url() }) : send(404, { message: 'Not Found' }); if (req.method === 'POST') { r.pages = { build_type: body.build_type, cname: null }; return send(201, {}); } if (body.cname === 'taken.kr') return send(400, { message: 'taken' }); if (body.https_enforced && r.pages.cname && !/^(issued|approved)$/.test(r.pages.https_certificate?.state)) return send(404, { message: 'The certificate does not exist yet' }); if (body.cname && db.flaky-- > 0) return send(500, { message: 'x' }); if ('cname' in body && body.cname !== r.pages.cname) r.pages.https_certificate = body.cname && db.dns ? { state: 'new' } : undefined; Object.assign(r.pages, body); return send(204, null); }
    if (rest === '/git/ref/heads/main') return send(200, { object: { sha: r.head } });
    if (rest === '/git/refs/heads/main') { r.head = body.sha; r.runs.unshift({ head_sha: r.head, n: 0, created_at: new Date().toISOString() }); return send(200, {}); }
    if (rest === '/git/blobs') { const b = Buffer.from(body.content, 'base64'); r.blobs.set(sha(b), b); return send(201, { sha: sha(b) }); }
    if (rest.startsWith('/git/blobs/')) return send(200, { content: r.blobs.get(rest.slice(11)).toString('base64') });
    if (rest === '/git/trees') { for (const f of body.tree) if (!r.blobs.has(f.sha)) return send(422, { message: `missing ${f.path}` }); const id = sha(Buffer.from(JSON.stringify(body.tree.map((f) => [f.path, f.sha]).sort())), 'tree'); r.trees.set(id, body.tree); return send(201, { sha: id }); }
    if (rest.startsWith('/git/trees/')) return send(200, { tree: r.trees.get(rest.slice(11)) });
    if (rest === '/git/commits') { const id = sha(Buffer.from(JSON.stringify(body) + Math.random()), 'commit'); r.commits.set(id, { tree: body.tree }); return send(201, { sha: id }); }
    if (rest.startsWith('/git/commits/')) return send(200, { tree: { sha: r.commits.get(rest.slice(13)).tree } });
    if (rest === '/actions/workflows/deploy.yml/dispatches') { r.runs.unshift({ head_sha: r.head, n: 0, created_at: new Date().toISOString() }); return send(204, null); }
    if (rest === '/actions/runs') { const l = r.runs.filter((x) => x.head_sha === u.searchParams.get('head_sha')); l.forEach((x) => x.n++); return send(200, { workflow_runs: l.map((x) => ({ ...x, status: x.n > 2 ? 'completed' : 'in_progress', conclusion: x.n > 2 ? db.build : null, html_url: 'https://github.com/x/y/actions/runs/1' })) }); }
    send(404, { message: 'Not Found' });
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({ db, url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() })));
}
