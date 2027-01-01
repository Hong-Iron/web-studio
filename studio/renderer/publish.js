/** GitHub 로그인, 공개하기, 도메인 연결 창 */
import { S, flush } from './state.js';
import { h, dialog, toast, confirmBox } from './ui.js';

const api = window.studio;
let hear = () => {};
export const said = (m) => hear(m);
const swap = (box, ...kids) => box.replaceChildren(...kids.flat(9).filter(Boolean));
const err = (e) => h('p', { class: 'note bad', role: 'alert' }, e.message);
export let reload = async () => {};
export const onReload = (f) => (reload = f);

function loginView(box, done) {
  const wrong = h('div'), token = h('input', { type: 'password', name: 'token', autocomplete: 'off', placeholder: 'ghp_로 시작하는 토큰 붙여넣기' });
  const ok = (s) => { S.status = s; done(); };
  const paste = [
    h('p', {}, h('strong', {}, '2. GitHub 토큰을 만들어 붙여넣어 주세요')),
    h('p', {}, "아래 버튼을 누르면 필요한 항목이 채워진 GitHub 화면이 열립니다. 기간(Expiration)을 고르고 맨 아래 초록 버튼 'Generate token'을 누른 뒤 나온 토큰을 복사해 오세요. 한 번만 하면 됩니다."),
    h('button', { onclick: () => api.open('token') }, '토큰 만드는 화면 열기'),
    h('form', { style: 'padding:0', onsubmit: async (e) => { e.preventDefault(); const b = e.submitter; b.disabled = true; try { ok(await api.loginToken(token.value)); } catch (x) { swap(wrong, err(x)); b.disabled = false; } } }, h('label', { class: 'f' }, h('span', {}, '복사한 토큰'), token), h('button', { class: 'main', type: 'submit' }, '연결하기')),
  ];
  const device = [
    h('p', {}, h('strong', {}, '2. GitHub에 로그인해 주세요')),
    h('button', { class: 'main', onclick: async (e) => { e.target.disabled = true; hear = (m) => { if (m.step === 'code') swap(wrong, h('p', {}, '열린 화면에 이 코드를 입력하고 초록 버튼을 눌러 주세요. 끝나면 자동으로 넘어갑니다.'), h('div', { class: 'code' }, m.code)); }; try { ok(await api.loginDevice()); } catch (x) { if (x.code !== 'STOP') swap(wrong, err(x)); e.target.disabled = false; } } }, 'GitHub로 로그인'),
  ];
  swap(box, h('h1', {}, 'GitHub 연결하기'), h('p', {}, 'GitHub는 사이트 파일을 보관하고 무료로 공개해 주는 곳입니다. 처음 한 번만 연결하면 다음부터는 공개하기만 누르면 됩니다.'), h('p', {}, h('strong', {}, '1. 계정이 없다면 가입해 주세요')), h('button', { onclick: () => api.open('signup') }, 'GitHub 가입 화면 열기'), S.status.device ? device : paste, wrong);
}
function progress(box, title, steps, run, done) {
  const lis = Object.fromEntries(steps.map(([k, t]) => [k, h('li', {}, t)])), bar = h('progress', { max: '1' }), note = h('p', { role: 'status' }), keys = steps.map(([k]) => k);
  swap(box, h('h1', {}, title), h('ul', { class: 'steps' }, Object.values(lis)), bar, note);
  hear = (m) => { const i = keys.indexOf(m.step); if (i < 0) return; keys.forEach((k, j) => (lis[k].className = j < i ? 'done' : j === i ? 'now' : '')); note.textContent = m.text; if (m.part === undefined) bar.removeAttribute('value'); else bar.value = m.part; };
  return run().then((s) => { if (s) S.status = s; done(s); });
}
const foot = (...b) => h('div', { class: 'end' }, b);

export function publish() {
  return dialog((close) => {
    const box = h('div', { class: 'body' }), samples = Object.values(S.docs).filter((d) => d.sample && !d.draft).length;
    const start = () => {
      if (!S.status.loggedIn) return loginView(box, start);
      const first = !S.status.url;
      swap(box, h('h1', {}, first ? '사이트 공개하기' : '바뀐 내용 공개하기'), h('p', {}, first ? 'GitHub 저장소 만들기, 파일 올리기, 사이트 열기까지 자동으로 합니다. 처음에는 2~3분 걸립니다.' : `${S.status.url} 에 반영합니다. 1~2분 걸립니다.`), h('p', { class: 'note' }, '올린 내용은 누구나 볼 수 있습니다. 임시 저장한 작품은 올리지 않지만 그 안에 쓴 그림 파일은 GitHub 저장소에 함께 올라갑니다.'), samples > 0 && h('p', { class: 'note' }, `예시 ${samples}개도 함께 공개됩니다. 빼려면 페이지 목록 아래의 '예시 모두 지우기'를 먼저 눌러 주세요.`), foot(h('button', { onclick: () => close() }, '닫기'), h('button', { class: 'main', 'data-do': 'start', onclick: () => run() }, '공개 시작')));
    };
    const run = async (o) => {
      try {
        await flush();
        await progress(box, '공개하는 중', [['repo', 'GitHub 저장소 준비'], ['upload', '파일 올리기'], ['build', '사이트 만들기']], () => api.publish(o), (s) => {
          swap(box, h('h1', {}, '공개했습니다'), h('p', {}, '브라우저에서 사이트를 열었습니다. 예전 화면이 보이면 새로고침해 주세요.'), h('div', { class: 'code', style: 'font-size:17px;letter-spacing:0' }, s.url), foot(!s.domain && h('button', { onclick: () => { close(); domain(); } }, '내 도메인 연결하기'), h('button', { onclick: () => api.open('site') }, '사이트 열기'), h('button', { class: 'main', onclick: () => close() }, '닫기')));
        });
      } catch (e) {
        if (e.code === 'LOGIN' || e.code === 'SCOPE') { S.status.loggedIn = false; return loginView(box, start); }
        swap(box, h('h1', {}, '공개하지 못했습니다'), err(e), foot(e.link && h('button', { onclick: () => api.open(e.link) }, '자세한 기록 보기'), h('button', { onclick: () => close() }, '닫기'), e.code === 'REMOTE' ? [h('button', { 'data-do': 'force', onclick: () => run({ force: true }) }, '이 컴퓨터 내용으로 덮어쓰기'), h('button', { class: 'main', 'data-do': 'pull', onclick: () => { close(); pull(); } }, '공개된 내용 가져오기')] : h('button', { class: 'main', onclick: () => run() }, '다시 하기')));
      }
    };
    start();
    return box;
  }).then(() => { hear = () => {}; api.loginStop(); });
}
export async function pull() {
  if (!(await confirmBox('공개된 내용 가져오기', '이 컴퓨터의 내용을 공개된 사이트의 내용으로 바꿉니다. 지금 내용은 사이트 폴더의 .trash에 복사해 둡니다.', '가져오기'))) return;
  await flush();
  await dialog((close) => { const box = h('div', { class: 'body' }); progress(box, '가져오는 중', [['pull', '내용 가져오기']], () => api.pull(), async () => { await reload(); close(); toast('공개된 내용을 가져왔습니다.'); }).catch((e) => swap(box, h('h1', {}, '가져오지 못했습니다'), err(e), foot(h('button', { onclick: () => close() }, '닫기')))); return box; });
}
export function login() { return dialog((close) => { const box = h('div', { class: 'body' }); loginView(box, () => { close(); toast(`GitHub에 연결했습니다: ${S.status.login}`); }); return box; }).then(() => { hear = () => {}; api.loginStop(); }); }
export async function logout() { if (await confirmBox('GitHub 로그아웃', '이 컴퓨터에 저장한 GitHub 토큰을 지웁니다. 공개된 사이트는 그대로 있습니다.', '로그아웃')) S.status = await api.logout(); }
export function domain() {
  return dialog((close) => {
    const box = h('div', { class: 'body' }), guide = h('button', { onclick: () => api.guide() }, '도메인 등록 가이드 보기');
    const ask = () => {
      const input = h('input', { type: 'text', name: 'domain', placeholder: '예: zeroin.kr', required: true, value: S.status.domain || '' });
      swap(box, h('h1', {}, '내 도메인 연결하기'), !S.status.url ? h('p', { class: 'note' }, '먼저 공개하기를 한 번 해 주세요. 그다음에 도메인을 연결할 수 있습니다.') : [h('p', {}, '도메인은 직접 구매해야 합니다. 아직 없다면 가이드의 1번부터 따라 해 주세요.'), h('form', { style: 'padding:0', onsubmit: (e) => { e.preventDefault(); save(input.value); } }, h('label', { class: 'f' }, h('span', {}, '구매한 도메인'), input), foot(guide, h('button', { type: 'button', onclick: () => close() }, '닫기'), h('button', { class: 'main', type: 'submit' }, '연결하기')))], !S.status.url && foot(guide, h('button', { onclick: () => close() }, '닫기')));
    };
    const save = async (v) => { try { await progress(box, '도메인을 연결하는 중', [['domain', 'GitHub에 등록하기'], ['build', '사이트 다시 만들기']], () => api.setDomain(v), () => (S.status.domain ? table() : ask())); } catch (e) { ask(); box.append(err(e)); } };
    const table = async () => {
      const list = S.status.records.list, state = h('div'), body = h('tbody');
      const rows = (l) => body.replaceChildren(...l.map((r) => h('tr', {}, h('td', {}, r.type), h('td', {}, r.name), h('td', { style: 'user-select:all' }, r.value), h('td', {}, h('button', { onclick: () => { navigator.clipboard.writeText(r.value).then(() => toast('복사했습니다.')); } }, '복사')), h('td', {}, r.ok === undefined ? '' : r.ok ? '확인됨' : '확인 전'))));
      rows(list);
      const check = h('button', { class: 'main', 'data-do': 'check', onclick: async () => {
        check.disabled = true; swap(state, h('p', {}, '확인하는 중입니다'));
        try { const r = await api.checkDomain(); rows(r.rows); swap(state, r.ready ? h('p', { class: 'note' }, r.secure ? `연결되었습니다. https://${r.domain}에서 열립니다.` : `도메인은 연결되었습니다. ${r.again ? '보안 인증서가 나오지 않아 GitHub에 다시 신청했습니다.' : 'GitHub에서 보안 연결(https)을 준비하고 있습니다.'} 한 시간쯤 뒤에 '연결 확인'을 다시 눌러 주세요. 그전까지는 사이트가 열리지 않을 수 있습니다.`) : h('p', { class: 'note bad' }, r.extra.length ? `다른 곳을 가리키는 A 레코드가 남아 있습니다. 지워 주세요: ${r.extra.join(', ')}` : "'확인 전'인 항목을 도메인을 구매한 곳에 똑같이 입력했는지 확인해 주세요. 입력한 뒤 길게는 하루까지 걸립니다.")); if (r.secure) S.status.url = `https://${r.domain}/`; } catch (e) { swap(state, err(e)); }
        check.disabled = false; } }, '연결 확인');
      swap(box, h('h1', {}, `${S.status.domain} 연결`), h('p', {}, '도메인을 구매한 곳의 DNS 설정 화면에 아래 항목을 그대로 입력해 주세요. 원래 있던 A, CNAME 항목은 지웁니다.'), h('table', {}, h('thead', {}, h('tr', {}, ['종류', '이름(호스트)', '값', '', '상태'].map((t) => h('th', {}, t)))), body), state, foot(guide, h('button', { onclick: ask }, '도메인 바꾸기'), h('button', { class: 'bad', onclick: async () => { if (S.status.domain) await save(''); } }, '연결 끊기'), h('button', { onclick: () => close() }, '닫기'), check));
    };
    S.status.domain ? table() : ask();
    return box;
  }).then(() => { hear = () => {}; });
}
