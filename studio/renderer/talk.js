/** 댓글 연결 창 */
import { common, edit } from './state.js';
import { h, dialog, toast } from './ui.js';

const api = window.studio;
export const TALK_URL = /^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]{20,}\/exec$/;
export const VOTE_OLD = '예전에 연결한 구글 시트에는 좋아요를 세는 기능이 없습니다. 내용을 다시 복사해 붙여넣고 새로 배포한 뒤 새 주소를 연결해 주세요. 그전까지는 사이트에 버튼이 보이지 않습니다.';
export async function talkDialog() {
  const code = await (await fetch('comments.gs')).text();
  return dialog((close) => {
    const now = common().comments?.url || '', url = h('input', { type: 'text', inputmode: 'url', name: 'talk', placeholder: 'https://script.google.com/macros/s/.../exec', autocomplete: 'off' }), say = h('p', { class: 'note', role: 'status' });
    url.value = now;
    const tell = (t, bad) => { say.textContent = t; say.className = `note${bad ? ' bad' : ''}`; };
    const put = (v, ver) => edit(() => { const { v: _, ...rest } = common().comments || {}; common().comments = { ...rest, url: v, ...(ver ? { v: ver } : {}) }; });
    return h('div', { class: 'body talk-how' }, h('h1', {}, '댓글 연결하기'),
      h('p', {}, '이 사이트에는 서버가 없어 댓글과 좋아요를 내 구글 시트에 모읍니다. 비용은 들지 않고 처음 한 번만 설정하면 됩니다.'),
      h('ol', {},
        h('li', {}, '댓글을 모을 구글 계정으로 새 시트를 만듭니다. ', h('button', { type: 'button', onclick: () => api.open('https://sheets.new') }, '새 시트 열기')),
        h('li', {}, "시트 위쪽 메뉴의 '확장 프로그램'에서 'Apps Script'를 누릅니다."),
        h('li', {}, '열린 화면에 있던 글자를 모두 지우고 아래 내용을 붙여넣은 다음 저장합니다. ', h('button', { type: 'button', 'data-do': 'copytalk', onclick: async () => { await api.copy(code); toast('붙여넣을 내용을 복사했습니다.'); } }, '내용 복사하기')),
        h('li', {}, "오른쪽 위 '배포'에서 '새 배포'를 누르고 톱니바퀴에서 '웹 앱'을 고릅니다. 실행 계정은 '나', 액세스 권한은 '모든 사용자'로 둡니다. 권한을 물으면 허용합니다."),
        h('li', {}, "나온 '웹 앱' 주소를 복사해 여기에 붙여넣습니다.")),
      h('form', { style: 'padding:0', onsubmit: async (e) => {
        e.preventDefault(); const v = url.value.trim(), b = e.submitter;
        if (!TALK_URL.test(v)) return tell("script.google.com으로 시작하고 /exec로 끝나는 주소를 넣어 주세요. '배포' 화면에서 복사할 수 있습니다.", true);
        b.disabled = true; tell('확인하는 중입니다.');
        try { const ver = await api.checkTalk(v); put(v, ver); toast('댓글을 연결했습니다. 공개하기를 누르면 사이트에 반영됩니다.', 7000); close(true); } catch (x) { tell(x.message, true); b.disabled = false; }
      } }, h('label', { class: 'f' }, h('span', {}, '웹 앱 주소'), url), say, h('div', { class: 'end' }, now && h('button', { type: 'button', class: 'bad', onclick: () => { put(''); toast('댓글 연결을 끊었습니다. 시트에 모인 댓글은 그대로 있습니다.'); close(true); } }, '연결 끊기'), h('button', { type: 'button', onclick: () => close(null) }, '닫기'), h('button', { class: 'main', type: 'submit' }, '확인하고 연결하기'))),
      h('p', { class: 'note' }, "댓글을 지우려면 시트에서 그 줄을 지우세요. '숨김' 칸에 아무 글자나 적으면 사이트에서만 사라집니다."));
  });
}
