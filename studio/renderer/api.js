/** 프로그램 본체에 부탁하는 창구. 실패하면 code와 link가 붙은 오류를 던집니다. */
const wrap = (f) => async (...a) => { const r = await f(...a); if (r?.error) throw Object.assign(new Error(r.error.message), r.error); return r?.value; };
window.studio = Object.fromEntries(Object.entries(window.bridge).map(([k, f]) => [k, k === 'on' ? f : wrap(f)]));
